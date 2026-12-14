import assert from "node:assert/strict";
import { test } from "node:test";
import { parseSiteComponent, preprocessSiteComponents, serializeSiteComponent } from "@neo-space/editor/container-syntax";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { markdownBaseRehypePlugins, markdownRemarkPlugins } from "../src/components/common/markdown/markdown-pipeline";
import { parseContainerParams } from "../src/components/common/markdown/plugins/container";

/** Exercise the published and editor-preview parser chain without fetching external images. */
const render = async (content: string) => {
  const result = await unified()
    .use(remarkParse)
    .use(markdownRemarkPlugins)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(markdownBaseRehypePlugins)
    .use(rehypeStringify)
    .process(preprocessSiteComponents(content));
  return String(result);
};

// Losing the opening paragraph or splicing the consumed range twice drops photos and following content.
test("grid keeps its first photo and the following document content", async () => {
  const html = await render("前文\n\n<Grid cols={4}>\n![机场](https://example.com/airport.jpg)\n\n![飞行](https://example.com/flight.jpg)\n</Grid>\n\n后文");
  assert.match(html, /<div data-container-type="grid"/);
  assert.match(html, /<img src="https:\/\/example.com\/airport.jpg" alt="机场">/);
  assert.match(html, /<img src="https:\/\/example.com\/flight.jpg" alt="飞行">/);
  assert.match(html, /<p>前文<\/p>/);
  assert.match(html, /<\/div>\n<p>后文<\/p>$/);
});

// Editor serialization deliberately does not depend on blank lines around JSX tags.
test("compact JSX container renders when tags share the image paragraph", async () => {
  const html = await render("<Grid cols={4}>\n![机场](https://example.com/airport.jpg)\n</Grid>");
  assert.match(html, /<div data-container-type="grid"/);
  assert.match(html, /<img src="https:\/\/example.com\/airport.jpg" alt="机场">/);
  assert.doesNotMatch(html, /&lt;Grid|&lt;\/Grid/);
});

// Repeated mutations used to duplicate one container and delete its next sibling.
test("adjacent containers render once each without consuming the next section", async () => {
  const html = await render("<Info>\n\n**第一块**\n\n</Info>\n\n<Success>\n第二块\n</Success>\n\n## 下一节");
  assert.equal(html.match(/data-container-type="info"/g)?.length, 1);
  assert.equal(html.match(/data-container-type="success"/g)?.length, 1);
  assert.match(html, /<strong>第一块<\/strong>/);
  assert.match(html, /第二块/);
  assert.match(html, /<h2 id="下一节">下一节<\/h2>$/);
});

// A closing tag inside a fenced example must not terminate the surrounding container.
test("fenced tags remain code and an unclosed container stays literal", async () => {
  const html = await render("<Info>\n\n```text\n</Grid>\n```\n\n正文\n\n</Info>\n\n<Grid cols={4}>\n未结束");
  assert.equal(html.match(/data-container-type=/g)?.length, 1);
  assert.match(html, /<code class="language-text">(?:&lt;|&#x3C;)\/Grid>\n<\/code>/);
  assert.match(html, /正文/);
  assert.match(html, /(?:&lt;|&#x3C;)Grid cols=\{4\}>/);
  assert.doesNotMatch(html, /data-container-type="grid"/);
});

test("preprocessing leaves inline and fenced code untouched", () => {
  const source = "`<Card title=\"inline\" />`\n\n```html\n<Cards title=\"demo\">\n</Cards>\n```\n\n<Card title=\"A\" />";
  const output = preprocessSiteComponents(source);
  assert.match(output, /`<Card title="inline" \/>`/);
  assert.match(output, /```html\n<Cards title="demo">\n<\/Cards>\n```/);
  assert.match(output, /<!--ns-container:self:card:/);
});

test("nested card containers render as a cards group with quoted props and body", async () => {
  const html = await render([
    "<Cards title=\"教育\" variant=\"legacy\">",
    "<Card title=\"浙江大学\" subtitle=\"自动化（控制）\" meta=\"August 2026 - Present\" image=\"/zju.png\" />",
    "<Card title=\"嵊州中学\" subtitle=\"提前班\" date=\"January 2023 - June 2026\" variant=\"glass\">",
    "补充说明",
    "</Card>",
    "</Cards>",
    "",
    "后文",
  ].join("\n"));
  assert.equal(html.match(/data-container-type="cards"/g)?.length, 1);
  assert.equal(html.match(/data-container-type="card"/g)?.length, 2);
  assert.match(html, /data-container-params="title=(?:&quot;|&#x22;)教育(?:&quot;|&#x22;) variant=(?:&quot;|&#x22;)legacy(?:&quot;|&#x22;)"/);
  assert.match(html, /data-container-params="title=(?:&quot;|&#x22;)浙江大学(?:&quot;|&#x22;) subtitle=(?:&quot;|&#x22;)自动化（控制）(?:&quot;|&#x22;) meta=(?:&quot;|&#x22;)August 2026 - Present(?:&quot;|&#x22;) image=(?:&quot;|&#x22;)\/zju\.png(?:&quot;|&#x22;)"/);
  assert.match(html, /variant=(?:&quot;|&#x22;)glass(?:&quot;|&#x22;)/);
  assert.match(html, /补充说明/);
  assert.match(html, /<p>后文<\/p>$/);
});

test("source view round-trips a nested JSX container", () => {
  const source = serializeSiteComponent("cards", "title=\"教育\"", "<Card title=\"浙江大学\" />");
  assert.equal(source, "<Cards title=\"教育\">\n<Card title=\"浙江大学\" />\n</Cards>");
  assert.deepEqual(parseSiteComponent(source), {
    kind: "cards",
    props: "title=\"教育\"",
    value: "<Card title=\"浙江大学\" />",
  });
});

test("container params parse quoted values, braces and legacy pairs", () => {
  assert.deepEqual(parseContainerParams("cols=4,gap=8"), { cols: "4", gap: "8" });
  assert.deepEqual(parseContainerParams("cols={4} gap={8}"), { cols: "4", gap: "8" });
  assert.deepEqual(parseContainerParams("title=\"Hello, world\" subtitle='自动化（控制）' flag"), {
    title: "Hello, world",
    subtitle: "自动化（控制）",
    flag: "",
  });
  assert.deepEqual(parseContainerParams("type={\"info\"}"), { type: "info" });
});
