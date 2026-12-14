use super::{fetch_feed_summary, read_feed_body, strip_html, truncate};
use std::{error::Error, time::Duration};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpListener,
    task::JoinHandle,
};

const FEED_URL: &str = "http://feed.example.invalid/rss.xml";
const RSS: &str = r#"<?xml version="1.0"?><rss version="2.0"><channel>
<title>Example</title><link>https://example.com</link><description>Blog</description>
<item><title>Latest post</title><link>https://example.com/posts/latest</link>
<description>Post summary</description></item></channel></rss>"#;

/// Serve a real HTTP feed through an explicit local proxy, without external DNS or network.
async fn feed_client(
    header_delay: Duration,
    body_delay: Duration,
    status: &str,
    body: Vec<u8>,
) -> Result<(reqwest::Client, JoinHandle<std::io::Result<()>>), Box<dyn Error>> {
    let framing = format!("Content-Length: {}\r\n", body.len());
    response_client(header_delay, body_delay, status, body, framing).await
}

/// Serve declared-length and chunked responses using the same real HTTP transport.
async fn response_client(
    header_delay: Duration,
    body_delay: Duration,
    status: &str,
    body: Vec<u8>,
    framing: String,
) -> Result<(reqwest::Client, JoinHandle<std::io::Result<()>>), Box<dyn Error>> {
    let listener = TcpListener::bind("127.0.0.1:0").await?;
    let address = listener.local_addr()?;
    let status = status.to_string();
    let server = tokio::spawn(async move {
        let (mut socket, _) = listener.accept().await?;
        let mut request = Vec::new();
        let mut buffer = [0; 1024];
        while !request.ends_with(b"\r\n\r\n") {
            let count = socket.read(&mut buffer).await?;
            if count == 0 {
                return Err(std::io::Error::from(std::io::ErrorKind::UnexpectedEof));
            }
            request.extend_from_slice(
                buffer
                    .get(..count)
                    .ok_or_else(|| std::io::Error::other("invalid read count"))?,
            );
        }
        tokio::time::sleep(header_delay).await;
        socket
            .write_all(
                format!(
                    "HTTP/1.1 {status}\r\nContent-Type: application/rss+xml\r\n{framing}Connection: close\r\n\r\n"
                )
                .as_bytes(),
            )
            .await?;
        let (first, last) = body.split_at(body.len() / 2);
        socket.write_all(first).await?;
        tokio::time::sleep(body_delay).await;
        socket.write_all(last).await?;
        Ok(())
    });
    let client = reqwest::Client::builder()
        .no_proxy()
        .proxy(reqwest::Proxy::http(format!("http://{address}"))?)
        .build()?;
    Ok((client, server))
}

#[test]
fn strips_tags_and_entities() {
    assert_eq!(strip_html("<p>Hello&nbsp;<b>world</b></p>"), "Hello world");
}

#[test]
fn truncates_by_chars() {
    assert_eq!(truncate("你好世界", 2), "你好…");
    assert_eq!(truncate(" ok ", 5), "ok");
}

/// Receiving headers must not consume the entire feed download budget.
#[tokio::test]
async fn slow_feed_body_keeps_its_download_budget() -> Result<(), Box<dyn Error>> {
    let (client, server) = feed_client(
        Duration::from_millis(650),
        Duration::from_millis(650),
        "200 OK",
        RSS.as_bytes().to_vec(),
    )
    .await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.await??;
    assert_eq!(summary.error_message, None);
    assert_eq!(summary.total, 1);
    let latest = summary.latest.ok_or("missing latest post")?;
    assert_eq!(latest.title, "Latest post");
    assert_eq!(latest.url, "https://example.com/posts/latest");
    assert_eq!(latest.summary.as_deref(), Some("Post summary"));
    Ok(())
}

/// A stalled body is a timeout, not an unexplained read failure.
#[tokio::test]
async fn stalled_feed_body_reports_timeout() -> Result<(), Box<dyn Error>> {
    let (client, server) = feed_client(
        Duration::ZERO,
        Duration::from_millis(1200),
        "200 OK",
        RSS.as_bytes().to_vec(),
    )
    .await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.abort();
    assert_eq!(summary.error_message.as_deref(), Some("Request timeout"));
    assert!(summary.latest.is_none());
    Ok(())
}

/// A longer download allowance must not extend the configured header deadline.
#[tokio::test]
async fn slow_feed_headers_still_time_out() -> Result<(), Box<dyn Error>> {
    let (client, server) = feed_client(
        Duration::from_millis(1200),
        Duration::ZERO,
        "200 OK",
        RSS.as_bytes().to_vec(),
    )
    .await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.abort();
    assert_eq!(summary.error_message.as_deref(), Some("Request timeout"));
    Ok(())
}

