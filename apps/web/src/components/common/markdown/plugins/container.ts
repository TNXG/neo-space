import type { Root, RootContent } from "mdast";
import { parseSiteMarker, tagNameForKind } from "@neo-space/editor/container-syntax";

type BlockParent = RootContent & { children: RootContent[] };

interface ContainerFrame {
  kind: string;
  params: string;
  children: RootContent[];
}

const BLOCK_PARENT_TYPES: Record<string, true> = {
  blockquote: true,
  list: true,
  listItem: true,
  footnoteDefinition: true,
  containerBlock: true,
};

const createContainer = (frame: ContainerFrame): RootContent => ({
  type: "containerBlock",
  data: {
    hName: "div",
    hProperties: {
      "data-container-type": frame.kind,
      "data-container-params": frame.params,
    },
  },
  children: frame.children,
} as unknown as RootContent);

const literalParagraph = (value: string): RootContent => ({
  type: "paragraph",
  children: [{ type: "text", value }],
});

const openTagSource = (kind: string, props: string) => {
  const attrs = props.trim() ? ` ${props.trim()}` : "";
  return `<${tagNameForKind(kind)}${attrs}>`;
};

/**
 * 递归把预处理后的容器标记组装成 mdast 容器块，支持嵌套；未闭合标签保持原文。
 * @param parent 需要转换的父节点
 */
const transformChildren = (parent: { children: RootContent[] }) => {
  const output: RootContent[] = [];
  const stack: ContainerFrame[] = [];
  const append = (node: RootContent) => {
    const frame = stack.at(-1);
    if (frame) frame.children.push(node);
    else output.push(node);
  };

  for (const child of parent.children) {
    const marker = child.type === "html" ? parseSiteMarker(child.value) : null;
    if (!marker) {
      append(child);
      continue;
    }
    if (marker.type === "self") {
      append(createContainer({ kind: marker.kind, params: marker.props, children: [] }));
    } else if (marker.type === "open") {
      stack.push({ kind: marker.kind, params: marker.props, children: [] });
    } else {
      const frame = stack.at(-1);
      if (!frame || frame.kind !== marker.kind) {
        append(literalParagraph(`</${tagNameForKind(marker.kind)}>`));
        continue;
      }
      stack.pop();
      append(createContainer(frame));
    }
  }

  // 未闭合容器按 JSX 原文还原，避免吞掉后续正文。
  while (stack.length) {
    const frame = stack.pop() as ContainerFrame;
    append(literalParagraph(openTagSource(frame.kind, frame.params)));
    for (const child of frame.children) append(child);
  }

  parent.children = output;
  for (const child of output) {
    if (Object.hasOwn(BLOCK_PARENT_TYPES, child.type)) transformChildren(child as BlockParent);
  }
};

/**
 * Remark 插件：把预处理后的 JSX 风格站点组件标记组装为容器块。
 * 支持的标签：Card、Cards、Gallery、Banner、Grid、Masonry、Info、Success、Warn、Warning、Error、Danger、Note。
 */
export function remarkContainer() {
  return (tree: Root) => {
    transformChildren(tree);
  };
}

/**
 * 解析组件属性，兼容引号属性、花括号值与旧式逗号分隔。
 * 例如：cols={4} / title="浙江大学" subtitle="自动化（控制）" meta="August 2026 - Present"
 * @param params 属性原文
 * @returns 参数键值表
 */
export function parseContainerParams(params: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!params) return result;

  const entry = /([\w-]+)(?:\s*=\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|\{([^}]*)\}|([^\s,]+)))?/g;
  for (const match of params.matchAll(entry)) {
    const key = match[1];
    const quoted = match[2] ?? match[3];
    let value = "";
    if (quoted !== undefined) {
      value = quoted.replace(/\\(["'\\])/g, "$1");
    } else if (match[4] !== undefined) {
      value = match[4].trim().replace(/^(["'])(.*)\1$/, "$2");
    } else {
      value = match[5] ?? "";
    }
    result[key] = value;
  }
  return result;
}
