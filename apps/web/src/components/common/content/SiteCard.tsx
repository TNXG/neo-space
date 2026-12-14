"use client";

import type { ReactNode } from "react";
import { createContext, useContext } from "react";
import { cn } from "@/lib/utils";
import { Link } from "@/locales/navigation";

export type SiteCardVariant = "glass" | "legacy";
export type SiteCardWatermarkTone = "original" | "muted";

interface SiteCardGroupConfig {
  variant?: SiteCardVariant;
  tone?: SiteCardWatermarkTone;
}

const SiteCardGroupContext = createContext<SiteCardGroupConfig>({});

/**
 * 解析卡片风格参数，未指定或非法值返回 undefined 以允许继承父级配置。
 * @param value 原始属性字符串
 * @returns 归一化后的卡片风格
 */
export function parseSiteCardVariant(value?: string): SiteCardVariant | undefined {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "glass" || normalized === "legacy") return normalized;
  return undefined;
}

/**
 * 解析水印色调参数，未指定或非法值返回 undefined 以允许继承父级配置。
 * @param value 原始属性字符串
 * @returns 归一化后的水印色调
 */
export function parseSiteCardWatermarkTone(value?: string): SiteCardWatermarkTone | undefined {
  const normalized = value?.trim().toLowerCase();
  if (normalized === "original" || normalized === "muted") return normalized;
  return undefined;
}

interface SiteCardProps {
  title?: string;
  subtitle?: string;
  meta?: string;
  image?: string;
  href?: string;
  variant?: SiteCardVariant;
  tone?: SiteCardWatermarkTone;
  children?: ReactNode;
}

/**
 * 通用卡片：默认采用无阴影纸感玻璃与定向渐变遮罩水印；
 * 可通过 `variant="legacy"` 切回旧版平铺样式，支持链接与 Markdown 描述。
 * @param props 卡片属性
 * @returns 卡片元素
 */
export function SiteCard({
  title,
  subtitle,
  meta,
  image,
  href,
  variant,
  tone,
  children,
}: SiteCardProps) {
  const groupConfig = useContext(SiteCardGroupContext);
  const resolvedVariant = variant ?? groupConfig.variant ?? "glass";
  const resolvedTone = tone ?? groupConfig.tone ?? "original";
  const interactive = Boolean(href);
  const isLegacy = resolvedVariant === "legacy";

  const className = isLegacy
    ? cn(
        "relative my-6 flex min-h-32 w-full max-w-sm shrink-0 flex-col justify-center overflow-hidden rounded-2xl border border-border/60 bg-card px-6 py-5 text-card-foreground",
        interactive && "cursor-pointer outline-none transition-colors duration-(--motion-duration-fast) ease-(--motion-ease-out) hover:border-foreground/25 hover:bg-secondary/40 focus-visible:ring-2 focus-visible:ring-ring",
      )
    : cn(
        "group/site-card relative my-6 flex min-h-[132px] w-full max-w-[364px] shrink-0 flex-col justify-between gap-3.5 overflow-hidden rounded-2xl border border-primary-300/70 bg-card/75 px-[22px] py-[18px] text-card-foreground backdrop-blur-md [background-image:radial-gradient(120%_100%_at_100%_0%,color-mix(in_srgb,var(--primary)_6%,transparent)_0%,transparent_62%)]",
        interactive && "cursor-pointer outline-none transition-[border-color,background-color,transform] duration-(--motion-duration-fast) ease-(--motion-ease-out) hover:border-primary/40 hover:bg-card active:scale-[0.988] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
      );

  const content = isLegacy
    ? (
        <>
          {image && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 flex w-36 items-center justify-end overflow-hidden opacity-[0.12] select-none">
              <img src={image} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="h-36 w-36 max-w-none object-contain object-right" />
            </span>
          )}
          <div className="relative z-10 flex min-w-0 flex-col gap-1">
            {title && <h3 className="m-0 text-lg font-semibold leading-snug text-foreground">{title}</h3>}
            {subtitle && <p className="m-0 text-base leading-relaxed text-foreground/80">{subtitle}</p>}
            {meta && <p className="m-0 mt-1 text-sm leading-snug text-muted-foreground">{meta}</p>}
            {children && (
              <div className="mt-2 text-sm leading-relaxed text-muted-foreground [&_p]:m-0 [&_p]:text-sm [&_p]:leading-relaxed [&_p]:text-muted-foreground">
                {children}
              </div>
            )}
          </div>
        </>
      )
    : (
        <>
          {interactive && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-4 right-4 z-20 inline-flex size-[26px] items-center justify-center rounded-full border border-transparent text-primary-600 transition-[color,background-color,border-color] duration-(--motion-duration-fast) ease-(--motion-ease-out) group-hover/site-card:border-primary/35 group-hover/site-card:bg-primary/10 group-hover/site-card:text-primary"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
                <path d="M7 17L17 7" />
                <path d="M8 7h9v9" />
              </svg>
            </span>
          )}
          {image && (
            <span
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute -right-3 -bottom-4 flex size-[156px] items-center justify-end overflow-hidden opacity-[0.14] select-none transition-opacity duration-(--motion-duration-fast) ease-(--motion-ease-out) [mask-image:linear-gradient(112deg,transparent_8%,rgba(0,0,0,0.42)_48%,rgba(0,0,0,0.92)_100%)] [-webkit-mask-image:linear-gradient(112deg,transparent_8%,rgba(0,0,0,0.42)_48%,rgba(0,0,0,0.92)_100%)]",
                interactive && "group-hover/site-card:opacity-[0.18]",
              )}
            >
              <img
                src={image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className={cn(
                  "h-full w-full max-w-none object-contain object-center",
                  resolvedTone === "muted" && "grayscale-[0.72] contrast-[1.06]",
                )}
              />
            </span>
          )}
          <div className={cn("relative z-10 flex min-w-0 flex-col gap-[3px]", interactive && "pr-8")}>
            {title && (
              <h3 className="m-0 text-[1.03125rem] font-semibold leading-snug tracking-[-0.015em] text-foreground">
                {title}
              </h3>
            )}
            {subtitle && (
              <p className="m-0 text-sm font-[450] leading-relaxed text-primary-700">
                {subtitle}
              </p>
            )}
            {children && (
              <div className="mt-1.5 text-[0.84375rem] leading-relaxed text-muted-foreground [&_p]:m-0 [&_p]:text-[0.84375rem] [&_p]:leading-relaxed [&_p]:text-muted-foreground">
                {children}
              </div>
            )}
          </div>
          {meta && (
            <div className="relative z-10 mt-auto flex min-w-0 items-center gap-2">
              <span aria-hidden="true" className="size-[5px] shrink-0 rounded-full bg-primary/70" />
              <p className="m-0 text-[0.78125rem] font-[450] leading-snug tracking-[0.01em] tabular-nums text-primary-600">
                {meta}
              </p>
            </div>
          )}
        </>
      );

  if (!href) {
    return (
      <article data-card-variant={resolvedVariant} className={className}>
        {content}
      </article>
    );
  }

  if (href.startsWith("/")) {
    return (
      <Link href={href} data-card-variant={resolvedVariant} className={cn(className, "no-underline")}>
        {content}
      </Link>
    );
  }

  return (
    <a href={href} target="_blank" rel="noopener noreferrer" data-card-variant={resolvedVariant} className={cn(className, "no-underline")}>
      {content}
    </a>
  );
}

