import type { Root, RootContent } from "mdast";
import { $ctx, $nodeSchema, $remark, $view } from "@milkdown/kit/utils";
import { parseSiteComponent, parseSiteMarker, restoreSiteComponents, serializeSiteComponent, tagNameForKind } from "./container-syntax";
import { createSourceView } from "./source-view";

interface ContainerNode {
  type: "siteContainer";
  kind: string;
  params: string;
  value: string;
}

const BLOCK_PARENT_TYPES: Record<string, true> = {
  blockquote: true,
  list: true,
  listItem: true,
  footnoteDefinition: true,
};

const blockParent = (node: RootContent): node is RootContent & { children: RootContent[] } =>
  Object.hasOwn(BLOCK_PARENT_TYPES, node.type);

const literalParagraph = (value: string): RootContent => ({
  type: "paragraph",
  children: [{ type: "text", value }],
});

const openTagSource = (kind: string, props: string) => {
  const attrs = props.trim() ? ` ${props.trim()}` : "";
  return `<${tagNameForKind(kind)}${attrs}>`;
};

/** Milkdown 会把块级 HTML 注释降级成单文本段落，两种形态都要识别。 */
const markerOf = (node: RootContent) => {
  if (node.type === "html") return parseSiteMarker(node.value);
  if (node.type !== "paragraph" || node.children.length !== 1) return null;
  const child = node.children[0];
  return child.type === "text" || child.type === "html" ? parseSiteMarker(child.value) : null;
};

/**
 * 依据预处理后的源码位置组装容器节点，确保嵌套 JSX 作为原文保留在容器内部。
 * @param source 预处理后的 Markdown 源码
 * @returns remark 转换器
 */
const remarkContainer = () => (tree: Root, file: { value?: unknown }) => {
  const source = typeof file.value === "string" ? file.value : "";
  const transform = (parent: { children: RootContent[] }) => {
    const children = parent.children;
    const result: RootContent[] = [];

    for (let index = 0; index < children.length; index++) {
      const child = children[index];
      const marker = markerOf(child);
      if (!marker) {
        result.push(child);
        continue;
      }

      if (marker.type === "self") {
        result.push({ type: "siteContainer", kind: marker.kind, params: marker.props, value: "" } as unknown as RootContent);
        continue;
      }

      if (marker.type === "close") {
        result.push(literalParagraph(`</${tagNameForKind(marker.kind)}>`));
        continue;
      }

      const stack = [marker.kind];
      let matchIndex = -1;
      for (let cursor = index + 1; cursor < children.length; cursor++) {
        const sibling = children[cursor];
        const siblingMarker = markerOf(sibling);
        if (!siblingMarker) continue;
        if (siblingMarker.type === "open") {
          stack.push(siblingMarker.kind);
          continue;
        }
        if (siblingMarker.type !== "close") continue;
        if (stack.at(-1) !== siblingMarker.kind) continue;
        stack.pop();
        if (!stack.length) {
          matchIndex = cursor;
          break;
        }
      }

      if (matchIndex === -1) {
        result.push(literalParagraph(openTagSource(marker.kind, marker.props)));
        continue;
      }

      const openEnd = child.position?.end.offset;
      const closeStart = children[matchIndex].position?.start.offset;
      const value = openEnd !== undefined && closeStart !== undefined
        ? restoreSiteComponents(source.slice(openEnd, closeStart)).trim()
        : "";
      result.push({ type: "siteContainer", kind: marker.kind, params: marker.props, value } as unknown as RootContent);
      index = matchIndex;
    }

    parent.children = result;
    for (const child of result) {
      if (blockParent(child)) transform(child);
    }
  };

  transform(tree);
};

/**
 * 原样输出容器为 JSX 语法。
 * @returns remark-stringify 扩展
 */
function stringifyContainer(this: { data: () => Record<string, unknown[]> }) {
  const extensions = (this.data().toMarkdownExtensions ??= []);
  extensions.push({
    handlers: {
      siteContainer: (node: ContainerNode) => serializeSiteComponent(node.kind, node.params, node.value),
    },
  });
}

export const remarkContainerPlugin = $remark("siteContainer", () => function (this: unknown) {
  stringifyContainer.call(this as never);
  return remarkContainer();
});

export const containerSchema = $nodeSchema("site_container", () => ({
  group: "block",
  atom: true,
  isolating: true,
  marks: "",
  selectable: true,
  draggable: true,
  attrs: { kind: { default: "info" }, params: { default: "" }, value: { default: "" } },
  parseDOM: [{
    tag: "div[data-container-kind]",
    getAttrs: dom => ({
      kind: (dom as HTMLElement).dataset.containerKind,
      params: (dom as HTMLElement).dataset.containerParams ?? "",
      value: (dom as HTMLElement).dataset.value ?? "",
    }),
  }],
  toDOM: node => ["div", { "data-container-kind": node.attrs.kind, "data-container-params": node.attrs.params, "data-value": node.attrs.value }],
  parseMarkdown: {
    match: node => node.type === "siteContainer",
    runner: (state, node, type) => {
      const container = node as unknown as ContainerNode;
      state.addNode(type, { kind: container.kind, params: container.params, value: container.value });
    },
  },
  toMarkdown: {
    match: node => node.type.name === "site_container",
    runner: (state, node) => {
      state.addNode("siteContainer", undefined, undefined, { kind: node.attrs.kind, params: node.attrs.params, value: node.attrs.value });
    },
  },
}));

/** 宿主应用注入的预览渲染器；未注入时退化为纯文本展示。 */
export type BlockPreviewRenderer = (host: HTMLElement, markdown: string) => void | (() => void);
export const blockPreviewCtx = $ctx<{ render?: BlockPreviewRenderer }, "siteBlockPreview">({}, "siteBlockPreview");

/**
 * 还原单个容器的完整 Markdown，交给站点渲染器渲染出与前台完全一致的效果。
 * @param attrs 节点属性
 * @returns 容器源码
 */
export const containerMarkdown = (attrs: Record<string, unknown>) =>
  serializeSiteComponent(String(attrs.kind), String(attrs.params ?? ""), String(attrs.value ?? ""));

const CONTAINER_LABELS: Record<string, string> = {
  gallery: "画廊", banner: "横幅", grid: "网格", masonry: "瀑布流", info: "信息", success: "成功", warn: "警告", warning: "警告", error: "错误", danger: "危险", note: "备注", card: "卡片", cards: "卡片组",
};

export const containerView = $view(containerSchema.node, ctx => createSourceView({
  label: node => `组件 · ${CONTAINER_LABELS[node.attrs.kind as string] ?? node.attrs.kind}`,
  placeholder: "组件内容，支持 Markdown",
  read: node => containerMarkdown(node.attrs),
  write: (_node, source) => {
    const parsed = parseSiteComponent(source);
    if (!parsed) return { value: source };
    return { kind: parsed.kind, params: parsed.props, value: parsed.value };
  },
  render: (host, node) => {
    const render = ctx.get(blockPreviewCtx.key).render;
    if (render) return render(host, containerMarkdown(node.attrs));
    host.textContent = String(node.attrs.value);
  },
}));

export const containerPlugins = [remarkContainerPlugin, containerSchema, blockPreviewCtx, containerView].flat();
