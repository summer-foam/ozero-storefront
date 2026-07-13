# OZERO 独立站前端

OZERO 海外 DTC 独立站前端项目，基于 Nuxt 4 构建。

第一期目标是 **适配现有后端 API**，完成官网/商城前台核心购物体验：Home、PLP、PDP、Search、Cart、Checkout 衔接、支付结果页、Blog 展示、政策页面和用户账户体系。

第二期计划单独开发独立 Blog/内容后端。第一期前端已经通过 `provider / api / adapter / types` 分层预留替换空间，后续切换 Blog 数据源时尽量不影响页面和组件。

## 目录

- [技术栈](#技术栈)
- [快速启动](#快速启动)
- [环境变量](#环境变量)
- [付款流程](#付款流程)
- [常用命令](#常用命令)
- [项目结构](#项目结构)
- [架构约定](#架构约定)
- [路由规范](#路由规范)
- [API 分层规范](#api-分层规范)
- [开发规范](#开发规范)
- [测试策略](#测试策略)
- [质量门禁](#质量门禁)
- [部署说明](#部署说明)
- [一期范围](#一期范围)
- [常见问题](#常见问题)

## 技术栈

| 分类 | 技术 | 说明 |
|---|---|---|
| 前端框架 | `Nuxt 4.4.x` | SSR、SEO、文件路由、服务端能力 |
| UI 组件 | `@nuxt/ui` | 基础 UI 组件、图标、主题能力 |
| 图片优化 | `@nuxt/image` | 商品图、Banner、响应式图片优化 |
| SEO | `@nuxtjs/seo` | sitemap、robots、canonical、schema 等 |
| 状态管理 | `@pinia/nuxt` | 购物车、UI 状态、访客状态、账户登录态 |
| 工具函数 | `@vueuse/nuxt` | 常用组合函数 |
| 国际化预留 | `@nuxtjs/i18n` | 一期默认英文，预留多国家/多语言 |
| 第三方脚本 | `@nuxt/scripts` | GTM、GA4、Meta Pixel、支付脚本等 |
| 无障碍 | `@nuxt/a11y` | 开发期 a11y 审计与提示 |
| OG image | `nuxt-og-image` | 动态社交分享图能力（一期默认关闭） |
| 测试 | `Vitest` + `@nuxt/test-utils` | 适配器/工具层单元测试 |
| 开发语言 | `TypeScript` | 类型约束和可维护性 |
| 包管理器 | `pnpm` | 统一依赖安装方式 |
| HTTP 请求 | Nuxt `$fetch` | 不使用 axios |

本项目 **不安装 `axios`**。Nuxt 原生 `$fetch`、`useFetch`、`useAsyncData` 更适合 SSR、server route、runtime config 和 Nuxt 数据缓存模型。

## 快速启动

### 1. 准备环境

建议使用：

```bash
node -v
pnpm -v
```

推荐版本：

```text
Node.js >= 20
pnpm >= 9
```

### 2. 安装依赖

```bash
pnpm install
```

### 3. 配置环境变量

复制开发环境模板：

```bash
cp .env.development.example .env.development
```

Windows PowerShell：

```powershell
Copy-Item .env.development.example .env.development
```

然后根据实际环境填写 API 地址。

### 4. 启动开发环境

```bash
pnpm dev
```

默认访问地址：

```text
http://localhost:3000
```

如果 3000 端口被占用：

```bash
pnpm dev -- --port 3001
```

### 5. 构建验证

```bash
pnpm build:dev
```

生产构建默认读取 `.env.production`。首次部署前复制生产环境模板：

```bash
cp .env.production.example .env.production
```

Windows PowerShell：

```powershell
Copy-Item .env.production.example .env.production
```

### 6. 本地预览生产构建

```bash
pnpm preview
```

## 环境变量

项目按环境拆分配置：

```text
.env.development          本机开发实际配置，不提交
.env.production           生产构建实际配置，不提交
.env.development.example  开发环境模板，可提交
.env.production.example   生产环境模板，可提交
.env.example              通用变量说明模板
```

开发环境参考 `.env.development.example`：

```bash
NUXT_PUBLIC_API_BASE=http://localhost:8080/api
NUXT_API_BASE=http://localhost:8080/api
NUXT_PUBLIC_SITE_URL=http://localhost:3000
NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true
NUXT_PUBLIC_USE_MOCK=true
NUXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
NUXT_PUBLIC_PAYPAL_CLIENT_ID=
NUXT_PUBLIC_GA4_MEASUREMENT_ID=
NUXT_PUBLIC_GTM_CONTAINER_ID=
NUXT_PUBLIC_META_PIXEL_ID=
```

生产环境参考 `.env.production.example`：

```bash
NUXT_PUBLIC_API_BASE=
NUXT_API_BASE=
NUXT_PUBLIC_SITE_URL=https://www.ozero.com
NUXT_DISABLE_REMOTE_FONT_PROVIDERS=false
NUXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=
NUXT_PUBLIC_PAYPAL_CLIENT_ID=
NUXT_PUBLIC_GA4_MEASUREMENT_ID=
NUXT_PUBLIC_GTM_CONTAINER_ID=
NUXT_PUBLIC_META_PIXEL_ID=
```

| 变量 | 可见范围 | 说明 |
|---|---|---|
| `NUXT_PUBLIC_API_BASE` | 浏览器 + 服务端 | 公开 API Base URL |
| `NUXT_API_BASE` | 仅服务端 | 服务端私有 API Base URL |
| `NUXT_PUBLIC_SITE_URL` | 浏览器 + 服务端 | 站点域名，用于 SEO、canonical、schema |
| `NUXT_DISABLE_REMOTE_FONT_PROVIDERS` | 构建时 | 是否禁用 Google Fonts / Google Icons metadata provider |
| `NUXT_PUBLIC_USE_MOCK` | 浏览器 + 服务端 | 是否在 API 层返回本地 mock fixtures（默认 `true`，设为 `false` 接真实后端） |
| `NUXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | 浏览器 + 服务端 | Stripe 前端 SDK publishable key；为空时结算页保留 mock session |
| `NUXT_PUBLIC_PAYPAL_CLIENT_ID` | 浏览器 + 服务端 | PayPal 前端 SDK client ID；为空时结算页保留 mock session |
| `NUXT_PUBLIC_GA4_MEASUREMENT_ID` | 浏览器 + 服务端 | GA4 Measurement ID；仅在 analytics consent 后加载，默认留空 |
| `NUXT_PUBLIC_GTM_CONTAINER_ID` | 浏览器 + 服务端 | GTM Container ID；仅在 analytics consent 后加载，默认留空 |
| `NUXT_PUBLIC_META_PIXEL_ID` | 浏览器 + 服务端 | Meta Pixel ID；仅在 marketing consent 且未 Do Not Sell/Share 后加载，默认留空 |

命令和环境文件对应关系：

| 命令 | 环境文件 | 用途 |
|---|---|---|
| `pnpm dev` | `.env.development` | 本地开发 |
| `pnpm dev:prod` | `.env.production` | 用生产变量在本地排查 |
| `pnpm build:dev` | `.env.development` | 用开发变量做构建验证 |
| `pnpm build` | `.env.production` | 生产构建 |
| `pnpm preview` | `.env.production` | 本地预览生产构建 |

安全约定：

- 任何密钥、支付私密配置、后台 token 都不能放进 `NUXT_PUBLIC_*`。
- 浏览器可见变量只放公开信息。
- 支付、私密代理、接口聚合优先放在 `server/api` 里处理。
- `.env.development` 和 `.env.production` 属于本机/部署环境配置，不提交到代码仓库。
- 需要交给团队同步的变量，只更新 `.env.*.example` 模板。

Mock 数据层说明：

- 后端接口尚未完全就绪时，`services/api` 层会根据 `NUXT_PUBLIC_USE_MOCK` 返回 `services/mocks/` 下的本地 fixtures（如 `home.fixture.json`、`best-sellers.fixture.json`）。
- 账户体系需要测试真实 API wrapper 流程时，可设置 `NUXT_PUBLIC_API_BASE=/api/mock`，走 Nuxt 本地 mock route；测试账号为 `shopper@example.com` / `password-1`，见 [`docs/local-account-mock.md`](docs/local-account-mock.md)。
- 默认 `NUXT_PUBLIC_USE_MOCK=true`，前端可独立开发；接通真实后端时设为 `false`。
- 该开关只影响数据来源，不改变页面 → composable → api → adapter → 类型的分层流向。

## 付款流程

Stripe 账号配置、Checkout 托管支付页方案、webhook 验签、支付结果确认、测试计划和上线 checklist 见 [`docs/payment-flow.md`](docs/payment-flow.md)。

当前推荐策略是先在 test mode 跑通 Stripe Checkout 完整闭环，再切换 live mode：

```text
Checkout
  ↓
Create order
  ↓
Create Stripe payment session
  ↓
Redirect to Stripe
  ↓
Stripe webhook confirms payment
  ↓
Payment result page queries server status
```

安全约定：支付金额必须由服务端订单重新确认；Stripe secret key 和 webhook secret 不得放入 `NUXT_PUBLIC_*`；支付结果页不能只依赖 URL query 判断付款成功。

字体配置说明：

- 字体配置位于 `config/nuxt-fonts.ts`。
- 开发环境默认禁用 Google Fonts / Google Icons provider，避免本地启动时访问 Google metadata 超时。
- `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true`：强制禁用远程 Google 字体/图标 provider。
- `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=false`：强制启用默认远程 provider。

### 全局字体 MiSans（自托管）

全站默认 sans 字体为 **MiSans**，采用自托管方式，不依赖远程字体 provider。

字体来源：

- MiSans 为小米开放字体，可免费商用，从小米官网获取：<https://hyperos.mi.com/font>。
- 本项目为英文优先的海外站，只需 **Latin 子集**，无需引入完整 CJK 字库（完整字库每字重达数 MB，会严重拖慢首屏）。

涉及文件：

- `public/fonts/MiSans-Latin.woff2`：裁剪后的 Latin 子集字体文件（构建产物，需提交）。
- `scripts/subset-misans.py`：把原始 TTF 裁剪成 Latin 子集 woff2 的脚本。
- `scripts/font-fallback-metrics.py`：计算回退字体度量(`size-adjust` 等)的脚本，用于降低字体切换时的 CLS。
- `app/assets/css/main.css`：MiSans `@font-face` + 度量对齐的 `MiSans Fallback` 回退 `@font-face` + `@theme { --font-sans }`。
- `nuxt.config.ts`：`app.head` 中对 `MiSans-Latin.woff2` 的 `preload`。

裁剪命令（下载 `MiSans VF.ttf` 后执行）：

```bash
pip install fonttools brotli

# 可变字体 -> public/fonts/MiSans-Latin.woff2
python scripts/subset-misans.py "MiSans VF.ttf"

# 需要欧洲语言重音字符（ā é ñ ž 等）时加 --ext
python scripts/subset-misans.py "MiSans VF.ttf" --ext

# 重新生成回退字体度量（更换字体后执行，把输出粘回 main.css 的 MiSans Fallback）
python scripts/font-fallback-metrics.py public/fonts/MiSans-Latin.woff2
```

更换字体或文件名后，记得同步修改 `app/assets/css/main.css` 中 `@font-face` 的 `src` 路径、`--font-sans` 值，并用 `font-fallback-metrics.py` 重算 `MiSans Fallback` 的度量。

## 常用命令

| 命令 | 用途 |
|---|---|
| `pnpm install` | 安装依赖 |
| `pnpm dev` | 使用 `.env.development` 启动开发服务器 |
| `pnpm dev:prod` | 使用 `.env.production` 启动开发服务器 |
| `pnpm dev:host` | 使用 `.env.development` 启动并监听局域网（移动端真机调试） |
| `pnpm build:dev` | 使用 `.env.development` 构建验证 |
| `pnpm build` | 使用 `.env.production` 生产构建 |
| `pnpm preview` | 使用 `.env.production` 本地预览生产构建 |
| `pnpm generate` | 使用 `.env.production` 静态生成，只有确认适合静态部署时使用 |
| `pnpm lint` / `pnpm lint:fix` | ESLint 检查 / 自动修复 |
| `pnpm typecheck` | `vue-tsc` 类型检查 |
| `pnpm test` | 运行单元测试（Vitest，单次） |
| `pnpm test:watch` | 单元测试 watch 模式 |

构建验证（任何合并前都应通过）：

```bash
pnpm build:dev
```

## 项目结构

```text
ozero-storefront/
├─ app/
│  ├─ app.vue
│  ├─ error.vue
│  ├─ assets/
│  │  ├─ css/
│  │  └─ icons/
│  ├─ layouts/
│  │  ├─ default.vue
│  │  ├─ checkout.vue
│  │  └─ auth.vue
│  ├─ middleware/
│  ├─ plugins/
│  └─ pages/
│     ├─ index.vue
│     ├─ about.vue            # 品牌故事 / 使命页
│     ├─ contact.vue          # 联系表单 / 客服支持页
│     ├─ faq.vue              # FAQ 分类手风琴 / 帮助中心页
│     ├─ help.vue
│     ├─ login.vue             # 登录页
│     ├─ register.vue          # 注册页
│     ├─ forgot-password.vue   # 找回 / 重置密码页
│     ├─ account/              # 账户中心、订单、收藏、地址簿、设置
│     ├─ collections/[slug].vue
│     ├─ product/[slug].vue
│     ├─ search/
│     │  ├─ index.vue          # Search 占位落地页
│     │  └─ [keyword].vue      # Search 关键词结果占位页
│     ├─ cart.vue
│     ├─ checkout.vue
│     ├─ payment/
│     ├─ blog/
│     └─ policies/            # Shipping / Returns / Privacy / Cookies / Accessibility / Terms
├─ components/
│  ├─ blog/
│  ├─ cart/
│  ├─ account/
│  ├─ auth/
│  ├─ checkout/
│  ├─ compliance/          # Cookie 同意横幅、隐私偏好中心
│  ├─ layout/
│  ├─ product/
│  ├─ search/
│  ├─ sections/
│  └─ ui/
├─ composables/
├─ config/                # nuxt-fonts 等配置
├─ data/                  # 静态内容数据（FAQ / policy 占位文案）
├─ docs/                  # API 文档、schema、设计/计划文档
├─ i18n/
├─ public/
├─ scripts/               # 字体裁剪等构建脚本
├─ server/
│  ├─ api/
│  └─ middleware/
├─ services/
│  ├─ adapters/
│  ├─ api/
│  ├─ mocks/              # 本地 mock fixtures（NUXT_PUBLIC_USE_MOCK）
│  └─ providers/
├─ stores/
├─ test/
│  └─ unit/               # adapters/ + utils/ + stores/ + composables/ 单元测试
├─ types/
└─ utils/
```

## 架构约定

### 页面层

`app/pages` 只负责：

- 页面结构组合
- 路由参数读取
- SEO 信息配置
- 调用 composable 获取数据
- 页面级状态处理

页面层不要直接写复杂接口字段映射，不要直接依赖后端原始数据结构。

### 组件层

`components` 按业务域拆分：

- `layout`：Header、Footer、导航、站点框架（账户入口已接通真实登录/账户中心，见 [`docs/account-system.md`](docs/account-system.md)）
- `auth`：登录、注册、找回/重置密码表单与账户入口壳层；注册页仅收集邮箱与密码；认证页使用独立 `auth` layout，不显示全站 Header/Footer；邮箱输入支持 Tab 域名补全，见 [`docs/account-system.md`](docs/account-system.md)
- `account`：账户 Dashboard、订单列表/详情、Saved Items、地址簿、账户设置，统一通过 `useAccount` 读取稳定类型；订单详情支持 `/account/orders/{orderNumber}` 与独立 `/orders/{orderNumber}` 双入口，游客订单查询页 `/orders/track` 支持订单号 + 邮箱页内查询（mock-first，live guest 接口待验证），见 [`docs/guest-order-lookup.md`](docs/guest-order-lookup.md)；Dashboard 用户卡片提供 Logout 入口；Address Book 使用新增/编辑地址弹窗与删除确认弹窗（真实删除端点待后端确认）；Settings 使用只读 Account Details + modal 编辑（邮箱改动等待后端验证码接口），见 [`docs/account-system.md`](docs/account-system.md)
- `product`：商品卡片、图册、价格、规格选择（PDP 图册：多图轮播 + 缩略图 + 圆点 + 全屏缩放灯箱，见 [`docs/product-gallery-carousel.md`](docs/product-gallery-carousel.md)；PDP 移动端标题/价格上移 + 底部常驻 Add to Bag，见 [`docs/pdp-mobile-purchase.md`](docs/pdp-mobile-purchase.md)；PDP 缺货态：颜色/尺码划线置灰 + Sold out online 提示 + Notify Me（lululemon 式：缺货颜色/尺码均仍可点击，选中后由提示 + Notify Me 承接），见 [`docs/pdp-sold-out-state.md`](docs/pdp-sold-out-state.md)；颜色选择器选择框：与色块留 5px 间隙的偏移环（hover 淡灰预选 / 选中黑环）+ 缺货半透明遮罩 + 黑色划线贯穿两头（缺货可点击，选中态黑环与划线叠加），见 [`docs/color-selector-frame.md`](docs/color-selector-frame.md)；PDP Details 功能区：购买面板 Details 列表点击联动下方 Details 折叠区展开+滚动，见 [`docs/pdp-details-feature.md`](docs/pdp-details-feature.md)；PDP SEO 强化：Product 富结果（aggregateRating/brand/sku）+ og:type=product + sitemap 动态源 + 未知 slug 真 404 + `Home / 分类 / 商品` 面包屑，见 [`docs/pdp-seo.md`](docs/pdp-seo.md)；PDP 价格/划线价/折扣标签：原价高于现价时按 SKU 联动展示删除线原价 + 折扣百分比，见 [`docs/pdp-pricing-discount.md`](docs/pdp-pricing-discount.md)；PDP Review Highlights：读取产品评论、规则化摘要、Fit 信号、23px #FFA300 评分星星、Nuxt UI USelect 筛选/排序和 Load more，见 [`docs/pdp-review-highlights.md`](docs/pdp-review-highlights.md)；PDP 变体/价格/库存的后续代办清单（接真实后端、折扣口径、活动促销等）见 [`docs/pdp-todo.md`](docs/pdp-todo.md)）
- `cart`：侧滑 `CartDrawer` 保持 mini cart / 快速查看形态，独立 `/cart` 为 lululemon 式 My Bag 详情页，点击 Summary 的 `CHECKOUT` 后进入 `/checkout`；商品行、订单汇总、对账提示与静态 Saved Items 提示见 [`docs/cart-page-plan.md`](docs/cart-page-plan.md)（购物车行项目结构化规格、旧数据 Color/Size 补标签、材质过滤、小计价格与紧凑 Qty 间距见 [`docs/cart-line-item-redesign.md`](docs/cart-line-item-redesign.md)；CartLineItem 数量选择器使用 Nuxt UI `USelect`，见 [`docs/cart-quantity-uselect.md`](docs/cart-quantity-uselect.md)；首次进入整页骨架 + 后续局部骨架策略见 [`docs/cart-skeleton-loading.md`](docs/cart-skeleton-loading.md)）
- `checkout`：四步结算页、订单摘要、Stripe/PayPal 标准与快捷支付预埋（实现说明见 [`docs/checkout-payment-flow.md`](docs/checkout-payment-flow.md)，Stripe 完整支付闭环规划见 [`docs/payment-flow.md`](docs/payment-flow.md)）；联系邮箱使用 Nuxt UI `UFormField` / `UInput`，保留 Tab 域名补全并提供显式可访问控件关联，见 [`docs/checkout-contact-email-field.md`](docs/checkout-contact-email-field.md)；收货地址与配送方式标签使用显式 `for`/`id` 关联，见 [`docs/checkout-shipping-form-accessibility.md`](docs/checkout-shipping-form-accessibility.md)；登录用户会预填邮箱/默认地址，游客流程保持可用；支付结果页 `/payment/success` / `/payment/failed` 已补齐状态轮询、订单明细、安全失败原因和后续 CTA，见 [`docs/payment-result-pages.md`](docs/payment-result-pages.md)
- `search`：搜索弹窗、`/search` 落地页与 `/search/{keyword}` 结果占位页（Phase 1 不请求真实后端，见 [`docs/search-placeholder.md`](docs/search-placeholder.md)）
- `marketing`：Newsletter 订阅折扣弹窗（1.0 使用后台预设“订阅用途”优惠券和固定兑换码；不自动生成唯一优惠码；弹窗可作为第一方促销 UI 展示，但 analytics 事件与非必要持久化存储受 cookie consent 控制；见 [`docs/newsletter-discount-popup.md`](docs/newsletter-discount-popup.md) 和 [`docs/privacy-consent-compliance.md`](docs/privacy-consent-compliance.md)）
- `compliance`：Cookie 同意横幅、隐私偏好中心、Do Not Sell/Share 控制；同意状态集中在 `useCookieConsent`，追踪脚本只在对应 consent 后加载，见 [`docs/privacy-consent-compliance.md`](docs/privacy-consent-compliance.md)）
- `blog`：文章卡片、文章内容
- `collection`：商品列表页 PLP（`/collections/[slug]` 价格/规格/颜色/可用性筛选、排序、分页商品网格；精确访问 `/collections` 会 301 回首页，分类导航直接进入具体分类页；URL 驱动状态，桌面排序选择器显示 `Sort by` 标签，mock 优先，见 [`docs/collection-plp.md`](docs/collection-plp.md)；筛选项展开/收起动画见 [`docs/collection-filter-animation.md`](docs/collection-filter-animation.md)）
- `sections`：首页/专题页模块（首页 Hero 全屏轮播：手写横向滑动 + 克隆帧无缝循环 + 自动播放，已修复连续点「下一张」越界卡空白的缺陷，见 [`docs/hero-carousel.md`](docs/hero-carousel.md)）
- `ui`：项目级基础组件（错误页 404/500、加载骨架屏、空状态、Toast 提示等通用反馈组件，见 [`docs/ui-feedback-patterns.md`](docs/ui-feedback-patterns.md)；`PolicyPage` 统一渲染政策页标题、更新日期、目录锚点和正文，见 [`docs/faq-policy-pages.md`](docs/faq-policy-pages.md)）

组件优先接收稳定类型，不直接依赖后端字段。

### 状态层

`stores` 只放全局状态：

- 购物车抽屉开关、购物车商品、数量、`localStorage` 持久化
- 搜索弹窗开关
- 访客 ID
- 登录 token、当前用户和最近登录账户（`stores/auth.ts`，cookie 持久化）
- 未来国家/币种选择

页面局部状态优先放在页面或 composable 中。

### 服务端层

`server/api` 仅在必要时使用：

- 支付衔接
- 隐藏私密配置
- CORS 代理
- 接口聚合
- 服务端-only 的安全逻辑

第一期不单独开发完整业务后端。

## 路由规范

Nuxt 使用文件路由。方括号代表动态参数。

```text
app/pages/product/[slug].vue       -> /product/ozero-thermal-gloves
app/pages/collections/[slug].vue   -> /collections/winter-gloves
app/pages/blog/[slug].vue          -> /blog/how-to-choose-gloves
app/pages/search/index.vue         -> /search
app/pages/search/[keyword].vue     -> /search/waterproof
app/pages/login.vue                -> /login
app/pages/register.vue             -> /register
app/pages/forgot-password.vue      -> /forgot-password
app/pages/account/index.vue        -> /account
app/pages/account/orders.vue       -> /account/orders
app/pages/account/orders/[orderNumber].vue -> /account/orders/OE26032414
app/pages/orders/[orderNumber].vue         -> /orders/OE26032414
app/pages/orders/track.vue                 -> /orders/track
app/pages/account/favorites.vue    -> /account/favorites
app/pages/account/address-book.vue -> /account/address-book
app/pages/account/settings.vue     -> /account/settings
app/pages/about.vue                -> /about
app/pages/contact.vue              -> /contact
app/pages/faq.vue                  -> /faq
app/pages/policies/shipping.vue    -> /policies/shipping
app/pages/policies/returns.vue     -> /policies/returns
app/pages/policies/privacy.vue     -> /policies/privacy
app/pages/policies/cookies.vue     -> /policies/cookies
app/pages/policies/accessibility.vue -> /policies/accessibility
app/pages/policies/terms.vue       -> /policies/terms
```

页面中读取参数：

```ts
const route = useRoute()
const slug = route.params.slug
```

URL 约定：

- 商品详情：`/product/{product-slug}`
- 分类页：`/collections/{collection-slug}`
- 分类索引：`/collections` 精确路径重定向到首页 `/`，不作为商品分类总览入口
- 搜索页：`/search`、`/search/{keyword}`
- 账户页：`/login`、`/register`、`/forgot-password`、`/account`、`/account/orders`、`/account/orders/{orderNumber}`、`/orders/{orderNumber}`、`/orders/track`、`/account/favorites`、`/account/address-book`、`/account/settings`
  - 用户中心订单列表行点击进入新的独立订单详情 `/orders/{orderNumber}`；`/account/orders/{orderNumber}` 保留为账户壳详情页路由。
  - 游客可通过 `/orders/track` 输入订单号 + 邮箱页内查询订单详情，见 [`docs/guest-order-lookup.md`](docs/guest-order-lookup.md)。
- Blog 详情：`/blog/{article-slug}`
- 政策页：`/policies/{policy-type}`，当前包括 shipping、returns、privacy、cookies、accessibility、terms
- 合规控制：首次访问显示 Cookie consent banner；Footer 可重新打开 Cookie Preferences / Do Not Sell or Share；追踪脚本按 consent 加载，见 [`docs/privacy-consent-compliance.md`](docs/privacy-consent-compliance.md)
- FAQ：`/faq`（FAQPage schema + 分类锚点，内容来自 `data/support.ts`）
- 品牌页：`/about`
- 联系页：`/contact`（表单提交走 `server/api/contact.post.ts`；所有表单标签使用显式 `for`/`id` 关联；请求异常从 `unknown` 收窄为联系表单错误结构）

### Newsletter 订阅折扣弹窗

Newsletter 订阅折扣弹窗全局挂载在 `app/app.vue` 的 `UApp` 内，1.0 固定展示 `WELCOME15` / `15% off`，配置集中在 `config/newsletter-offer.ts`，并明确 `autoExchange: false`：订阅成功后只展示固定兑换码，不自动调用优惠券兑换接口。

行为说明见 [`docs/newsletter-discount-popup.md`](docs/newsletter-discount-popup.md)。重点验证命令：

```bash
pnpm test test/unit/composables/useNewsletterPopup.test.ts
pnpm test test/unit/api/newsletter.test.ts
pnpm test test/unit/components/marketing/NewsletterPopup.test.ts
pnpm test
pnpm build:dev
```

SEO 页面应优先使用语义化 slug，不建议直接暴露数据库 ID。

## API 分层规范

推荐数据流：

```text
页面
  ↓
composable
  ↓
services/api
  ↓
services/adapters
  ↓
前端稳定类型
  ↓
组件
```

示例：

```text
app/pages/product/[slug].vue
  ↓
useProduct()
  ↓
services/api/product.ts
  ↓
mapProductDetail()
  ↓
types/product.ts
```

### `services/api`

职责：

- 封装接口路径
- 维护请求方法
- 处理 query/body
- 调用统一 `createApiClient`
- 登录后自动通过 `createApiClient` 注入 `Authorization: Bearer <token>`
- 识别后端 `HTTP 200 + {"message":"Login status invalid"}`，清理本地 token 并按 401 处理

示例：

```ts
export async function getProductDetail(params: Record<string, string | number>) {
  return createApiClient()('/Product/GetProductDetailDataSource', {
    method: 'GET',
    query: params
  })
}
```

### `services/adapters`

职责：

- 后端字段转前端字段
- 默认值兜底
- 图片、价格、库存等格式统一
- 隔离接口命名差异

示例：

```ts
export function mapProductCard(raw: any): ProductCard {
  return {
    id: String(raw?.id ?? ''),
    slug: String(raw?.keyName ?? raw?.slug ?? raw?.id ?? ''),
    title: String(raw?.productName ?? raw?.title ?? ''),
    image: String(raw?.coverImage ?? raw?.image ?? ''),
    price: Number(raw?.sellingPrice ?? raw?.price ?? 0),
    currency: String(raw?.currencyName ?? 'USD')
  }
}
```

### `types`

前端稳定类型放在 `types` 中。组件和页面应优先依赖这里的类型，而不是后端 DTO。

## 开发规范

### 命名规范

- Vue 组件：`PascalCase`，例如 `ProductCard.vue`
- composable：`useXxx.ts`，例如 `useCart.ts`
- Pinia store：按业务命名，例如 `cart.ts`
- API 文件：按后端业务域命名，例如 `product.ts`
- adapter 文件：`xxx.adapter.ts`
- 类型文件：按业务域命名，例如 `product.ts`

### 代码组织

- 页面不要直接写复杂业务逻辑。
- 组件不要直接请求后端 API。
- 后端字段映射必须收敛到 adapter。
- 公共工具函数放 `utils`。
- 可复用业务逻辑放 `composables`。
- 全局状态才进入 `stores`。

### 样式约定

- 优先使用 `@nuxt/ui` 和项目内组件。
- 页面模块样式优先放在对应组件内。
- 全局样式放 `app/assets/css/main.css`。
- 商品图、Banner、内容图片优先使用 Nuxt Image 能力。

### SEO 约定

核心页面需要配置：

- `title`
- `description`
- `canonical`（`@nuxtjs/seo` 按 `site.url` + 路由全局自动注入）
- Open Graph（站点级默认在 `app.vue`，页面可覆盖；PDP 覆盖为 `og:type=product` + 商品图 + 价格 OG 标签）
- Breadcrumb schema
- Product schema（PDP 含 `aggregateRating` / `brand` / `sku`，驱动搜索星级富结果，见 [`docs/pdp-seo.md`](docs/pdp-seo.md)）
- FAQ schema
- Article schema

具体 SEO 数据优先从后端字段或 adapter 后的稳定模型中读取。

动态页面（如 PDP）通过 `sitemap.sources` 接入 sitemap 动态源（`server/api/__sitemap__/urls.ts`）写入 `sitemap.xml`；当前枚举 mock 商品 slug，Phase 2 切真实商品列表 API。未知商品 slug 返回真正的 404（经全局 `error.vue`），避免 soft-404。

## 测试策略

详见 [`docs/testing-roadmap.md`](docs/testing-roadmap.md)。

### 当前已接入

- **运行器：** Vitest，配置在 `vitest.config.ts`（通过 `@nuxt/test-utils` 的 `defineVitestConfig`）。
- **默认环境：** `node`（纯函数、无 DOM，最快）。
- **测试位置：** `test/unit/`，按源码路径镜像（当前 `adapters/` 与 `utils/`）。
- **命令：** `pnpm test`（单次）、`pnpm test:watch`（watch）。
- **提交门禁：** Claude Code `PreToolUse` 钩子（`.claude/hooks/pre-commit-test.mjs`，在 gitignore 的 `.claude/settings.local.json` 中接线）会在 Claude 执行 `git commit` 前运行 `pnpm test`，失败则阻止提交。

已覆盖纯转换层、购物车核心业务与高价值 composable：

- **adapters：** product、cart、category、checkout、blog、home、search、auth、member、order —— 字段映射、兜底链、默认值、类型转换、数组降级。
- **utils：** price、route、image、guards、schema（Product / Breadcrumb / FAQPage）、seo、search route、cart totals/free-shipping/quantity clamp、contact 表单校验/提交 payload 映射。
- **cart business：** cart API mock layer、Pinia cart store、`useCart` totals/coupon flow、PDP add-to-cart payload、CartLineItem 规格/数量交互。
- **stores/composables：** `ui` 搜索弹窗开关、`auth` token/最近登录账户、`useEmailDomainCompletion`、`useCheckout` 登录用户预填、`useProductPurchase` 选择/价格/缺货态、`useCurrency` cookie 格式化、`useNewsletterPopup` 延迟与关闭持久化、`useProductDetailsNav` 联动滚动、`useAnnouncementBar` 轮播/关闭、`useCollection` URL query + 数据流、`useHomePage` 聚合数据。`useSearch` / `useProduct` 目前只是 API 函数透传，等承载实际行为后再补测试。

### 如何新增组件 / composable 测试

`@vue/test-utils` 与 `happy-dom` 已安装，机制已接线：

1. 把测试放在 `test/unit/components/`（或 `test/unit/composables/`）。
2. 在文件顶部加 docblock 切换到 Nuxt 环境：`// @vitest-environment nuxt`。
3. 用 `@nuxt/test-utils/runtime` 的 `mountSuspended` / `renderSuspended`，纯组件可直接用 `@vue/test-utils` 的 `mount`。

无需改全局配置，环境按文件 opt-in。

### 后续优先级

1. 高价值 UI 组件测试（ProductCard、CartDrawer、SearchModal）。
2. Pinia store 测试（ui、visitor；`cart` 核心流已覆盖）。
3. `server/api` 路由测试（结算创建、支付状态）。
4. E2E 主链路（Home → PLP → PDP → Cart → Checkout），建议 Playwright。
5. CI 集成（push 时运行 `pnpm test` + `pnpm build:dev`）。

## 质量门禁

合并前建议执行：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build:dev
```

其中 `pnpm test` 在 Claude 执行 `git commit` 前会由本地 `PreToolUse` 钩子自动运行（失败即阻止提交）；`pnpm build:dev` 是构建级别的质量门禁。

PR 检查建议：

- 页面是否响应式
- 是否有 loading / empty / error 状态
- 是否影响 SEO
- 是否直接依赖后端原始字段
- 是否破坏购物车/结账链路
- 是否新增公开环境变量泄露风险
- 是否影响移动端体验

## 部署说明

部署前确认 `.env.production` 已填写生产环境变量：

```bash
cp .env.production.example .env.production
```

生产构建：

```bash
pnpm build
```

构建产物：

```text
.output/
```

预览：

```bash
pnpm preview
```

部署建议：

- 优先使用支持 Nuxt SSR 的平台。
- 如部署到自有服务器，启动 `.output/server/index.mjs`。
- 静态部署前必须确认所有页面是否适合 `pnpm generate`。
- 支付、购物车、个性化内容通常更适合 SSR 或动态服务，不建议贸然全站静态化。
- Stripe live mode 上线前参考 [`docs/payment-flow.md`](docs/payment-flow.md) 完成 webhook、secret、success/cancel URL、订单状态和支付结果页 checklist。

## 一期范围

### P0 必做

- 首页 Home
- 商品列表页 Collection / PLP
- 商品详情页 PDP
- 搜索页 Search
- 购物车 Cart
- 结账衔接 Checkout
- 用户账户 Account（登录、注册、找回密码、订单、地址簿、Saved Items、账户设置）
- 支付成功 / 失败页
- Header / Footer
- About / Contact
- 政策页面
- API client 和 adapter 层
- 基础 SEO 配置
- 国际化结构预留
- 移动端基础适配

### P1 建议完成

- Cart Drawer
- Size Guide
- Review 模块
- Filter / Sort
- Newsletter（订阅折扣弹窗 1.0 范围见 [`docs/newsletter-discount-popup.md`](docs/newsletter-discount-popup.md)）
- 使用现有后端接口展示 Blog 列表和详情
- 推荐商品
- 基础埋点封装

### P2 后续规划

- 独立 Blog 后端
- 多语言
- 多币种
- Gift Guide
- Product Finder / Quiz
- A/B 测试
- 更完整的 CMS 页面搭建能力

## 常见问题

### 为什么不用 axios？

Nuxt 原生 `$fetch`、`useFetch`、`useAsyncData` 已经覆盖当前需求，并且更适合 SSR、runtime config 和 Nuxt 数据获取模型。新项目没有历史包袱，因此不引入 axios。

### 为什么有 `services/adapters`？

现有后端接口字段可能会有命名不统一、结构不稳定的问题。adapter 用来把后端字段转换成前端稳定模型，降低后续维护成本。

### 为什么 Blog 还要加 provider？

第一期 Blog 先适配现有后端，第二期会单独开发 Blog 后端。provider 层可以降低二期替换数据源时的改动范围。

### 开发环境如何避免 Google fonts/icons metadata 超时？

项目已通过 `config/nuxt-fonts.ts` 控制 Nuxt Fonts provider。开发环境默认禁用 `google` 和 `googleicons` provider，避免本地启动时访问：

```text
https://fonts.google.com/metadata/fonts
https://fonts.google.com/metadata/icons
```

如果需要强制控制，可以在 `.env` 中设置：

```bash
NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true
```

如需恢复远程 provider：

```bash
NUXT_DISABLE_REMOTE_FONT_PROVIDERS=false
```

### 为什么关闭动态 OG image？

`@nuxtjs/seo` 包含动态 OG image 能力，但它需要额外渲染依赖。第一期暂时不是必须，所以当前关闭，后续需要社交分享图自动生成时再开启。

### 广告推流和网站数据分析

使用 Google Ads，配合 `@nuxt/scripts` 接入 GTM / GA4 等第三方脚本。

