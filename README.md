# OZERO 独立站前端

OZERO 海外 DTC 独立站前端项目，基于 **Nuxt 4** 构建。使用 **Shopify Headless** 提供商品、购物车、结账、站点内容与客户账户能力，商品评价接入 Judge.me，联系表单与通知由服务端邮件通道处理。

项目历史更改记录统一维护在 [catlog.md](catlog.md)。

Blog V1 发布开关已开启，接入 Shopify `journal` 的首批 3 篇英文文章，支持列表、栏目分页、正文、关联商品和 SEO。验收记录与发布开关说明见 [Blog V1 方案](docs/blog-v1-plan.md) 和 [Blog 发布与撤稿](docs/blog-visibility.md)。

日常 Shopify 后台发文、配图、挂商品、定时与撤稿步骤见 [OZERO Journal 运营操作手册](docs/blog-operations-guide.md)；选题 brief、英文写作与素材规范见 [Blog 编写与素材指南](docs/blog-editorial-guide.md)。

## 目录

- [技术栈](#技术栈)
- [快速启动](#快速启动)
- [环境变量](#环境变量)
- [Shopify Headless 架构](#shopify-headless-架构)
- [国际化与市场](#国际化与市场)
- [常用命令](#常用命令)
- [项目结构](#项目结构)
- [架构与开发规范](#架构与开发规范)
- [路由约定](#路由约定)
- [测试与质量门禁](#测试与质量门禁)
- [店面安全](#店面安全)
- [部署说明](#部署说明)

## 技术栈

| 分类 | 技术 | 说明 |
|---|---|---|
| 前端框架 | `Nuxt 4.4.x` | SSR、SEO、文件路由、服务端能力 |
| UI 组件 | `@nuxt/ui` | 基础 UI 组件、图标、主题能力 |
| 图片优化 | `@nuxt/image` | 商品图、Banner、响应式图片优化 |
| SEO | `@nuxtjs/seo` | sitemap、robots、canonical、schema 等 |
| 状态管理 | `@pinia/nuxt` | 购物车、UI 状态、访客与收藏状态 |
| 工具函数 | `@vueuse/nuxt` | 常用组合函数 |
| 国际化 | `@nuxtjs/i18n` | 英文默认路由，日文 `/ja`、韩文 `/ko`；分域懒加载词典 |
| 第三方脚本 | `@nuxt/scripts` | GTM、GA4、Meta Pixel 等第三方脚本加载 |
| 无障碍 | `@nuxt/a11y` | 开发期 a11y 审计与提示 |
| OG image | `nuxt-og-image` | 动态社交分享图能力（当前默认关闭） |
| 测试 | `Vitest` + `@nuxt/test-utils` + `MSW` | 单元测试与 HTTP 契约测试 |
| 开发语言 | `TypeScript` | 类型约束和可维护性 |
| 包管理器 | `pnpm` | 统一依赖安装方式 |
| HTTP 请求 | Nuxt `$fetch` | 不使用 `axios`，原生适配 SSR、runtime config 与缓存 |

## 快速启动

### 1. 准备环境

版本要求（CI 与镜像版本约定见 [GitHub Actions 版本约定](docs/github-actions.md#版本与权限)）：

```text
Node.js 24.22.1（与 .node-version 一致；Node 24 最低安全版本为 24.22.1）
pnpm 11.13.1（与 package.json#packageManager 一致）
```

### 2. 安装依赖

```bash
pnpm install
```

### 3. 配置环境变量

复制开发环境模板，并填入 Shopify 店铺域名及服务端凭据：

```bash
cp .env.development.example .env.development
```

Windows PowerShell：

```powershell
Copy-Item .env.development.example .env.development
```

### 4. 启动开发环境

```bash
pnpm dev
```

默认访问地址为 `http://localhost:3000`；端口占用时可指定端口：

```bash
pnpm dev -- --port 3001
```

### 5. 构建与本地预览

```bash
# 使用 .env.development 做构建验证
pnpm build:dev

# 使用 .env.production 做生产构建并本地预览（首次需复制 .env.production.example -> .env.production）
pnpm build
pnpm preview
```

## 环境变量

项目按环境拆分配置文件：

```text
.env.development          本机开发实际配置，不提交
.env.production           生产构建实际配置，不提交
.env.development.example  开发环境模板，可提交
.env.production.example   生产环境模板，可提交
.env.example              通用变量说明模板
```

核心开关变量：

| 变量 | 可见范围 | 说明 |
|---|---|---|
| `NUXT_PUBLIC_SITE_URL` | 浏览器 + 服务端 | 站点域名，用于 SEO、canonical、schema |
| `NUXT_DISABLE_REMOTE_FONT_PROVIDERS` | 构建时 | 是否禁用 Google Fonts / Google Icons 远程 metadata provider（开发默认 `true`） |
| `NUXT_PUBLIC_USE_MOCK` | 浏览器 + 服务端 | 是否使用本地预览 fixtures（开发/生产模板均为 `false`，实时数据走 Shopify） |

安全与边界约定：

- 任何密钥、私密配置和后台 token 均放在服务端变量，禁止放进 `NUXT_PUBLIC_*`。
- `.env.development` 和 `.env.production` 不提交到代码仓库；需要团队同步的变量仅更新 `.env.*.example`。
- 启用 `NUXT_PUBLIC_USE_MOCK=true` 仅用于本地商品、分类、搜索、购物车和评价预览，不模拟账户、订单或结账。
- 买家 IP 头配置见 [买家 IP 配置速查](docs/shopify-checkout-authentication.md#配置速查)；完整安全与 Turnstile 变量契约见 [店面安全加固](docs/storefront-security-hardening.md)。

## Shopify Headless 架构

- [Shopify 分类动态筛选与历史链接兼容](docs/shopify-collection-filters.md)
- [PDP 默认主图、颜色选择与画廊管理](docs/shopify-product-media.md)

### 核心业务与数据接入

- **Best Sellers** 优先展示 Shopify 后台人工排序的集合，集合不可用时自动采用全店销量排序。[榜单运营与分页说明](docs/ranked-product-pages.md)
- **Only at OZERO** 展示 Shopify 智能集合的独家商品，提供首页专题和 `/only-at-ozero` 列表页。[集合运营说明](docs/ranked-product-pages.md#在-shopify-后台维护-only-at-ozero)
- **目录、购物车与结账**：使用 Shopify Storefront / Admin API 提供商品、集合、预测搜索、动态运费与购物车能力。结算采用 Shopify Hosted Checkout 与 Checkout Kit Web，经 `POST /api/shopify/checkout` 在服务端校验客户身份、传递买家 IP 并返回受信任的结账地址。详见 [登录与结账衔接](docs/shopify-checkout-authentication.md)、[Shopify 结账与支付边界](docs/shopify-checkout-payment.md) 与 [Kit Web 业务接入文档](docs/shopify-checkout-kit-web.md)。
- **账户与订单**：使用 Shopify Customer Account 提供登录、资料、地址簿、收藏、浏览历史与订单自助查询，游客可通过订单号与下单邮箱只读查单，物流轨迹接入 17TRACK。详见 [Shopify 账户中心](docs/shopify-account.md)、[游客查单](docs/guest-order-lookup.md) 与 [17TRACK 物流追踪](docs/seventeen-track.md)。
- **内容与运营配置**：首页轮播（`home_banner`）、精选分类（`home_featured_collection`）、品牌图文与信任栏（`home_editorial` / `home_trust_item`）、公告栏（`announcement_bar`）、导航菜单（`main-menu` / `footer`）、尺码表（`ozero_size_guide_row`）、FAQ / 政策、社媒链接及博客均通过 Shopify Metaobjects、Navigation Menus 与 Blog API 驱动，并配合服务端标签缓存与 Webhook 实时刷新。详见 [运营可控性整合说明](docs/shopify-operational-controllability.md) 与 [动态 USD 市场与实时同步说明](docs/shopify-markets-realtime-sync.md)。
- **PDP 推荐、扩展内容与评价**：PDP 推荐商品由 Storefront API `productRecommendations` 提供；商品特性、规格分组与视频从 Shopify 商品描述和媒体提取；商品评价由服务端调用 Judge.me 私有 API 提供（`NUXT_JUDGEME_SHOP_DOMAIN` 留空时回退 Shopify 域名）。详见 [PDP 推荐与评价](docs/shopify-pdp-recommendations-reviews.md) 与 [PDP 扩展内容](docs/shopify-pdp-extended-content.md)。
- **隐私合规、统计与行为分析**：Cookie settings 采用 opt-out，Shopify 地区权限允许时默认启用可选 Cookie。退出后立即停止对应追踪，退出分析时清理 Shopify 归因 Cookie。现有 GTM 容器按需挂载 GA4、Microsoft Clarity（前端为 `/account`、`/orders`、`/login` 等私密路由应用 `data-clarity-mask="true"` 并同步 Consent API v2）与 AppLovin Ads (Axon) Pixel（绑定 `ozero_ads_ready` + `ad_storage` 同意门控，前端保留 `aleid`/`alart` 归因参数，服务端补充 CSP 白名单与 `_axwrt → axwrt` 第一方 Cookie 增强识别；结账与 `purchase` 由 AppLovin Shopify App 负责）。详见 [Cookie 设置](docs/cookie-settings.md)、[GTM / GA4 配置](docs/analytics/google-tag-manager.md)、[Microsoft Clarity 接入指南](docs/analytics/microsoft-clarity.md) 与 [AppLovin Pixel 接入指南](docs/analytics/applovin-pixel.md)。

### 全局自托管字体（MiSans + Noto 日韩）

全站拉丁文字使用自托管 **MiSans**（Latin 子集），日语与韩语页面分别按需加载切片后的 **Noto Sans JP** 与 **Noto Sans KR**，不依赖运行时远程字体 provider（由 `config/nuxt-fonts.ts` 控制，`NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true` 可强制禁用远程 Google provider）。

涉及文件与脚本：

- `public/fonts/MiSans-Latin.woff2`、`scripts/subset-misans.py`、`scripts/font-fallback-metrics.py`
- `public/fonts/noto/`、`scripts/fonts/`、`config/noto-fonts.json`
- `app/assets/css/main.css`、`nuxt.config.ts`、`app/app.vue`

更换 MiSans 字体版本时重新裁剪并计算回退度量（日韩字体切片与 CDN 托管见 [字体文档](docs/fonts.md)）：

```bash
pip install fonttools brotli
python scripts/subset-misans.py "MiSans VF.ttf"
python scripts/font-fallback-metrics.py public/fonts/MiSans-Latin.woff2
```

## 国际化与市场

- **界面语言**：通过 `@nuxtjs/i18n` 提供英文 `/`、日文 `/ja`、韩文 `/ko` 三个语言入口，静态词典按 `common / commerce / account / content / copy` 拆分，动态内容通过 Shopify language 查询译文；关闭浏览器语言与 Cookie 自动重定向。
- **收货国家与币种**：收货国家（`ozero_country` Cookie）与界面语言解耦，基于 Storefront API `localization` 动态加载 Shopify `USD` 市场（未配置或异常时安全降级至静态 `US` / `JP` / `KR`），全链路统一使用 USD。
- **发布控制**：市场启用、展示、结账与索引开关集中在 `config/storefront-markets.ts`（当前 `en`/`ja`/`ko` 均已开放入口与结账，`ja`/`ko` 默认 `noindex`）。

详见 [i18n 说明](docs/i18n.md)、[动态 USD 市场与实时同步](docs/shopify-markets-realtime-sync.md)、[内容上下文](docs/shopify-content-context.md) 与 [购物车市场一致性](docs/shopify-cart-market-consistency.md)。

## 常用命令

| 命令 | 环境文件 | 用途 |
|---|---|---|
| `pnpm install` | - | 安装依赖 |
| `pnpm dev` | `.env.development` | 本地开发服务器 |
| `pnpm dev:prod` | `.env.production` | 使用生产变量本地排查 |
| `pnpm dev:host` | `.env.development` | 监听局域网（移动端真机调试） |
| `pnpm build:dev` | `.env.development` | 开发变量构建验证 |
| `pnpm build` | `.env.production` | 生产构建 |
| `pnpm preview` | `.env.production` | 本地预览生产构建 |
| `pnpm lint` / `pnpm lint:fix` | - | ESLint 检查 / 自动修复 |
| `pnpm typecheck` | - | `vue-tsc` 类型检查 |
| `pnpm test` / `pnpm test:watch` | - | Vitest 单元测试（单次 / watch） |
| `pnpm test:deploy` | - | 部署脚本与配置回归测试 |
| `pnpm i18n:check` | - | 检查多语言 key、空值、插值与源码引用 |

## 项目结构

```text
ozero-storefront/
├─ app/
│  ├─ app.vue / error.vue
│  ├─ assets/                # 全局样式（main.css）与图标资源
│  ├─ layouts/               # default / auth 布局
│  ├─ middleware/
│  ├─ plugins/
│  └─ pages/                 # Nuxt 文件路由页面
├─ components/               # 按业务域拆分的组件（account/auth/blog/cart/checkout/collection/contact/help/layout/marketing/order/payment/privacy/product/search/sections/security/ui/vip）
├─ composables/              # 可复用业务逻辑
├─ config/                   # 字体、市场、运行时开关、社媒等配置
├─ data/                     # 静态兜底与地区数据
├─ deploy/                   # 生产部署脚本与配置
├─ docs/                     # 架构、接口、运维与专项文档
├─ i18n/                     # en / ja / ko 分域词典
├─ public/                   # 静态资源与自托管字体
├─ scripts/                  # 字体切片、i18n 校验、部署测试脚本
├─ server/
│  ├─ api/                   # Shopify 代理、结账、账户、Webhook、Sitemap 等服务端接口
│  ├─ middleware/
│  ├─ plugins/
│  └─ utils/                 # 服务端缓存、Shopify 客户端、安全与会话工具
├─ services/
│  ├─ adapters/              # 后端 DTO 到前端稳定模型的字段映射
│  ├─ analytics/             # GA4 / GTM / Shopify 原生分析与隐私同意
│  ├─ api/                   # 前端同源 API 调用封装
│  ├─ judge-me/              # Judge.me 评价服务
│  ├─ mock/ & mocks/         # 本地预览 mock 与 fixtures
│  ├─ providers/             # 可替换数据源接口
│  ├─ security/              # Turnstile 客户端封装
│  └─ shopify/               # Shopify Storefront / Admin / Customer Account 服务
├─ shopify/                  # Shopify App 与 Webhook 配置
├─ stores/                   # Pinia 全局状态（cart / ui / visitor / wishlist）
├─ test/
│  ├─ msw/                   # MSW 全局严格 HTTP 拦截
│  └─ unit/                  # 单元测试与 HTTP 契约测试
├─ types/                    # 前端稳定类型定义
└─ utils/                    # 纯工具函数
```

## 架构与开发规范

### 数据流与分层

```text
app/pages → composables → services/api → services/adapters → types → components
```

- **页面层（`app/pages`）**：负责布局组合、路由参数读取、SEO 配置与调用 composable，不直接依赖后端原始字段。
- **组件层（`components/`）**：按业务域拆分，仅接收 `types/` 定义的稳定类型，不直接发起后端请求。
- **状态层（`stores/`）**：仅保存跨页面全局状态（`cart.ts`、`ui.ts`、`visitor.ts`、`wishlist.ts`）；页面局部状态放在页面或 composable 内。
- **服务与适配层（`services/`）**：`services/api` 封装同源 Nuxt 接口（使用 `$fetch` / `useRequestFetch`）；`services/adapters` 收敛全部字段映射与默认值兜底。
- **服务端层（`server/`）**：承担 Shopify 私有 token 代理、客户会话管理、结账准备、Webhook 实时同步、Nitro 标签缓存与安全防护。

### 命名与代码约定

- Vue 组件：`PascalCase`（如 `ProductCard.vue`）；composable：`useXxx.ts`；adapter：`xxx.adapter.ts`；store / API / type 按业务域命名。
- 样式优先使用 `@nuxt/ui` 和项目组件，全局样式放在 `app/assets/css/main.css`；图片优先使用 `<NuxtImg>`。
- 核心页面配置 `title`、`description`、`canonical`、Open Graph 与结构化数据（Product / Breadcrumb / FAQPage / Article schema）。动态 Sitemap 通过 `/api/__sitemap__/urls` 接入 Shopify 商品与合集，并通过 `/api/__sitemap__/blog` 接入 `journal` 已发布的英文文章。详见 [Shopify 商品 Sitemap](docs/shopify-product-sitemap.md)。
- Blog 文章翻译发布与 Nuxt 草稿预览属于后续规划，见 [Blog V1 方案](docs/blog-v1-plan.md)。

## 路由约定

- 首页与榜单：`/`、`/best-sellers`、`/new-arrivals`
- 商品与分类：`/product/{slug}`、`/collections/{slug}`、`/collections/all`（`/collections` 精确路径 301 重定向到 `/`）
- 搜索：`/search`、`/search/{keyword}`
- 购物车与结账：`/cart`、`/checkout/complete`
- 账户与订单：`/login`、`/register`、`/forgot-password`、`/account`、`/account/orders`、`/account/orders/{orderNumber}`、`/account/favorites`、`/account/history`、`/account/reviews`、`/account/address-book`、`/account/settings`、`/orders/{orderNumber}`、`/orders/track`
- 帮助、内容与政策：`/help`、`/faq`、`/size-guide`、`/about`、`/contact`（见 [联系页说明](docs/contact-page.md) 与 [联系邮件配置](docs/contact-email.md)）、`/blog`、`/blog/{slug}`、`/policies/{shipping|returns|privacy|terms}`
- 国际化前缀：日文加 `/ja`，韩文加 `/ko`，slug 保持不变。

## 测试与质量门禁

### 测试框架与约定

- **运行器**：Vitest（`vitest.config.ts`，基于 `@nuxt/test-utils` 的 `defineVitestConfig`），默认 `node` 环境。
- **HTTP 拦截**：`msw/node` 在 `test/msw/setup.ts` 全局启动并启用 `onUnhandledRequest: 'error'`，未注册的外部请求会直接失败。
- **测试目录**：`test/unit/` 按源码路径镜像组织。
- **HTTP 契约测试**：在对应测试中通过 `server.use(...)` 注册精确 Method + URL handler，测试结束后自动重置，禁止 catch-all passthrough。
- **组件 / composable 测试**：需要 Nuxt 运行环境时在测试文件顶部添加 `// @vitest-environment nuxt`，使用 `mountSuspended` / `renderSuspended`；纯组件可直接使用 `@vue/test-utils` 的 `mount`。

### 合并前检查

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build:dev
```

涉及部署脚本或容器配置改动时额外执行 `pnpm test:deploy`。

## 店面安全

目标保护链为：Cloudflare 边缘防护 → Cloudflare-only 源站入口与 Authenticated Origin Pulls → OpenResty 精确反代并归一化可信真实 IP → Nuxt Origin / 请求体上限 / 应用限流 → 选定表单的 Turnstile → Shopify 或邮件服务。`X-Forwarded-For` 不作为可信客户端身份，仅在源站锁定后启用 `cf-connecting-ip`。

- **Managed Turnstile**：保护联系表单（`contact`）与游客查单（`guest_order_lookup`）。
- **Invisible Turnstile**：保护 Newsletter（`newsletter`）与登录/注册发起（`login`）。
- 购物车、运费、结账准备、已登录账户、OAuth 回调和 Webhooks 不加 Turnstile；`POST /api/shopify/checkout` 由精确 Origin、字节上限、限流与会话绑定保护。

完整变量表、响应头与轮换流程见 [安全架构](docs/storefront-security-hardening.md) 与 [Cloudflare 安全运行手册](docs/cloudflare-turnstile-waf-runbook.md)。

## 部署说明

线上采用 **DigitalOcean NYC3 / Ubuntu 24.04 / 1Panel 2.3.0 + Cloudflare + GitHub Actions**：推送后按质量检查、镜像构建、隔离 smoke、服务器部署串行执行，容器始终按不可变镜像摘要更新。

- 工作流与重跑说明：[GitHub Actions 质量检查与部署](docs/github-actions.md)
- 服务器与容器部署：[1Panel 2.3.0 容器部署中文指南](docs/digitalocean-deployment.md)
- CDN 与性能运维：[Cloudflare CDN 与 Core Web Vitals 运维手册](docs/cloudflare-cdn-cwv.md)
- 运行时版本：CI 与镜像统一使用 `.node-version` 指定的 Node 版本，pnpm 版本由 `package.json#packageManager` 固定；VPS 宿主机仅需 Python 3 和 Docker Compose。

SSR 部署注意事项：

- 优先部署在支持 Nuxt SSR 的环境中，自有服务器运行 `.output/server/index.mjs`。
- Windows 本地重新执行 `pnpm build` 前需先停止正在运行的 `.output/server/index.mjs`，避免原生模块文件锁导致 `EPERM ... unlink`。
- 构建后建议至少请求一次首页和 PDP 确认 SSR 返回 HTTP 200（Unhead 依赖追踪排查见 [docs/production-output-unhead.md](docs/production-output-unhead.md)）。
