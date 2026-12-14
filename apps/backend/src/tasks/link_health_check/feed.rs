//! 友链订阅源全量抓取：只缓存最新一篇的有限摘要与条目总数。

use std::time::Duration;

use super::is_ssrf_url;
use crate::models::{LinkFeedEntry, LinkFeedSummary};

/// 全量下载最多 50MiB，避免无界响应占满内存。
const MAX_FEED_BYTES: usize = 50 * 1024 * 1024;
const MAX_TITLE_CHARS: usize = 120;
const MAX_SUMMARY_CHARS: usize = 160;

/// 抓取并解析订阅源；任何失败都只体现在 `error_message` 中，不向上传播。
pub async fn fetch_feed_summary(
    link_id: &str,
    feed_url: &str,
    http_client: &reqwest::Client,
    timeout_secs: u64,
) -> LinkFeedSummary {
    let result = fetch_and_parse(feed_url, http_client, timeout_secs).await;
    let checked_at = chrono::Utc::now().to_rfc3339();
    match result {
        Ok((latest, total)) => LinkFeedSummary {
            link_id: link_id.to_string(),
            feed_url: feed_url.to_string(),
            latest,
            total,
            checked_at,
            error_message: None,
        },
        Err(error) => {
            tracing::warn!("[LinkFeed] {} - 失败: {}", feed_url, error);
            LinkFeedSummary {
                link_id: link_id.to_string(),
                feed_url: feed_url.to_string(),
                latest: None,
                total: 0,
                checked_at,
                error_message: Some(error),
            }
        }
    }
}

/// 首包与空闲读取沿用健康检查期限，整份订阅源允许三倍下载时间（最多 120 秒）。
async fn fetch_and_parse(
    feed_url: &str,
    http_client: &reqwest::Client,
    timeout_secs: u64,
) -> Result<(Option<LinkFeedEntry>, usize), String> {
    if is_ssrf_url(feed_url) {
        return Err("Blocked: private/internal URL".to_string());
    }

    let idle_timeout = Duration::from_secs(timeout_secs.clamp(1, 120));
    let total_timeout = idle_timeout.saturating_mul(3).min(Duration::from_secs(120));
    // reqwest 的请求期限覆盖响应体；不能让 DNS / TLS / 首包耗时挤占全部下载预算。
    let request = http_client
        .get(feed_url)
        .header(
            "Accept",
            "application/rss+xml, application/atom+xml, application/feed+json, application/xml;q=0.9, */*;q=0.8",
        )
        .timeout(total_timeout)
        .send();
    let response = tokio::time::timeout(idle_timeout, request)
        .await
        .map_err(|_| "Request timeout".to_string())?
        .map_err(|error| {
            if error.is_timeout() {
                "Request timeout".to_string()
            } else {
                "Connection failed".to_string()
            }
        })?;

    if !response.status().is_success() {
        return Err(format!("HTTP {}", response.status().as_u16()));
    }
    let body = read_feed_body(response, idle_timeout, MAX_FEED_BYTES).await?;
    let feed = feed_rs::parser::parse(body.as_slice()).map_err(|_| "Invalid feed".to_string())?;
    drop(body);
    let total = feed.entries.len();
    let latest = feed
        .entries
        .into_iter()
        .max_by_key(|entry| entry.published.clone().or_else(|| entry.updated.clone()))
        .map(to_entry);
    Ok((latest, total))
}

/// 全量读取响应，同时约束声明长度和实际字节数；不信任缺失或不准确的 Content-Length。
async fn read_feed_body(
    mut response: reqwest::Response,
    idle_timeout: Duration,
    max_bytes: usize,
) -> Result<Vec<u8>, String> {
    if response
        .content_length()
        .is_some_and(|length| length > max_bytes as u64)
    {
        return Err("Feed too large".to_string());
    }

    let mut body = Vec::new();
    while let Some(chunk) = tokio::time::timeout(idle_timeout, response.chunk())
        .await
        .map_err(|_| "Request timeout".to_string())?
        .map_err(|error| {
            if error.is_timeout() {
                "Request timeout".to_string()
            } else {
                "Read failed".to_string()
            }
        })?
    {
        if chunk.len() > max_bytes - body.len() {
            return Err("Feed too large".to_string());
        }
        body.extend_from_slice(&chunk);
    }
    Ok(body)
}

fn to_entry(entry: feed_rs::model::Entry) -> LinkFeedEntry {
    let url = entry
        .links
        .iter()
        .find(|link| link.rel.as_deref().is_none_or(|rel| rel == "alternate"))
        .or_else(|| entry.links.first())
        .map_or_default(|link| link.href.clone());
    let title = entry
        .title
        .map_or_default(|text| truncate(&text.content, MAX_TITLE_CHARS));
    let summary = entry
        .summary
        .map(|text| text.content)
        .or_else(|| entry.content.and_then(|content| content.body))
        .map(|raw| truncate(&strip_html(&raw), MAX_SUMMARY_CHARS))
        .filter(|text| !text.is_empty());
    LinkFeedEntry {
        title,
        url: if is_http_url(&url) {
            url
        } else {
            String::new()
        },
        summary,
        // ZonedDateTime 的 Display 会附加 [UTC] 等注记；对外输出浏览器可解析的 RFC3339。
        published: entry
            .published
            .or(entry.updated)
            .map(|date| date.timestamp().to_string()),
    }
}

/// 只接受 http(s) 链接，避免 `javascript:` 等协议流入前端 href。
fn is_http_url(url: &str) -> bool {
    let lower = url.to_ascii_lowercase();
    lower.starts_with("https://") || lower.starts_with("http://")
}

/// 摘要只展示纯文本：去标签、解实体、合并空白。
fn strip_html(raw: &str) -> String {
    let mut text = String::with_capacity(raw.len().min(4096));
    let mut in_tag = false;
    for character in raw.chars() {
        match character {
            '<' => in_tag = true,
            '>' if in_tag => {
                in_tag = false;
                text.push(' ');
            }
            _ if !in_tag => text.push(character),
            _ => {}
        }
        if text.len() > 4096 {
            break;
        }
    }
    let decoded = html_escape::decode_html_entities(&text);
    decoded.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn truncate(text: &str, max_chars: usize) -> String {
    let trimmed = text.trim();
    if trimmed.chars().count() <= max_chars {
        return trimmed.to_string();
    }
    let mut result: String = trimmed.chars().take(max_chars).collect();
    result.push('…');
    result
}

#[cfg(test)]
#[path = "../../../tests/unit/link_health_feed.rs"]
mod tests;
