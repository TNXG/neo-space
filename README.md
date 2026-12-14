# Neo-Space

<div align="center">

**现代化全栈博客系统**

基于 Next.js 16 + Rust/Axum 构建的高性能博客平台，使用 Turborepo 编排前端与后端服务

[![License](https://img.shields.io/badge/license-AGPL-blue.svg)](LICENSE.md)
[![Next.js](https://img.shields.io/badge/Next.js-16.4-black.svg)](https://nextjs.org/)
[![Rust](https://img.shields.io/badge/Rust-edition_2024-orange.svg)](https://www.rust-lang.org/)
[![Turborepo](https://img.shields.io/badge/Turborepo-2.9-blueviolet.svg)](https://turbo.build/)
[![pnpm](https://img.shields.io/badge/pnpm-12.5-yellow.svg)](https://pnpm.io/)

[功能介绍](#核心特性) • [快速开始](#快速开始) • [项目结构](#项目结构) • [技术架构](#技术架构)

</div>

---

## 项目简介

Neo-Space 是一个功能丰富、性能卓越的现代化博客系统。仓库以 Turborepo monorepo 形式组织，包含两个独立的应用与一个共享包：

- **web**：Next.js 16 + React 19 前端，提供 SSR/SSG 渲染体验与现代管理后台
- **backend**：Rust + Axum 的高性能 API 服务，独立构建与部署，不依赖前端静态资源
- **packages/editor**：自建的轻量 Markdown / 富文本编辑器共享包（`@neo-space/editor`），集成 Milkdown 所见即所得与 CodeMirror 源码模式

### 设计理念

- **性能优先**：Rust 后端 + Next.js 前端，追求极致性能
- **类型安全**：TypeScript / Rust 双端类型安全
- **现代技术栈**：采用 Web 与 Rust 生态最新的最佳实践
- **可扩展性**：模块化 + monorepo 设计，便于维护与扩展

> **管理界面状态**：新后台位于 `apps/web/src/app/[locale]/(dashboard)`，入口 `/dashboard`（登录页 `/dashboard/signin`）。后台已接入**仪表盘概览**、**系统设置中心**（分节卡片与 AI / OAuth 专用界面）以及**文章与独立页面内容生产**（`/dashboard/posts`、`/dashboard/pages`）。编辑器集成自建 `@neo-space/editor`，支持 WYSIWYG、Split 与 Source 三模切换、Slash 快捷指令、浮动格式栏、图片直传与服务端草稿持续防抖同步；密码 / Passkey、会话、资料及内容数据读写由浏览器直连 Rust，使用 HttpOnly Cookie，不再经过 Next.js 认证代理。业务组件位于 `apps/web/src/components/dashboard`。

---

## 核心特性

### 内容管理与写作

- **文章与页面系统**：支持 Markdown 写作、代码高亮（Shiki）、KaTeX 数学公式、影视卡片解析与图片直传；文章支持多级分类、标签交互式录入、自定义 Slug、手动或 AI 结构化摘要生成；独立页面支持副标题与自定义排序。
- **现代化编辑器工作台**：集成 `@neo-space/editor`，提供 Milkdown 所见即所得（WYSIWYG）、CodeMirror 源码（Source）与分屏同步预览（Split）三模无缝切换并记忆偏好；支持 Slash (`/`) 命令菜单、选中即出的行内浮动工具栏（FloatingToolbar）与段落悬停块级工具栏（BlockToolbar）。
- **服务端草稿持续同步**：编辑过程防抖串行推送服务端草稿，新建文章自动分配草稿并同步 URL，防止意外断网或误触丢失；正式发布或保存时清空对应草稿。
- **统一正文渲染管线**：公共站与后台编辑器预览共享 Markdown 渲染管线（`markdown-pipeline.ts`）与 Prose 样式；富文本容器通过 React Portal 继承国际化等上下文，默认展示渲染结果，点击展开源码，按 `Esc` / `Ctrl+Enter` 结束编辑并折叠源码区。
- **组件语法与图片**：站点容器统一使用 JSX 风格标签，如 `<Grid cols={4}>...</Grid>`、`<Gallery>...</Gallery>`、`<Banner type="info">...</Banner>` 与 `<Info />`；标签内部保留完整 Markdown，支持嵌套，围栏代码块与行内代码中的标签不会被解析。画廊、图片网格与瀑布流直接从已解析的图片节点取数，支持引用式图片，不从 React 子节点反向还原 Markdown。
- **通用卡片**：`<Card title="浙江大学" subtitle="自动化（控制）" meta="August 2026 - Present" image="/logo.png" />` 支持引号属性、花括号属性值、可选 `href` 与正文描述，图片作为底层水印、文字位于上层；`<Cards title="教育">` 可嵌套多个 `<Card />` 组成横向滚动卡片组。
- **正文锚点**：目录与正文复用同一 Markdown / HTML 解析链，保留 HTML 标题 ID、命名锚点与段落等元素的 ID，并支持 H1–H6。目录、标题及正文页内链接滚动到目标时同步 URL 片段；直接访问带锚点的文章、浏览器前进后退和延迟挂载的正文也会定位目标。滚动遵守减少动态效果偏好，保留修饰键打开链接的浏览器行为。
- **Mermaid 多语言图表**：每次渲染使用独立的临时 DOM 容器，语言或源码变化、组件卸载时清理容器并丢弃过期结果，避免错误 SVG 残留到新页面。语法错误只在对应图表区域显示，提示支持中 / 英 / 日语，可展开查看原始源码；译文中的 Mermaid 语法仍需在内容编辑端修正，不自动重写标签或引号。
- **日记系统**：支持 Mood / Weather / Location 标签的情境化碎片记录。
- **LLM 内容索引**：`/llms.txt` 由 App Router 的 `route.ts` 生成纯文本 Markdown，列出最近最多 50 篇文章、30 篇日记及公开内容入口；链接使用 `NEXT_PUBLIC_SITE_URL`，未配置时使用 `https://www.example.com`，路由重验证间隔为 57600 秒。

### 评论系统

- 多层级评论：支持无限嵌套回复
- 悄悄说功能：仅评论者和管理员可见
- 评论管理：后台 `/dashboard/comments` 沿用收件箱式主从工作台，支持状态筛选、分页、当页与当前筛选跨页全选，以及按 `_id` 或明确的筛选范围批量已读、标记垃圾、删除。
- 评论详情：点击任意层级卡片，定位所属根评论并渲染含祖先、兄弟分支和所有后代的完整树，复用前台评论头部与 Markdown；可切换回复目标、编辑、置顶、私密和删除。桌面为并排详情栏，窄屏切换详情视图并提供返回入口。单节点删除包含后代，批量删除仅作用于选中范围；已删除祖先不在后端树响应中，无法还原。
- 后台回复与前台共用 `getUAInfo()` 采集浏览器、系统与 Client Hints，随正文提交给 Rust；提交失败保留草稿，成功后统一刷新列表与会话缓存。此前未保存结构化 UA 的评论不会因此自动补齐历史设备版本。
- API：`GET /api/comments?state=&page=&size=`、`PATCH /api/comments/state`、`DELETE /api/comments/batch`、`DELETE /api/comments/{_id}`、`PUT /api/comments/{_id}`、`POST /api/comments` 与既有 `pin` / `hide` 端点；无独立详情或搜索端点，数量来自分页 `total`
- 垃圾评论过滤：垃圾关键词、屏蔽 IP、Cloudflare Turnstile 与可选 AI 审核
- 实时通知：WebSocket 实时推送新评论

### 用户系统

- OAuth 认证：支持 GitHub 与 QQ 登录
- 匿名用户：可绑定邮箱成为正式用户
- 权限管理：区分普通用户和管理员

### 后台登录

- 登录页完整展示随机壁纸，不叠加全屏遮罩；实底圆角登录卡片隔离表单与背景，自动适配亮暗主题。桌面端（≥1024px）采用左侧插画、右侧表单的双栏布局，窄屏改为顶部插画区与下方单列表单；透明双角色贴纸完整置于卡片内，不参与交互或遮挡输入。贴纸资源为 `apps/web/public/angel-sticker.webp`，由 Next.js Image 按显示尺寸优化。输入博主**用户名或邮箱**后调用 `/api/owner/identify`，匹配后仅显示公开头像与名称，不展示账号明细或凭据。
- 密码 / Passkey、会话读取和退出由浏览器通过 `dashboard-api.ts` 直连 Rust，统一 `credentials: include`，JWT 不写入浏览器存储。Cookie 由 Rust 签发与清除；本地 HTTP 使用 SameSite=Lax，HTTPS 配置使用 Secure + SameSite=None 支持跨站 API。浏览器禁用第三方 Cookie 的跨站部署仍需改成同站 API 域名或部署层反向代理。
- 博主密码先在浏览器使用 Web Crypto `RSA-OAEP / SHA-256` 和后端 4096 位公钥加密，再直接提交 Rust。`GET /api/auth/password-key` 返回 `{ keyId, algorithm, publicKey }` 且禁止缓存；`POST /api/auth/tokens` 只接受 `{ identifier, encryptedPassword, keyId }`。Next.js 不持有解密私钥，Rust 仅在校验现有 bcrypt 哈希时短暂解密，并清零临时密码缓冲。浏览器加密失败时不提交登录请求。
- Rust 密码传输使用 `aws-lc-rs 1.18.2` 的 RSA 密钥生成与 OAEP 解密，应用侧公钥指纹使用 `sha2 0.11`，不再直接依赖 RustCrypto `rsa` 或 `sha2_010`；前端协议和数据库 bcrypt 哈希不变。AWS-LC 在本机编译原生代码，需要可用的 C/C++ 构建工具链；这不是 AWS 云服务调用，也不要求 AWS 账号。当前启用非 FIPS 后端，不代表 FIPS 认证部署。`jsonwebtoken` 仍间接依赖 RustCrypto `rsa`，因此锁文件中仍会保留它，但密码解密不再经过该实现。
- 此方案保护请求体，不是零知识密码协议，也不代替 HTTPS：仍须防止公钥被替换、脚本被篡改及会话泄露。私钥仅保存在单个 Rust 进程内，重启后旧密文失效；多实例需保证取公钥和提交登录命中同一实例。密文没有一次性挑战绑定，在进程密钥轮换前仍可能被重放，不能记录密文或将其视为非敏感数据。
- WebAuthn 的 RP 主机名及精确 Origin 使用后端 `FRONTEND_URL`，须与实际访问 Next.js 的地址一致（含协议、端口）；生产环境使用 HTTPS，本地可用 `http://localhost:3000`。`BACKEND_URL` 仍用于 API / OAuth 回调，不作为后台页面 Origin。
- 已在旧 API 域名下登记的 Passkey 无法跨 RP 主机名迁移。切换前端域名后，需通过可用的其他认证方式登录，再在新 Origin 重新登记；本站登录页不提供 Passkey 注册管理。
- 身份识别的等待、查询中、未找到账号及匹配成功状态统一显示在表单上方的身份卡片中；用户名输入框通过 `aria-describedby` 关联该区域，不在输入框下重复显示识别提示。
- `/api/owner/allow-login` 确认 Passkey 已配置后自动创建挑战并请求浏览器凭据，支持条件式填充时不阻塞密码输入；不支持时调用系统验证器。手动入口默认隐藏，仅在 Passkey 失败后显示带无障碍名称的低调密钥重试图标，无需先匹配用户名；密码提交时取消等待中的 Passkey，若已在验签则先等待会话写入完成。身份信息切换使用短透明度过渡，错误就近显示。

### 后台数据架构约定

- **目标架构**：后台 CSR 优先，浏览器使用统一 API 客户端直接调用 Rust；登录、Passkey、会话、退出、业务读取与变更均不经过 Next.js Server Actions / Route Handler 转发。App Router 只保留路由、静态元数据与页面外壳，尽量不用 RSC 获取后台业务数据；公共站 SSR/RSC 不受影响。具体约束见 `AGENTS.md` §20.1。
- **同步方式**：业务读取由 SWR（或该功能域既有 TanStack Query）管理，详情、列表、筛选、分页使用一致的资源 key。变更成功后更新或失效所有关联客户端缓存；退出清理受保护缓存，不依赖 `router.refresh()`、页面重载或 Next.js 缓存失效。后端事件和跨标签页会话变化通过同一缓存入口同步，避免多份数据状态长期分叉。
- **直连认证要求**：Cookie 由 Rust 设置与清除；浏览器启用适当的 `credentials`，后端配置精确的凭据 CORS、SameSite / Secure 和 CSRF 防护。生产环境必须 HTTPS，密码仍须先在浏览器加密。不能通过把 token 放入 localStorage 来绕过 Cookie 部署问题。
- **当前实现**：后台已移除旧 Server Action、服务端会话 Cookie 与认证转发模块，使用 SWR 共享 Owner 会话；旧的 Next.js 会话不会自动迁移，需要重新登录。Cookie 变更及登录请求要求精确可信 Origin 和 `X-Requested-With: Neo-Space-Dashboard`，Bearer API 客户端保持原有鉴权。Profile 变更回读聚合资料并更新会话缓存，Rust 通知公共站失效 `user-profile`。真实部署中的 Cookie、Passkey 与数据库写后回读仍须用授权测试账户验收。

### 文章与页面管理

- **列表与筛选**：文章列表由服务端按发布时间倒序分页，并按年份展示归档；保留搜索、分类筛选、草稿恢复及删除二次确认。公共 `/posts` 保留左侧摘要预览，右侧列表融合 [Zhilu](https://github.com/L33Z22L11/blog-v3) 的年份标题；标题优先，分类与标签弱化并在空间不足时渐隐。
- **创作与元数据**：抽屉式元数据面板承载分类选择、交互式标签录入（TagInput）、自定义 Slug、文章摘要及版权声明；页面支持副标题与排序。
- **图片直传**：支持本地图片直接上传至后端媒体存储并回填 Markdown 语法，上传请求支持超时保护与进度反馈。
- **实际差异保存**：未保存状态与提交补丁使用结构化比较；内容恢复原样后清除未保存提示，富文本初始化、格式序列化与撤销回原文不制造文件差异。
- **图片链接匹配**：编辑器「属性 → 图片链接」提供匹配入口，并逐链接显示等待、处理、成功或失败状态，以及原图尺寸、文件大小和具体错误。浏览器按原始 URL 的稳定哈希写入已有 `meta.images[hash] = { src, width, height, bytes, blurhash }`，保留其他元数据，随后随文章或页面正常保存；不改写 Markdown，也不新增后端扫描、查询或代理接口。公开正文与编辑预览从 `meta` 直接输出尺寸及 BlurHash 属性，解码占位并按比例预留空间。
  - 使用 `4×3` 低频 BlurHash、128 像素高质量 sRGB 采样；解码时按实际画布位图尺寸绘制，避免缓存 HTML 与客户端分辨率不一致导致裁剪错色。BlurHash 只用于抽象模糊占位，不保证细节或局部颜色与原图完全一致；调整编码后需重新匹配并保存，已有元数据不会自动改写。
  - BlurHash 系数优先由 WebGPU 计算；浏览器无适配器、设备丢失或计算失败时回退 CPU。GPU 可用性取决于浏览器、安全上下文和驱动。
  - 图片源必须允许浏览器 CORS 读取；失败逐图报告，不绕过跨域限制。匹配不限制原图像素、边长、文件大小或链接数量，只对计算用的采样图缩小；单图处理超时为 15 秒，格式由浏览器原生解码能力决定。尚未匹配的旧图片保留加载后读取自然尺寸的回退。

### 用户资料设置

- 设置父菜单下的「用户」对应原后台用户设置页。外侧分组复用 shadcn `Collapsible` 与现有 `Button`，图标统一使用项目 `@/lib/icons/inline-icon`；不在内容区重复设置列表。资料页与配置分组共用固定操作栏、字段行、未保存提示和帮助弹层。移动导航继续使用现有 shadcn Drawer。
- 复用 `GET/PATCH /api/user/profile`；基本字段仅提交修改值，社交变更提交完整 `socialIds`，删除平台时显式清空，保留其他平台。保存失败保留输入；保存成功但回读失败时只重试读取，避免重复提交。昵称、用户名及邮箱必填，URL/邮箱在提交前就地校验。头像当前通过 URL 维护，不提供未接入的上传按钮。
- 会话建立与资料读取各有匹配布局的 shadcn `Skeleton`，预留侧栏、头像、字段行、社交区及保存按钮位置；移动端改为单列。后台 401 不会清除公共站独立的 Reader Bearer 会话。

### 其他后台设置

- 外侧「设置」按使用场景合并为：`site`（站点信息、地址、追番）、`comments`、`friend-links`、`mail`、`oauth`、`ai`、`services`（搜索、网络代理、桌面令牌）。每个配置文档仍独立读取与保存；合并页只改变信息架构，不合并后端 option。
- 浏览器携带 Cookie 直连 Owner options API；集合读取为 `GET /api/options`（不带尾斜杠），单组读取及保存为 `GET/PUT /api/options/{key}`。读取后保留完整分组及未知字段，通过 PUT 保存本组；未配置与显式 `false`、空串保持区别，凭据使用密码输入且不持久化到浏览器存储。
- 草稿按分组保存在内存，切换设置分类不丢失未保存修改，侧栏显示未保存标记；保存只提交当前分组。合并页内 `Ctrl/Cmd+S` 优先提交当前焦点所在表单，否则仅在唯一存在未保存分组时提交该分组。保存前校验并定位第一个问题字段；保存后回读最终值，回读失败只允许重试读取。
- 站点页的「公开内容缓存」作为独立维护区块，与 SEO、地址及追番配置并列，不嵌套在 SEO 表单内；清除缓存只调用独立维护端点，不提交或丢弃任何配置草稿。
- **AI 设置专区**：采用专用界面编排，集中管理服务商增删改与模型分配（时间胶囊、内容翻译、评论 AI 审核）；服务商支持 OpenAI 兼容与 Jev 反垃圾类型，Jev 只会出现在评论审核的可选列表中。评论设置与 AI 设置共享同一份已保存模型状态，并双向链接。
- **网络代理**：`networkOptions.proxyUrl` 为空表示显式直连，不读取环境代理变量；支持 HTTP/HTTPS 与 SOCKS5（SOCKS5 使用 URL 中的 RFC 1929 凭据）。设置页将代理地址与用户名/密码分开编辑，保存时合并为带 userinfo 的 `proxyUrl`；「测试连接」用当前草稿通过后端真实出站传输探测固定目标，不保存配置，也不回显地址或凭据。配置保存后需重启后端生效，代理只作用于 Rust 后端发起的出站请求（前端部署在 Vercel，不读取该代理配置）。`NETWORK_PROXY_URL` 作为部署级环境变量覆盖数据库中的值，且不会回写数据库，适合本地开发连接共享数据库时指定本机代理；未设置或留空时使用 `networkOptions.proxyUrl`。本站前后端地址、回环 / 私有地址与单标签主机名直连；浏览器请求、未优化图片、SMTP、数据库以及 Meilisearch 进程自身发起的请求不在应用内代理范围内。
- **OAuth 设置专区**：固定 GitHub / QQ 两张服务卡片，开关直接写入 `providers[].enabled`；直观展示根据系统 URL 派生的 GitHub 回调地址，缺失时引导跳转地址配置。
- 服务与安全页包含搜索服务与 Owner 桌面令牌。

### 友链系统

- 自动健康检查：定时检测友链可用性
- 申请审核：支持友链申请与审核流程
- RSS 订阅：全量抓取 RSS / Atom / JSON Feed，最大 50MiB；按发布时间（缺失则用更新时间）选取最新文章，缓存仅保留这篇文章的有限摘要、条目总数与检查状态，不保存完整订阅源。批量检查最多同时处理 4 个站点；首包与读取空闲期限沿用健康检查超时，总抓取期限为其 3 倍（最多 120 秒）。
- 技术栈标签：展示友链使用的技术栈

### AI 集成

- 时间胶囊：AI 分析文章时效性，服务商和模型由 `summaryModel` 分配，`enableSummary` 控制启用。
- 内容翻译：后台按目标语言生成内容翻译，使用 `translationModel` 与 `enableTranslation`。
- 评论 AI 反垃圾：直接判断或评分，使用 `commentReviewModel`；在评论设置中同时启用反垃圾和 AI 审核后生效。
- Jev 反垃圾：服务商类型 `jev` 调用 TypeSafe System One（`POST {endpoint}/systemone`，Bearer 密钥），以 `noul` 返回垃圾概率；仅可用于评论审核。直接判断阈值为 0.5，评分模式把概率映射为 0–10 分后与 `aiReviewThreshold`（1–10）比较。
- 异步审核只对未被人工处理过的原状态（未读 / 待审核）执行垃圾降级；审核成功、失败、跳过或返回正常都不会改动人工审核状态，也不会把待审核评论自动放行。人工状态变更、编辑、隐藏与置顶通过 `moderationRevision` 使在途审核失效。
- 所有用途统一从 `providers` 获取接口地址与密钥；无服务商时返回配置错误，不再使用独立接口回退。用途模型留空时使用服务商默认模型。原先只配置独立接口的实例需先添加服务商并完成模型分配。

### 搜索功能

- Meilisearch 引擎：极速全文搜索
- 高亮显示：搜索结果关键词高亮
- 多维度搜索：支持文章和日记搜索

---

## 快速开始

### 环境要求

- Node.js >= 22
- pnpm >= 11 (推荐 pnpm 12)
- Rust（edition 2024，建议使用 rustup 维护）
- MongoDB >= 7.0
- Meilisearch（可选，用于全文搜索）

### 安装与启动

```bash
# 克隆项目
git clone https://github.com/tnxg/neo-space.git
cd neo-space

# 安装依赖（pnpm workspace 会处理所有 apps 与 packages）
pnpm install

# 配置环境变量
cp .env.example .env                            # 后端 + docker compose（根目录）
cp apps/web/.env.local.example apps/web/.env.local

# 启动全部开发服务（统一调度）
pnpm dev
```

### 环境变量约定

| 文件 | 使用方 | 说明 |
| --- | --- | --- |
| `.env` | `apps/backend`、`docker-compose.yml` | 后端从 `apps/backend` 启动时由 dotenv 向上查找；`PORT` 默认 8000 |
| `apps/web/.env.local` | Next.js | 只读取应用目录，**不会**读取仓库根 `.env`；默认对接 `http://localhost:8000/api` |

- 本地连接共享 / 线上 MongoDB 时，`.env` 必须保留 `ENV_OPTIONS_SYNC=false`：否则启动后会把本地 `FRONTEND_URL`、OAuth、Turnstile 等值写回数据库 `options` 集合，覆盖线上配置。确实要初始化数据库时改用 `cargo run -- --sync-config`。
- `apps/web` 的 `REVALIDATION_SECRET` / `REVALIDATION_SALT` 必须与根 `.env` 完全一致，ISR 刷新才会生效。
- 后端开发脚本依赖 `cargo-watch`：`cargo install cargo-watch`。

### 单独启动某个应用

```bash
pnpm dev:web      # Next.js 前端 (默认 :3000)
pnpm dev:backend  # Rust/Axum 后端 (默认 :8000)
```

### 构建

```bash
pnpm build           # 构建所有应用（Turbo 自动按依赖顺序）
pnpm build:web       # 仅构建前端
pnpm build:backend   # 仅构建 Rust 后端
```

### Docker

仓库提供了两个 compose 文件：

```bash
docker-compose up -d                       # 默认编排
docker-compose -f docker-compose.backend.yml up -d   # 后端 + MongoDB / Meilisearch
```

---

## 项目结构

```
neo-space/
├── apps/
│   ├── web/                 # Next.js 16 前端 (@neo-space/web)
│   │   ├── src/
│   │   │   ├── app/         # App Router
│   │   │   ├── components/  # 组件库
│   │   │   ├── lib/         # 工具库（按域分子目录）
│   │   │   ├── hooks/       # 自定义 Hooks
│   │   │   ├── stores/      # Zustand 状态
│   │   │   ├── types/       # TypeScript 类型
│   │   │   └── actions/     # Server Actions
│   │   └── public/
│   │
│   └── backend/             # Rust/Axum 后端 (@neo-space/backend)
│       ├── src/
│       │   ├── main.rs      # 服务入口
│       │   ├── app.rs       # 应用状态与路由组装
│       │   ├── handlers/    # 请求处理器（auth/post/comment/link/...）
│       │   ├── routes/      # 路由定义
│       │   ├── models/      # 数据模型
│       │   ├── services/    # 业务服务
│       │   ├── tasks/       # 后台任务
│       │   ├── middleware/  # 中间件
│       │   ├── realtime/    # WebSocket 与事件总线
│       │   └── utils/
│       ├── Cargo.toml
│       └── Dockerfile
│
├── packages/
│   └── editor/              # 所见即所得与源码编辑器 (@neo-space/editor)
│
├── scripts/                 # 脚本（统一 dev 启动等）
├── turbo.json               # Turborepo 任务编排
├── pnpm-workspace.yaml      # pnpm workspace 定义
├── docker-compose.yml
└── docker-compose.backend.yml
```

---

<a id="技术架构"></a>

## 技术架构

### 整体架构

```
客户端层 (Browser / Mobile / RSS)
    ↓
CDN / 反向代理层 (Nginx / Cloudflare)
    ↓
应用层
    ├── apps/web       Next.js 前端       → 客户端状态 (Zustand)
    └── apps/backend   Rust/Axum 服务     → 服务端缓存 (Moka)
    ↓
数据层
    ├── MongoDB (主数据库)
    ├── Meilisearch (搜索引擎)
    └── External APIs (OpenAI, OAuth)
```

### 技术栈总览

| 层级       | 选型                | 说明                       |
| ---------- | ------------------- | -------------------------- |
| 编排       | Turborepo 2.9       | monorepo 任务调度          |
| 包管理     | pnpm 12             | workspace 依赖管理         |
| 前端框架   | Next.js 16 / React 19 | SSR / SSG / App Router   |
| 前端语言   | TypeScript 5.9      | 类型安全                   |
| 前端样式   | Tailwind CSS 4      | 原子化 CSS                 |
| 富文本编辑 | Milkdown 7 / CodeMirror 6 | WYSIWYG & 源码双模式      |
| 后端框架   | Axum 0.8            | 异步 Web 框架              |
| 运行时     | Tokio 1.52          | 异步运行时                 |
| 数据库     | MongoDB 7           | 主数据存储                 |
| 搜索       | Meilisearch         | 全文搜索                   |
| 缓存       | Moka 0.12 / SWR     | 后端 + 前端缓存            |
| 实时       | WebSocket + broadcast | 事件订阅推送             |
| 文档       | Utoipa + Swagger UI | OpenAPI 自动生成           |

### 前端 (apps/web)

- **路由**：Next.js App Router，路由组 `(main)` 共享布局
- **状态**：Zustand（auth / theme / search / comment）+ SWR + URL state
- **主题**：CSS 变量驱动，`light / dark / system` 三模式持久化
- **渲染策略**：SSR（首页、文章、分类）/ SSG（RSS）/ CSR（评论、搜索弹窗等）
- **API**：统一通过 `src/lib/api/client.ts` 调用，类型定义在 `src/types/api.ts`
- **响应包装**：所有接口返回 `ApiResponse<T> = { code, status, message, data }`

### 管理能力

- 后端保留内容管理、站点设置、管理员认证与 dashboard overview 等管理 API。
- JWT、密码与 Passkey 认证不随旧面板移除；管理接口继续遵循原有权限校验。
- 新管理 UI 完整实现登录认证、仪表盘总览、系统设置中心以及文章与独立页面的内容生产闭环；不再提供旧面板静态资源或开发反代，也无需构建独立 Vue 应用。
- `packages/editor` 为轻量自建的编辑器共享包，基于 Milkdown 与 CodeMirror，无需打包构建步骤，源码直出，由 Next.js `transpilePackages` 统一参与打包。

### 后端 (apps/backend)

- **AppState**：MongoDB 连接池、Moka 缓存、reqwest 客户端、WebSocket 事件总线、应用配置、Meilisearch 客户端
- **路由**：`Router::nest()` 模块化分组，附带 CORS / Trace / Auth 中间件
- **处理器分层**：缓存检查 → DB 查询 → 缓存写入 → 事件广播 → 前端缓存失效通知
- **后台任务**：`tokio::spawn` 调度
  - 友链健康检查（定时）
  - 网易云音乐播放状态（轮询）
  - Meilisearch 启动时全量同步
- **写后同步**：后台内容变更成功后，显式失效 Moka 缓存、同步 Meilisearch，并通知 Next.js 刷新 ISR
- **OpenAPI**：通过 Utoipa 宏自动生成，Swagger UI 提供交互式文档

---

## 数据模型

### Post (文章)

- 基础：`_id`、`title`、`text`、`slug`、`categoryId`
- 关联：`category`（查询时填充）
- 摘要：`summary`（手动）、`aiSummary`（AI 生成）
- 其他：`tags[]`、`allowComment`、`isPublished`、`copyright`、`images[]`

### Note (日记)

- 基础：`_id`、`nid`（数字 ID）、`title`、`text`
- 情境：`mood`、`weather`、`location`
- 配置：`allowComment`、`isPublished`、`bookmark`

### Comment (评论)

- 基础：`_id`、`ref`、`refType`、`author`、`mail`、`link`
- 内容：`text`（Markdown）
- 状态：`state`（0=未读 / 1=已读 / 2=垃圾 / 3=隐藏）
- 功能：`pin`（置顶）、`isWhispers`（悄悄说）
- 关联：`rid`（回复 ID）、`pid`（父 ID）、`children`
- AI：`aiReply`

### User (用户)

- 基础：`_id`、`username`、`mail`、`role`
- 认证：`password`、`accounts[]`（OAuth）
- 资料：`avatar`、`website`、`bio`

### Link (友链)

- 基础：`_id`、`name`、`url`、`description`、`avatar`
- 状态：`active`、`isPublished`
- 健康：`healthStatus`、`lastChecked`、`responseTime`
- 其他：`techStack[]`、`rss`

### 索引设计

| 集合       | 索引字段                       | 类型      |
| ---------- | ------------------------------ | --------- |
| posts      | slug, categoryId, created      | 唯一/普通 |
| notes      | nid, created                   | 唯一/普通 |
| comments   | ref+refType, rid, created      | 复合/普通 |
| users      | username, accounts.providerId  | 唯一      |
| links      | url, active                    | 唯一/普通 |
| categories | slug, name                     | 唯一      |

---

## API 设计

### 路由结构

```
/api
├── /auth                # OAuth、当前用户、绑定匿名
├── /posts               # 文章 CRUD、slug、相邻文章
├── /notes               # 日记
├── /comments            # 评论
├── /links               # 友链
├── /categories          # 分类
├── /admin               # 管理接口
├── /aggregate/nav       # 导航聚合（recent + categories）
├── /revalidate          # 前端缓存重验证
├── /config              # 站点配置
├── /health              # 健康检查
└── /ws                  # WebSocket
```

### 标准响应

```json
// 成功
{ "code": 200, "status": "success", "message": "操作成功", "data": { } }

// 分页
{
  "code": 200, "status": "success", "message": "获取成功",
  "data": {
    "items": [],
    "pagination": {
      "total": 100, "current_page": 1, "total_page": 10,
      "size": 10, "has_next_page": true, "has_prev_page": false
    }
  }
}

// 错误
{ "code": 400, "status": "failed", "message": "错误描述", "data": null }
```

---

## 实时通信

### 事件类型

| 事件                | 说明             |
| ------------------- | ---------------- |
| comment.created     | 新评论创建       |
| comment.updated     | 评论更新         |
| comment.deleted     | 评论删除         |
| post.created        | 文章发布         |
| post.updated        | 文章更新         |
| link.health_changed | 友链健康状态变化 |

### 实现

- 后端：`tokio::sync::broadcast` 维护全局事件通道，由业务写入和健康检查任务发布事件
- 前端：`useWebSocket` Hook 自动连接 / 重连，结合 SWR 自动刷新缓存与 Toast 通知

---

## 缓存策略

```
L1  Next.js Data Cache         (服务端)
L2  Browser HTTP Cache         (浏览器)
L3  CDN Cache                  (边缘)
L4  Application Cache          (Moka / SWR / Zustand persist)
L5  Database Query Cache       (MongoDB / Meilisearch)
```

**Moka（后端）**：容量 10,000，TTL 5 分钟，TTI 1 分钟，LRU 驱逐。
**SWR（前端）**：去重 5 秒，重试 3 次，保持旧数据，窗口聚焦/网络重连自动重新验证。
**失效**：路径级 (`revalidatePath`)、标签级 (`revalidateTag`)、TTL/TTI 到期、WebSocket 事件触发。

---

## 安全

- **JWT**：HS256，7 天有效期，HttpOnly Cookie
- **CORS**：白名单 `FRONTEND_URL`，允许凭证，预检缓存 1 小时
- **防垃圾评论**：长度检查、链接数限制、敏感词过滤、Cloudflare Turnstile
- **API 防护**：参数化查询、内容净化、SameSite Cookie，可选速率限制

---

## 部署

### Docker 化

- MongoDB 7（ReplicaSet 模式）
- Meilisearch v1.5
- Backend：CI 使用 Rust / musl 编译二进制，Alpine 3.23 运行镜像保留原生 ONNX Runtime；构建和部署不依赖 JavaScript 管理面板产物
- Frontend：Alpine 基础镜像 + `.next` 缓存优化

### 生产架构

```
负载均衡层 (Nginx / AWS ALB)
    ↓
CDN / WAF (Cloudflare)
    ↓
应用集群
    ├── Frontend (Next.js) × N
    └── Backend (Rust/Axum API) × N
    ↓
数据层
    ├── MongoDB ReplicaSet (3 节点)
    └── Meilisearch
```

### 环境变量

- **backend**：MongoDB 连接串、JWT 密钥、OAuth 应用凭证、OpenAI API Key、Meilisearch 配置、`FRONTEND_URL`
- **web**：`NEXT_PUBLIC_API_URL` 等站点配置

---

## 开发与贡献

```bash
pnpm install
pnpm dev               # 同时启动 web / backend 与共享包开发任务
pnpm lint              # 全仓 lint
pnpm typecheck         # 全仓类型检查
```

提交流程：

1. Fork 项目并创建功能分支
2. 提交更改（建议使用约定式提交）
3. 推送并创建 Pull Request

---

## 许可证与致谢

本项目以 **AGPL-3.0** 协议发布，详见 [LICENSE.md](LICENSE.md)。

### 第三方致谢

- 感谢 Next.js、Axum、MongoDB、Meilisearch、Tailwind CSS、Milkdown、CodeMirror 等开源项目使本项目成为可能。
