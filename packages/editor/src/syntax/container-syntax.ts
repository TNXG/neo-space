/**
 * 站点容器组件的 JSX 风格语法：Markdown 渲染器与编辑器共用同一套标签、标记编码与还原逻辑。
 */

export const SITE_COMPONENT_KINDS: Record<string, string> = {
  card: "card",
  cards: "cards",
  gallery: "gallery",
  banner: "banner",
  grid: "grid",
  masonry: "masonry",
  info: "info",
  success: "success",
  warn: "warn",
  warning: "warning",
  error: "error",
  danger: "danger",
  note: "note",
};

export const SITE_COMPONENT_TAGS: Record<string, string> = {
  card: "Card",
  cards: "Cards",
  gallery: "Gallery",
  banner: "Banner",
  grid: "Grid",
  masonry: "Masonry",
  info: "Info",
  success: "Success",
  warn: "Warn",
  warning: "Warning",
  error: "Error",
  danger: "Danger",
  note: "Note",
};

const KIND_BY_TAG: Record<string, string> = Object.fromEntries(
  Object.entries(SITE_COMPONENT_TAGS).map(([kind, tag]) => [tag.toLowerCase(), kind]),
);

const MARKER_PREFIX = "<!--ns-container:";
const MARKER_SUFFIX = "-->";
const MARKER_REGEX = /^<!--ns-container:(open|self|close):([a-z]+):(.*)-->$/;

export interface SiteTag {
  type: "open" | "self" | "close";
  kind: string;
  props: string;
  start: number;
  end: number;
}

export interface SiteMarker {
  type: "open" | "self" | "close";
  kind: string;
  props: string;
}

export interface ParsedSiteComponent {
  kind: string;
  props: string;
  value: string;
}

export const tagNameForKind = (kind: string) => SITE_COMPONENT_TAGS[kind] ?? kind;

/** 编码属性串，替换 `-` 避免 HTML 注释中出现连续 `--`。 */
const encodeProps = (props: string) => encodeURIComponent(props).replace(/-/g, "%2D");

const decodeProps = (encoded: string) => decodeURIComponent(encoded);

export const createSiteMarker = (type: SiteMarker["type"], kind: string, props = "") =>
  `${MARKER_PREFIX}${type}:${kind}:${encodeProps(props)}${MARKER_SUFFIX}`;

export const parseSiteMarker = (value: string): SiteMarker | null => {
  const match = MARKER_REGEX.exec(value.trim());
  if (!match) return null;
  try {
    return {
      type: match[1] as SiteMarker["type"],
      kind: match[2],
      props: decodeProps(match[3]),
    };
  } catch {
    return null;
  }
};

/**
 * 尝试读取当前位置的受支持组件标签；未知标签或跨行标签返回 null。
 * @param source 文本
 * @param start 起始字符位置，必须为 `<`
 * @returns 标签信息或 null
 */
export const readSiteTag = (source: string, start: number): SiteTag | null => {
  if (source[start] !== "<") return null;
  let index = start + 1;
  const closing = source[index] === "/";
  if (closing) index++;

  const name = /^[A-Za-z][\w-]*/.exec(source.slice(index));
  if (!name) return null;
  const kind = KIND_BY_TAG[name[0].toLowerCase()];
  if (!kind) return null;
  index += name[0].length;

  if (closing) {
    while (source[index] === " " || source[index] === "\t") index++;
    if (source[index] !== ">") return null;
    return { type: "close", kind, props: "", start, end: index + 1 };
  }

  const attrStart = index;
  let quote: string | null = null;
  let braceDepth = 0;
  while (index < source.length) {
    const char = source[index];
    if (char === "\n" || char === "\r") return null;
    if (quote) {
      if (char === quote) quote = null;
      index++;
      continue;
    }
    if (char === "\"" || char === "'") {
      quote = char;
      index++;
      continue;
    }
    if (char === "{") {
      braceDepth++;
      index++;
      continue;
    }
    if (char === "}" && braceDepth > 0) {
      braceDepth--;
      index++;
      continue;
    }
    if (braceDepth > 0) {
      index++;
      continue;
    }
    if (char === ">") {
      const rawAttrs = source.slice(attrStart, index);
      const selfClosing = /\/\s*$/.test(rawAttrs);
      return {
        type: selfClosing ? "self" : "open",
        kind,
        props: (selfClosing ? rawAttrs.replace(/\/\s*$/, "") : rawAttrs).trim(),
        start,
        end: index + 1,
      };
    }
    index++;
  }
  return null;
};

interface LinePiece {
  type: "text" | "tag";
  value?: string;
  tag?: SiteTag;
}

/** 跳过行内代码，只提取受支持组件标签。 */
const scanLinePieces = (line: string): LinePiece[] => {
  const pieces: LinePiece[] = [];
  let textStart = 0;
  let index = 0;
  while (index < line.length) {
    const char = line[index];
    if (char === "`") {
      let run = 1;
      while (line[index + run] === "`") run++;
      const fence = "`".repeat(run);
      const close = line.indexOf(fence, index + run);
      index = close === -1 ? index + run : close + run;
      continue;
    }
    if (char === "<" && line[index - 1] !== "\\") {
      const tag = readSiteTag(line, index);
      if (tag) {
        if (index > textStart) pieces.push({ type: "text", value: line.slice(textStart, index) });
        pieces.push({ type: "tag", tag });
        index = tag.end;
        textStart = index;
        continue;
      }
    }
    index++;
  }
  if (textStart < line.length) pieces.push({ type: "text", value: line.slice(textStart) });
  return pieces.length ? pieces : [{ type: "text", value: line }];
};