interface SiteCardsProps {
  title?: string;
  variant?: SiteCardVariant;
  tone?: SiteCardWatermarkTone;
  children?: ReactNode;
}

/**
 * 卡片横向分组：左侧风格化条纹标题，下方横向等高滚动卡片；
 * 支持在分组层设置 `variant` / `tone` 并向下传递给子卡片。
 * @param props 分组属性
 * @returns 卡片分组元素
 */
export function SiteCards({ title, variant, tone, children }: SiteCardsProps) {
  const resolvedVariant = variant ?? "glass";
  const isLegacy = resolvedVariant === "legacy";

  return (
    <SiteCardGroupContext.Provider value={{ variant, tone }}>
      <section data-cards-variant={resolvedVariant} className="my-6 flex min-w-0 flex-col gap-3.5">
        {title && (
          <div className={cn("flex items-center", isLegacy ? "gap-2" : "gap-2.5")}>
            <span
              aria-hidden="true"
              className={cn(
                "shrink-0 -skew-x-12 [background:repeating-linear-gradient(120deg,var(--primary)_0_2.5px,transparent_2.5px_5px)]",
                isLegacy ? "h-4 w-4 rounded-[0.15rem]" : "h-[15px] w-[15px] rounded-[2.5px]",
              )}
            />
            <h3
              className={cn(
                "m-0 shrink-0 font-semibold leading-none text-primary",
                isLegacy ? "text-base" : "text-[0.9375rem] tracking-[-0.01em]",
              )}
            >
              {title}
            </h3>
            {!isLegacy && (
              <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-border to-transparent" />
            )}
          </div>
        )}
        <div className="scrollbar-hide -mx-1 flex items-stretch snap-x snap-mandatory gap-4 overflow-x-auto px-1 pb-2 [&>article]:my-0 [&>a]:my-0">
          {children}
        </div>
      </section>
    </SiteCardGroupContext.Provider>
  );
}