/// Reject declared feeds above the 50MiB safety boundary without downloading their body.
#[tokio::test]
async fn feed_above_fifty_mib_is_rejected() -> Result<(), Box<dyn Error>> {
    let (client, server) = response_client(
        Duration::ZERO,
        Duration::ZERO,
        "200 OK",
        Vec::new(),
        "Content-Length: 52428801\r\n".to_string(),
    )
    .await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.await??;
    assert_eq!(summary.error_message.as_deref(), Some("Feed too large"));
    assert!(summary.latest.is_none());
    Ok(())
}

/// HTTP failures remain distinguishable from transport timeouts.
#[tokio::test]
async fn unavailable_feed_reports_http_status() -> Result<(), Box<dyn Error>> {
    let (client, server) = feed_client(
        Duration::ZERO,
        Duration::ZERO,
        "503 Service Unavailable",
        Vec::new(),
    )
    .await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.await??;
    assert_eq!(summary.error_message.as_deref(), Some("HTTP 503"));
    Ok(())
}

/// Sources larger than the old 2MiB cap are read to the end, even when entries are unordered.
#[tokio::test]
async fn large_feed_keeps_only_the_latest_summary() -> Result<(), Box<dyn Error>> {
    let mut body = br#"<rss version="2.0"><channel><title>Example</title>
<link>https://example.com</link><description>Blog</description>
<item><title>Earlier article</title><link>https://example.com/old</link>
<pubDate>Wed, 01 Jan 2020 00:00:00 GMT</pubDate></item>"#
        .to_vec();
    body.resize(2 * 1024 * 1024 + 1, b' ');
    body.extend_from_slice(
        br#"<item><title>Newest article</title>
<link>https://example.com/new</link><pubDate>Tue, 01 Jan 2030 00:00:00 GMT</pubDate>
<description>Latest summary</description></item></channel></rss>"#,
    );
    let (client, server) = feed_client(Duration::ZERO, Duration::ZERO, "200 OK", body).await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.await??;
    assert_eq!(summary.error_message, None);
    assert_eq!(summary.total, 2);
    let latest = summary.latest.as_ref().ok_or("missing latest post")?;
    assert_eq!(latest.title, "Newest article");
    assert_eq!(latest.url, "https://example.com/new");
    assert_eq!(latest.summary.as_deref(), Some("Latest summary"));
    let cached = serde_json::to_string(&summary)?;
    assert!(!cached.contains("Earlier article"));
    assert!(!cached.contains("<channel>"));
    Ok(())
}

/// Missing publication dates use modification dates; a published article keeps its publication date.
#[tokio::test]
async fn latest_entry_uses_updated_when_published_is_missing() -> Result<(), Box<dyn Error>> {
    let body = br#"{"version":"https://jsonfeed.org/version/1.1","title":"Example","items":[
{"id":"old","title":"Older published","url":"https://example.com/old","date_published":"2025-01-01T00:00:00Z","date_modified":"2030-01-01T00:00:00Z"},
{"id":"latest","title":"Latest updated","url":"https://example.com/latest","date_modified":"2026-01-01T00:00:00Z"}]}"#;
    let (client, server) =
        feed_client(Duration::ZERO, Duration::ZERO, "200 OK", body.to_vec()).await?;
    let summary = fetch_feed_summary("link", FEED_URL, &client, 1).await;
    server.await??;
    assert_eq!(summary.error_message, None);
    assert_eq!(summary.total, 2);
    let latest = summary.latest.ok_or("missing latest post")?;
    assert_eq!(latest.title, "Latest updated");
    let published = latest.published.as_deref().ok_or("missing fallback date")?;
    assert_eq!(
        chrono::DateTime::parse_from_rfc3339(published)?.timestamp(),
        1767225600
    );
    Ok(())
}

/// Enforce actual streamed bytes without trusting Content-Length, using a small equivalent budget.
#[tokio::test]
async fn chunked_body_enforces_inclusive_byte_limit() -> Result<(), Box<dyn Error>> {
    for size in [32, 33] {
        let content = "x".repeat(size);
        let wire_body = format!("{size:x}\r\n{content}\r\n0\r\n\r\n").into_bytes();
        let (client, server) = response_client(
            Duration::ZERO,
            Duration::ZERO,
            "200 OK",
            wire_body,
            "Transfer-Encoding: chunked\r\n".to_string(),
        )
        .await?;
        let response = client.get(FEED_URL).send().await?;
        let result = read_feed_body(response, Duration::from_secs(1), 32).await;
        server.await??;
        if size == 32 {
            assert_eq!(result?, content.as_bytes());
        } else {
            assert_eq!(result.err().as_deref(), Some("Feed too large"));
        }
    }
    Ok(())
}