const fenceState = (line: string) => /^ {0,3}(`{3,}|~{3,})/.exec(line);
const fenceClose = (line: string, fence: { char: string; length: number }) => {
  const match = /^ {0,3}(`{3,}|~{3,}) *$/.exec(line);
  return Boolean(match && match[1][0] === fence.char && match[1].length >= fence.length);
};

/**
 * 把 JSX 风格组件标签转换成可交给 Markdown 解析器的注释标记。
 * 标签行会独立成行，标签内部的 Markdown 正文保持完整；围栏代码块与行内代码不转换。
 * @param source 原始 Markdown
 * @returns 预处理后的 Markdown
 */
export const preprocessSiteComponents = (source: string): string => {
  if (!source.includes("<")) return source;
  const output: string[] = [];
  let fence: { char: string; length: number } | null = null;

  for (const line of source.split("\n")) {
    if (fence) {
      output.push(line);
      if (fenceClose(line, fence)) fence = null;
      continue;
    }
    const opening = fenceState(line);
    if (opening) {
      fence = { char: opening[1][0], length: opening[1].length };
      output.push(line);
      continue;
    }
    const pieces = scanLinePieces(line);
    if (pieces.length === 1 && pieces[0].type === "text") {
      output.push(line);
      continue;
    }

    let text = "";
    const flushText = () => {
      const trimmed = text.trim();
      if (trimmed) output.push(trimmed);
      text = "";
    };
    for (const piece of pieces) {
      if (piece.type === "text") {
        text += piece.value ?? "";
        continue;
      }
      const tag = piece.tag as SiteTag;
      flushText();
      output.push(createSiteMarker(tag.type, tag.kind, tag.props));
    }
    flushText();
  }
  return output.join("\n");
};

/** 将内部注释标记还原回 JSX 源码，供编辑器把嵌套容器写入原文。 */
export const restoreSiteComponents = (source: string): string => {
  if (!source.includes(MARKER_PREFIX)) return source;
  return source.replace(/<!--ns-container:(open|self|close):([a-z]+):([^>]*)-->/g, (full, type: string, kind: string, encoded: string) => {
    let props: string;
    try {
      props = decodeProps(encoded);
    } catch {
      return full;
    }
    const tag = tagNameForKind(kind);
    const attrs = props.trim() ? ` ${props.trim()}` : "";
    if (type === "self") return `<${tag}${attrs} />`;
    if (type === "open") return `<${tag}${attrs}>`;
    return `</${tag}>`;
  });
};

/**
 * 序列化单个站点容器，供编辑器输出 Markdown 与源码框预览共用。
 * @param kind 容器类型
 * @param props 属性原文，如 `title="教育"`
 * @param value 内部 Markdown
 * @returns JSX 风格源码
 */
export const serializeSiteComponent = (kind: string, props = "", value = ""): string => {
  const tag = tagNameForKind(kind);
  const attrs = props.trim() ? ` ${props.trim()}` : "";
  const body = value.trim();
  return body ? `<${tag}${attrs}>\n${value}\n</${tag}>` : `<${tag}${attrs} />`;
};

/** 收集源码中受支持标签的位置，跳过关栏代码块、行内代码与转义字符。 */
const collectSiteTags = (source: string): SiteTag[] => {
  const tags: SiteTag[] = [];
  let fence: { char: string; length: number } | null = null;
  let offset = 0;

  for (const line of source.split("\n")) {
    if (fence) {
      if (fenceClose(line, fence)) fence = null;
      offset += line.length + 1;
      continue;
    }
    const opening = fenceState(line);
    if (opening) {
      fence = { char: opening[1][0], length: opening[1].length };
      offset += line.length + 1;
      continue;
    }
    let index = 0;
    while (index < line.length) {
      const char = line[index];
      if (char === "`") {
        let run = 1;
        while (line[index + run] === "`") run++;
        const fenceText = "`".repeat(run);
        const close = line.indexOf(fenceText, index + run);
        index = close === -1 ? index + run : close + run;
        continue;
      }
      if (char === "<" && line[index - 1] !== "\\") {
        const tag = readSiteTag(line, index);
        if (tag) {
          tags.push({ ...tag, start: offset + tag.start, end: offset + tag.end });
          index = tag.end;
          continue;
        }
      }
      index++;
    }
    offset += line.length + 1;
  }
  return tags;
};

/**
 * 解析编辑器源码框中的单个 JSX 容器，支持内部嵌套同类标签。
 * @param source 源码框文本
 * @returns 容器类型、属性与正文；无效时返回 null
 */
export const parseSiteComponent = (source: string): ParsedSiteComponent | null => {
  const trimmed = source.trim();
  if (!trimmed.startsWith("<")) return null;
  const tags = collectSiteTags(trimmed);
  if (!tags.length || tags[0].start !== 0 || tags[0].type === "close") return null;
  const first = tags[0];

  if (first.type === "self") {
    if (trimmed.slice(first.end).trim()) return null;
    return { kind: first.kind, props: first.props, value: "" };
  }

  const stack = [first.kind];
  let closing: SiteTag | undefined;
  for (const tag of tags.slice(1)) {
    if (tag.type === "open") {
      stack.push(tag.kind);
      continue;
    }
    if (tag.type === "self") continue;
    if (stack.at(-1) !== tag.kind) return null;
    stack.pop();
    if (!stack.length) {
      closing = tag;
      break;
    }
  }
  if (!closing || trimmed.slice(closing.end).trim()) return null;
  return {
    kind: first.kind,
    props: first.props,
    value: trimmed.slice(first.end, closing.start).trim(),
  };
};
