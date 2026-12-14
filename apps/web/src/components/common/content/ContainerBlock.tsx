"use client";

import type { ReactNode } from "react";
import { parseContainerParams } from "../markdown/plugins/container";
import { Banner } from "./Banner";
import { Gallery } from "./Gallery";
import { GridImages } from "./GridImages";
import { MasonryImages } from "./MasonryImages";
import { parseSiteCardVariant, parseSiteCardWatermarkTone, SiteCard, SiteCards } from "./SiteCard";

interface ContainerBlockProps {
  type: string;
  params?: string;
  children: ReactNode;
  images: Array<{ url: string; alt?: string }>;
}

/**
 * ContainerBlock 组件 - 渲染自定义容器
 */
export function ContainerBlock({ type, params = "", children, images }: ContainerBlockProps) {
  // 类型映射
  const typeMap: Record<string, string> = {
    warning: "warn",
    danger: "error",
    note: "info",
  };

  const normalizedType = typeMap[type] || type;

  // 通用卡片组：子项为嵌套的 card 容器
  if (normalizedType === "cards") {
    const parsedParams = parseContainerParams(params);
    return (
      <SiteCards
        title={parsedParams.title}
        variant={parseSiteCardVariant(parsedParams.variant)}
        tone={parseSiteCardWatermarkTone(parsedParams.tone)}
      >
        {children}
      </SiteCards>
    );
  }

  // 通用卡片：默认采用无阴影纸感玻璃，可通过 variant="legacy" 切回旧版样式
  if (normalizedType === "card") {
    const parsedParams = parseContainerParams(params);
    return (
      <SiteCard
        title={parsedParams.title}
        subtitle={parsedParams.subtitle}
        meta={parsedParams.meta ?? parsedParams.date ?? parsedParams.period}
        image={parsedParams.image}
        href={parsedParams.href}
        variant={parseSiteCardVariant(parsedParams.variant)}
        tone={parseSiteCardWatermarkTone(parsedParams.tone)}
      >
        {children}
      </SiteCard>
    );
  }

  // Gallery 容器
  if (normalizedType === "gallery") {
    return <Gallery images={images} />;
  }

  // Banner 容器（带 type 属性）
  if (normalizedType === "banner") {
    const parsedParams = parseContainerParams(params);
    const bannerType = ["info", "success", "warn", "error"].includes(parsedParams.type)
      ? parsedParams.type as "info" | "success" | "warn" | "error"
      : "info";
    return <Banner type={bannerType}>{children}</Banner>;
  }

  // 快捷 Banner 容器
  if (["info", "success", "warn", "error"].includes(normalizedType)) {
    return <Banner type={normalizedType as "info" | "success" | "warn" | "error"}>{children}</Banner>;
  }

  // Grid 容器
  if (normalizedType === "grid") {
    const parsedParams = parseContainerParams(params);
    const cols = Number.parseInt(parsedParams.cols || "2", 10);
    const gap = Number.parseInt(parsedParams.gap || "8", 10);
    const rows = parsedParams.rows ? Number.parseInt(parsedParams.rows, 10) : undefined;
    const gridType = parsedParams.type || "normal";

    if (gridType === "images") {
      return <GridImages images={images.map(img => img.url)} cols={cols} gap={gap} rows={rows} />;
    }

    // Normal grid - 渲染子内容
    return (
      <div
        className="relative grid w-full my-6"
        style={{
          gridTemplateColumns: cols ? `repeat(${cols}, minmax(0, 1fr))` : undefined,
          gap: `${gap}px`,
          gridTemplateRows: rows ? `repeat(${rows}, minmax(0, 1fr))` : undefined,
        }}
      >
        {children}
      </div>
    );
  }

  // Masonry 容器
  if (normalizedType === "masonry") {
    const parsedParams = parseContainerParams(params);
    const gap = Number.parseInt(parsedParams.gap || "8", 10);
    return <MasonryImages images={images.map(img => img.url)} gap={gap} />;
  }

  // 默认渲染
  return <div className="my-6">{children}</div>;
}
