# OZERO 独立站前端

2026-11-30 GitHub Actions 构建与部署加固：生产模式关闭默认 sourcemap（`nuxt.config.ts` `sourcemap: !isProduction`，待 `codex/sentry-observability` 合并后再按需开启上传），降低 Nitro 构建 OOM 风险；`Dockerfile` 将 `ARG RELEASE_ID` 后移至 `pnpm build` 之后以保留重跑缓存，并将 `PNPM_VERSION` 与 `NUXT_DISABLE_REMOTE_FONT_PROVIDERS` 参数化由工作流透传；`build_image` 与 `deploy` 统一通过 `actions/setup-node` 锁定 `.node-version`；新增 `scripts/deploy/run-python-tests.mjs` 跨平台调用 Python 单元测试并防止通配符展开；加固 `smoke_image` 临时目录权限、早退检测与 SSR 诊断，以及 `deploy` 凭据校验与私钥 CRLF 清理，并补充对齐回归测试。详见 [GitHub Actions 质量检查与部署](docs/github-actions.md)。

2026-11-27 帮助中心 `/help` 正式上线：将原占位页 `app/pages/help.vue` 重构为 OZERO Help & Support 聚合页，串联 `/orders/track`、`/account/orders`、`/size-guide`、`/contact` 快捷自助入口、Shopify `faq_category`/`faq_item` 热门主题预览（`ContentStatus` 容错降级）、四大政策汇总及底部人工客服 CTA；同步补齐 `en`/`ja`/`ko` 三语词典（`content.help`）、可索引 SEO 与 `BreadcrumbList` JSON-LD。详见 [Help & Support 帮助中心](docs/help-center.md)。

2026-11-27 Shopify Webhook 投递路径与规范域名兼容修复：`shopify/newsletter/shopify.app.toml` 中 `storefront-sync`（含 12 条 Metaobject 订阅）、`account-orders` 与 `restock` 全部改为绝对 HTTPS URL（`https://ozero.com/api/shopify/webhooks/...`），避免 Shopify 拼接到 `application_url` 子路径导致 404；服务端新增统一 Webhook 店铺域名白名单解析（`server/utils/shopify/webhook-shop.ts`，支持 `NUXT_SHOPIFY_WEBHOOK_SHOP_DOMAIN` 并自动兼容 `NUXT_SEVENTEEN_TRACK_SYNC_WEBHOOK_SHOP_DOMAIN` 与 `NUXT_SHOPIFY_STORE_DOMAIN`），修复改名别名与规范域名 `gv1j1n-cf.myshopify.com` 不一致导致的 401；同步修复 `/blog` 与 `/blog/[slug]` 在 `computed` 内调用 `useRuntimeConfig()` 引起的 SSR `[nuxt] instance unavailable` 异常。详见 [Shopify 动态 USD 市场与实时同步说明](docs/shopify-markets-realtime-sync.md)。

2026-11-26 动态 USD 市场、统一服务端标签缓存与实时同步已完成：基于 Storefront API `localization` 动态加载并严格过滤 Shopify `USD` 市场（未配置/故障时安全降级静态 `US`/`JP`/`KR`），将收货国家（`ozero_country` Cookie）与 `@nuxtjs/i18n` 界面语言（`en`/`ja`/`ko`）解耦并保持全链路 USD 强校验；新建统一 Nitro 标签缓存（`storefront-cache`）接入全部 Shopify 公开读接口并防击穿；新增 `/api/shopify/webhooks/storefront-sync`（HMAC-SHA256、事件去重、突发合并）实时失效服务端标签并联动 Cloudflare CDN 边缘刷新（支持由 `NUXT_PUBLIC_SITE_URL` 自动发现 Zone ID）。详见 [Shopify 动态 USD 市场与实时同步说明](docs/shopify-markets-realtime-sync.md)。

2026-11-26 转化与体验深度整合已完成：搜索抽屉接入 Shopify `predictiveSearch` 实时联想（联想词/商品/合集/文章、防抖取消与键盘导航、私密商品过滤）；购物车动态运费打通 Admin `deliveryProfiles` 服务端自动联动、支持配送方式预选回写（`cartSelectedDeliveryOptionsUpdate`）、多币种兼容及登录用户默认地址一键填充；结账完成页 `/checkout/complete` 接入服务端 Admin API 订单归属与财务状态核验，签发 30 分钟 HttpOnly 签名回执 Cookie 并展示脱敏订单明细；分析层基于 `@shopify/hydrogen-react` 纯 JS 分析子模块接入 Shopify 原生上报与 `_shopify_y`/`_shopify_s` + `X-Shopify-UniqueToken`/`X-Shopify-VisitToken` 全链路归因。详见 [Shopify 转化与体验深度整合说明](docs/shopify-conversion-experience.md)。

2026-11-26 运营可控性已全面接入 Shopify：购物车预计运费与免邮门槛通过 Admin API `deliveryProfiles` 自动同步（支持美国包邮，Shopify App `ozero-8` 已通过 CLI 发布 `read_shipping` 权限）；顶栏主导航恢复读取 Shopify `main-menu`（桌面最多展示 6 项并做防溢出兜底）；合集与已发布文章纳入动态 Sitemap，`/collections/[slug]` 不再依赖前端白名单；页脚社媒链接与 Newsletter 优惠接入 Metaobject（`social_link` / `newsletter_promotion`）；博客接入 Shopify Blog/Articles（有发布文章自动显示，0 篇自动隐藏）。配置、权限确认与验证见 [Shopify 运营可控性整合说明](docs/shopify-operational-controllability.md)。

活动邀请页的 **Explore the Shop** 在当前窗口打开用户提供的[微信小店直链](https://store.weixin.qq.com/shop/a/Y6jsJI9MtnvhZYk)，图片页保留备用。说明见 [微信小店直链](docs/aramco-vip-preview.md#2026-10-28-微信小店直链)。

`/sitemap.xml` 直接输出包含多语言链接的 XML，避免 AI 发现模块内部抓取重定向时误报 Sitemap 无效或不存在；商品源、hreflang 和排除规则继续沿用。配置与验证见 [Shopify 商品 Sitemap](docs/shopify-product-sitemap.md)。

物流后台同步警告现按失败阶段和安全原因分类，保留重试及未知写入核对机制；API 域名继续使用 `shop.ozero.com`。诊断方式及服务器端口转发故障说明见 [17TRACK 后台同步运维](docs/seventeen-track.md#unknown-outcomes-monitoring-and-rollback)。

2026-09-28—29 已将核心商品表格与图片上架至 Shopify：新增 12 款、92 个 SKU、277 张商品图片，开启库存追踪并将初始库存设为 0，供领星 ERP 按 SKU 同步；48 款带测试标签的商品已删除，原有 TD-005 保留。12 款商品已按用途和适用人群匹配店铺原有 7 个合集，空的 Ski Gloves 合集及对应前端分类已删除。资料纠错、款号对应、分类映射、商品 ID 与验收记录见 [Shopify 核心商品上架记录](docs/shopify-core-product-upload-2026-09-29.md)。

顶栏分类固定为 **Sport、Winter、Work、Beanie & Scarf**，桌面和手机菜单使用相同顺序；分类路由与数据来源见 [顶栏主导航](docs/app-header-navigation.md)。

> 2026-09-21 邮件收敛已上线（`a9f9dc6`）：Shopify 负责认证、原生邮箱换绑和订单通知，营销继续使用 Flow + Messaging；Contact 已切换到 Resend `updates.ozero.com`。验收与回滚见 [邮件服务收敛记录](docs/email-services.md)。Plunk 暂保留回滚，Mailu 和共用 SES 保留，到货提醒继续关闭。

Aramco Shenzhen Championship VVIP 邀请页及独立购买页已恢复到当前分支：`/private/aramco-korea`、`/private/aramco-korea/boutique`。活动文案现为简体中文，保留 OZERO、Aramco、Shenzhen 等专名；旧韩文及日文链接自动跳转至无语言前缀的活动地址。支持参考稿式自动开场动画和 Shopify 商品购买，页面禁止索引。复用的全站尺码表、购物袋弹窗及结账语言沿用站点配置。恢复范围与预览方式见 [活动页说明](docs/aramco-vip-preview.md)。正式站需部署包含此次改动的版本后才会出现这些路由。

2026-09-28 的活动页已按 `design/ozero-aramco-invitation.html` 重做开场：保留参考稿的 Logo、赛事标题、数字进度及淡出顺序，正常播放时长调整为约 5 秒；邀请内容页和独立购买页统一采用浅灰底色、赛事细线、标题层级与苔绿购买入口。购买页尺码选择旁复用全站 Size Chart，可查看 22–25 码对应的尺码表；现有商品选择与购物袋流程继续沿用。设计及持卡资格说明见 [活动页说明](docs/aramco-vip-preview.md#2026-09-28-参考开场与第二页重做)。

活动页当前材质展示文案已改回 Microfiber，与 Shopify 商品 TD-005 的标题和资料一致；仅调整前端展示，商品数据未修改，详见 [活动页说明](docs/aramco-vip-preview.md#2026-09-28-材质展示文案)。

用户中心现已统一校验登录状态：游客点击顶栏账户入口或直接访问账户子页面，会先进入当前语言的登录页，登录后返回原目标；已登录用户直接进入用户中心。登录页新增默认不勾选的“记住登录 7 天”：勾选时保持原有 7 天登录，未勾选时使用浏览器会话 Cookie。新 OAuth 登录已添加重新验证请求，已有 Shopify 会话下的验证码行为仍待真实账号验收。实现范围与验证见 [用户中心登录跳转](docs/account-login-routing.md)。

首次访问或清除本站 Cookie 后，所有地区访客会看到 Cookie 横幅，可全部接受、拒绝可选 Cookie 或自定义；保存选择后不重复提示。授权由 Shopify Customer Privacy API 持久化，统计和营销采用显式 opt-in。页脚 **Cookie settings** 使用独立偏好面板，可重新打开并通过 Shopify 保存个性化、分析和营销选择，点击面板内的 Privacy Policy 会关闭面板并跳转，已在隐私政策页时回到页顶；修复原因、配置及验证见 [Cookie 设置](docs/cookie-settings.md)。

商城与 Plunk 已迁移到 `.com`，Shopify 应用新版本已发布，旧商城及 www 已跳转到正式域名。Plunk 后台现使用 `marketmail.ozero.com`，API 使用 `marketmail-api.ozero.com`；`mail.ozero.com` 留给企业邮箱，部署与验收见 [Mailu 运维文档](docs/mailu-deployment.md)。SES 转生产已获批，模拟器与真实 iCloud 收件箱验收通过；此前账户事务邮件和 Contact 使用 Plunk；2026-09-21 起邮箱换绑改由 Shopify 原生账户处理，Contact 已切换为 Resend `notify@updates.ozero.com`，Plunk 暂保留回滚。原 `.com` 迁移验证与回滚信息见 [2026-09-18 域名迁移记录](docs/domain-migration-2026-09-18.md)。

商品详情页已恢复适配现有商品图的单张主图轮播（桌面缩略图、手机圆点、深色全屏预览），主图和缩略图均采用等比完整显示，避免裁切商品边缘；并保留吸附购买、详情折叠、推荐快加购和评价筛选。颜色选项使用原纯色圆点实现，优先读取 Shopify 色值，缺失时按中英文原始颜色名称映射；见 [颜色显示规则](docs/pdp-vuori-replica.md#颜色显示规则)。尺码向导与购物袋抽屉保持可用。图库行为见 [商品图册轮播](docs/product-gallery-carousel.md)。免费摄影演示用 `?pdpPreview=coastal` 开启，范围、素材授权和历史验收记录见 [PDP 复刻说明](docs/pdp-vuori-replica.md)。

PDP 已增加独立详情描述图区，画廊按颜色主图关联筛选；尺寸、功能和材质说明图通过 Shopify `custom.detail_images` 维护，旧颜色素材可通过隐藏列表保留原文件。2026-10-20 已完成实际店铺分类及 1008、2415 的变体主图补齐，页面变化需部署本次代码后生效。维护方法与验证边界见 [PDP 图片分类](docs/shopify-product-media.md)。

Codex 已接入 Agent Toolkit for AWS，使用 `BML-Ozero` profile 和项目区域 `ap-southeast-2`。安装、续期、验证及故障处理见 [Agent Toolkit for AWS 配置](docs/agent-toolkit-for-aws.md)。

首页主视觉下方的信任信息栏已暂时隐藏，恢复方式见 [首页信任信息显隐](docs/home-trust-visibility.md)。

首页 Best Sellers 和 New Arrivals 商品图采用等比完整显示，取消悬停放大，保留颜色切图和悬停替换图效果，见 [首页商品图显示](docs/home-category-images.md#首页商品图显示)。

分类 PLP、Best Sellers 和 New Arrivals 列表页同步采用完整商品图显示，主图与悬停替换图均不裁切、不放大，见 [PLP 商品图片显示](docs/collection-plp.md#商品图片显示)。

PDP 的 You May Also Like 推荐商品图及颜色替换图也采用等比完整显示，保留规格选择和快速加购，见 [商品图册说明](docs/product-gallery-carousel.md#设计取舍)。

商品页 **Size Chart** 弹窗和独立 **[Size Guide](docs/size-guide.md)** 页面（`/size-guide`，面包屑为 Home → FAQ → What size am I?）共用 Shopify Metaobject `ozero_size_guide_row` 中的儿童／女款／男款身高体重尺码表（初始数据来自 OZERO 提供的原图），支持公制与英制切换、移动端布局和本地化文案。关闭按钮已修复为桌面／手机右上角定位，并增加浏览器位置与关闭交互回归脚本。数据来源、维护位置与验证方式见文档。

Blog 暂时关闭：隐藏全站博客入口、首页文章区和 PDP 故事区块，博客列表及文章地址返回 404。恢复开关与验证方式见 [Blog 暂时隐藏](docs/blog-visibility.md)。

搜索框热门词已接入 Shopify 商店字段 `custom.popular_search_terms`，后台维护有序英文词表，搜索抽屉和搜索页同步展示。配置入口、缓存及验证记录见 [Shopify 热门搜索词](docs/shopify-search-terms.md)。

购物车支持 **Save for later** 保存到现有 Wishlist 后移出购物车，以及在弹窗内修改颜色／尺码、保留数量并同步 Shopify 价格。支持失败重试和英日文交互；说明与测试步骤见 [购物车收藏与修改规格](docs/shopify-cart-item-actions.md)。

购物车现已接入 Shopify 优惠码应用与移除，并同步远端优惠状态、实际金额及结账前购物车更新。接入与金额口径见 [购物车优惠码](docs/shopify-cart-discounts.md)，验证记录见 [优惠码测试](docs/shopify-cart-discounts-testing.md)。

购物车支持固定运费与可选的 Shopify 动态地址报价，通过 `NUXT_PUBLIC_SHIPPING_MODE=fixed|dynamic` 切换，默认固定预计 **US$10／单**，动态入口和免邮进度默认关闭。2026-09-15 已将 Shopify 现有配送区域统一为标准配送 USD 10，仅关闭免邮公告并移除其前端默认文案，其他公告保留。配置、金额口径及验证记录见 [购物车运费与免邮进度](docs/cart-shipping.md)。

购物车窗口焦点同步采用五分钟新鲜度阈值：短暂切换窗口不会请求，过期后在后台静默读取；同步期间保留当前内容和结账能力，失败也不显示全局错误。实现边界和回归测试见 [购物车窗口焦点静默同步](docs/cart-focus-sync.md)。

Cart 页在移动端将 Summary、优惠码和 Checkout 提前到推荐商品之前；优惠码采用可折叠的行内输入，推荐商品使用可横向滑动并露出下一张的卡片轨道。桌面端保持双栏与四列推荐网格，推荐卡片及收藏页卡片均采用纵向 Flex 列与贴底按钮对齐，确保不同标题长度下同行按钮处于同一水平底线。实现与浏览器验证见 [Cart 移动端结账与推荐商品布局](docs/cart-recommendations-mobile.md)。

OZERO 海外 DTC 独立站前端项目，基于 Nuxt 4 构建。

当前分支以 **Shopify Headless** 提供商品、购物车、结账和账户能力，评价使用 Judge.me，联系表单使用服务端邮件通道。Tarbo runtime 已移除；清理范围、预览模式与历史文档边界见 [Tarbo runtime 清理](docs/tarbo-runtime-cleanup.md)。

会员附属功能已补齐：`/account/history` 跨设备同步最近 50 件浏览商品，支持删除和清空；`/account/reviews` 查看本人 Judge.me 评价及状态，并从本人已付款订单提交评价，包含持久化防重复保护。“我的优惠券”不在本次范围。部署所需的客户字段定义、账本目录和验收记录见 [会员浏览记录与我的评价](docs/shopify-member-extras.md)。

第二期计划单独开发独立 Blog/内容后端。第一期前端已经通过 `provider / api / adapter / types` 分层预留替换空间，后续切换 Blog 数据源时尽量不影响页面和组件。

## 目录

- [技术栈](#技术栈)
- [快速启动](#快速启动)
- [环境变量](#环境变量)
- [Shopify Headless 迁移](#shopify-headless-迁移)
- [国际化](#国际化)
- [常用命令](#常用命令)
- [项目结构](#项目结构)
- [架构约定](#架构约定)
- [路由规范](#路由规范)
- [API 分层规范](#api-分层规范)
- [开发规范](#开发规范)
- [测试策略](#测试策略)
- [质量门禁](#质量门禁)
- [店面安全](#店面安全)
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
| 国际化 | `@nuxtjs/i18n` | 英文默认路由，日文 `/ja`、韩文 `/ko`；分域懒加载词典 |
| 第三方脚本 | `@nuxt/scripts` | GTM、GA4、Meta Pixel、支付脚本等 |
| 无障碍 | `@nuxt/a11y` | 开发期 a11y 审计与提示 |
| OG image | `nuxt-og-image` | 动态社交分享图能力（一期默认关闭） |
| 测试 | `Vitest` + `@nuxt/test-utils` + `MSW` | 单元测试与当前服务的 HTTP 契约测试 |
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
Node.js 24.22.1（与 .node-version 一致；Node 24 最低安全版本为 24.22.1）
pnpm 11.13.1（与 package.json#packageManager 一致）
```

CI 测试、Docker 构建与运行版本、安全下限及 Node 24 Action 版本见 [GitHub Actions 版本约定](docs/github-actions.md#版本与权限)。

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

然后填写 Shopify 域名和服务端凭据，参考下方 Shopify Headless 配置。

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

Shopify 结账的 `NUXT_SHOPIFY_BUYER_IP_HEADER` 配置方法见 [买家 IP 配置速查](docs/shopify-checkout-authentication.md#配置速查)，包含 Cloudflare/Tunnel、Nginx、生产环境生效方式及 503/403/409 排查。

店面安全变量、精确路由限流、Turnstile action、CSP/HSTS 及密钥轮换统一见 [店面安全加固](docs/storefront-security-hardening.md)。Cloudflare/Turnstile/WAF/AOP/源站锁定按 [Cloudflare 安全运行手册](docs/cloudflare-turnstile-waf-runbook.md) 执行；`ozero.cc` 切换到 `ozero.com` 按 [域名切换运行手册](docs/domain-cutover-runbook.md) 执行。模板中的 `NUXT_*_CAPTCHA_PROVIDER` 默认均为 `none`；只有站点 key、服务端 secret、精确 hostname、隐私披露和冒烟测试齐备后才逐项改为 `turnstile`。

联系表单和游客查单复用已创建的 Managed widget，公开 Site key 已填入生产模板。2026-09-18 已在当前 `ozero.cc` 部署启用，缺失和伪造 token 的接口拦截及普通 Chrome 的真实前端挑战已验证，真实 token 的接口放行与重放验收仍待完成。具体配置、双域名切换、生效方式和验收记录见 [Managed Turnstile 接入](docs/turnstile-managed-setup.md)。Secret 仅保存在服务器；模板中的公开 key 本身不代表某个部署已启用。

Managed 控件的本地代码已移除额外“重试”按钮，保留验证码内部交互与现有 token 重置逻辑；脚本完全加载失败时需刷新页面。本次按钮调整尚未发布，详见上述接入文档。

登录/注册发起与 Newsletter 已具备独立的 Invisible Turnstile 验证链路，公开 Site key 已填入生产模板；服务器 Secret 已确认配置。Nuxt 隐私页已补充英、日、韩 Turnstile 披露，保留 Shopify 政策原文及自动管理。相关代码已推送；线上登录页已确认使用对应 Site key 和 `turnstile` provider。2026-09-18 管理员修正 Dashboard 的 Widget Mode 为 Invisible 后，登录页加载及触发挑战时控件高度均为 0，不需要 CSS 隐藏修复；真实登录接口放行与重放验收仍待完成。配置与验收条件见 [Invisible Turnstile 接入](docs/turnstile-invisible-setup.md)。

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
NUXT_PUBLIC_SITE_URL=http://localhost:3000
NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true
NUXT_PUBLIC_USE_MOCK=false
```

开发和生产模板均设置 `NUXT_PUBLIC_USE_MOCK=false`，实时数据走 Shopify。`true` 仅启用本地商品、分类、搜索、购物车和评价预览数据；不会启用旧账户接口或 Tarbo 回退。登录/注册使用 Shopify 流程，预览购物车不能结账。

生产环境参考 `.env.production.example`：

```bash
NUXT_PUBLIC_SITE_URL=https://ozero.com
NUXT_DISABLE_REMOTE_FONT_PROVIDERS=false
```

| 变量 | 可见范围 | 说明 |
|---|---|---|
| `NUXT_PUBLIC_SITE_URL` | 浏览器 + 服务端 | 站点域名，用于 SEO、canonical、schema |
| `NUXT_DISABLE_REMOTE_FONT_PROVIDERS` | 构建时 | 是否禁用 Google Fonts / Google Icons metadata provider |
| `NUXT_PUBLIC_USE_MOCK` | 浏览器 + 服务端 | 是否使用本地预览 fixtures（未设置时 `true`，开发/生产模板均为 `false`，实时服务使用 Shopify） |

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

- `services/mock/*-api.mock.ts` 只读取本地 fixtures，没有 HTTP 请求分支；composable 根据 `NUXT_PUBLIC_USE_MOCK` 选择预览数据或 Shopify 服务。
- 未设置开关时保留本地预览默认值 `true`；开发和生产模板显式设置 `false`，需要配置 Shopify 服务端凭据。
- 预览模式不模拟账户、订单或付款。登录/注册统一使用 Shopify，预览购物车禁止结账；Wishlist 预览页显示空态。
- 首页分类、品牌内容及导航的本地展示 fallback 保留；非 mock 模式的首页商品接口失败或为空时返回空列表，不展示本地示例商品，也不会回退到 Tarbo。

## Shopify Headless 迁移

当前 `shopify-headless` 分支以 Shopify 作为唯一 Commerce backend，Nuxt 4 继续作为 Headless storefront。迁移目标是保留现有页面、组件、SSR、SEO 和稳定类型层，替换商品、库存、购物车、账户、订单、物流、税费和支付数据源。

结算采用 Shopify Hosted Checkout，Stripe 作为 Shopify 第三方支付服务商；页面可以显示市场本地币种，但结账统一使用 Shopify 店铺默认币种。中国大陆主体必须使用 Shopify 可用的第三方支付服务商，Stripe 是否可用以店铺后台实际列表为准。

当前已完成 Shopify 目录和 Cart 接入；购物车通过 `POST /api/shopify/checkout` 绑定服务端验证的客户身份、传递买家 IP，并获取经服务器域名校验的最新结账地址。游客会清除旧买家身份，准备期间账号变化会停止跳转。反向代理部署需配置可信 IP 头，详见 [登录与结账衔接](docs/shopify-checkout-authentication.md)。本站结算过渡页已删除，Customer Account 订单页展示真实财务状态和官方状态页链接。详见 [Shopify 结账与支付边界](docs/shopify-checkout-payment.md)。

Shopify 模式下，PDP 的 “You may also like” 由 Storefront API `productRecommendations` 提供，最多展示 4 件商品（mock 模式同样限制）；商品评价由 Judge.me 私有 API 提供并保持现有自定义 UI。配置、数据映射、缓存与故障降级见 [`docs/shopify-pdp-recommendations-reviews.md`](docs/shopify-pdp-recommendations-reviews.md)。

Judge.me 请求在服务端使用 `shop_domain` 与 `api_token` 认证。通过 `NUXT_JUDGEME_SHOP_DOMAIN` 单独配置 Judge.me 后台登记的店铺域名，留空时回退到 Shopify 域名；Shopify 改名后需留意 Judge.me 仍登记旧域名的情况。评价加载失败时，503 表示缺少配置或上游认证/权限被拒绝，502 表示其它上游故障；排查步骤见 [评价加载失败排查](docs/shopify-pdp-recommendations-reviews.md#评价加载失败排查)。必须使用与店铺匹配的 Judge.me Private API Token。

PDP 扩展内容已接入 Shopify：从现有商品描述 HTML 提取 Features 与规格分组，从商品媒体读取 Shopify 托管视频和 YouTube/Vimeo 视频，统一经 adapter 返回；无内容时隐藏对应区块。内容维护格式、视频素材要求及只读联调脚本见 [`docs/shopify-pdp-extended-content.md`](docs/shopify-pdp-extended-content.md)。

PDP 图册灯箱按需挂载：打开与关闭沿用 Nuxt UI Modal 的淡入/缩放过渡，退出动画完成后才卸载；切换图片时保留 Embla 横向移动，并对选中图片施加 200ms 淡入淡出（尊重减少动态效果偏好）。图册图片尺寸与过渡维护说明见 [`docs/product-gallery-carousel.md`](docs/product-gallery-carousel.md)。

`gv1j1n-cf.myshopify.com` 已导入 48 个 canonical mock 测试商品（67 个变体），均为 `ACTIVE` 并发布到 Online Store 与 Ozero Headless；同时已按前端 `storefront-collections` 契约创建并分配 9 个手动产品系列。数据来源、系列映射、标签、库存策略、验证结果及 CNY/USD 币种差异见 [`docs/shopify-test-catalog.md`](docs/shopify-test-catalog.md)。

Shopify 私有 Storefront token 由 Nuxt 服务端通过 `Shopify-Storefront-Private-Token` header 发送；catalog 的商品连接统一通过 GraphQL `nodes` 读取。测试店铺的 `men` 集合已通过本地 `/api/shopify/catalog` 联调验证。

首页 Hero 通过 Shopify `home_banner` Metaobject 管理，支持排序、发布状态、CTA 和轮播交互；测试店已创建定义并按本地 mock 导入 3 条 Active 轮播记录。无可用 Banner 或内容接口失败时会隐藏 Hero，不影响其他首页区块。后台字段、已导入内容、权限、发布及排查步骤见 [`docs/shopify-home-banner.md`](docs/shopify-home-banner.md)。

首页 “Shop by Category” 通过 Shopify `home_featured_collection` Metaobject 管理精选集合与顺序；测试店已创建定义，并配置 Winter Gloves、Sport & Training、Work、Accessories 四条 Active 记录。无配置、空记录或内容接口失败时先回退到原有 Shopify 全部集合列表，目录失败或为空时再回退本地分类 fixtures；非 mock 模式下 Best Sellers 与 New Arrivals 查询失败或为空时，对应商品列表保持为空，其他区块正常展示。配置、数据流和回归验证见 [`docs/shopify-home-featured-collections.md`](docs/shopify-home-featured-collections.md)。

首页 Editorial Banner 与 Trust Bar 已迁移到 Shopify `home_editorial` / `home_trust_item` Metaobjects：支持英文品牌内容、Shopify 图片、CTA、Lucide 图标名、可选链接、排序和启用状态；两个定义已启用翻译能力，动态 i18n 内容留待后续录入。接口失败或有效内容为空时按模块回退迁移前的本地英文内容。字段、测试店记录、缓存和排查步骤见 [`docs/shopify-home-editorial-trust-bar.md`](docs/shopify-home-editorial-trust-bar.md)。

全站 Announcement Bar、Header 主导航和 Footer 导航已迁移到 Shopify：公告读取 `announcement_bar` Metaobjects，Header/Footer 分别读取 `main-menu` 与 `footer` Navigation Menu。测试店已写入 3 条 Active 英文公告、7 个 Header 链接以及 3 组/15 个 Footer 链接；请求失败或单个模块为空时独立回退到迁移前的本地英文内容。适配器会移除测试店 Storefront 自动附加的 `/zh` URL 前缀，再交由 Nuxt `localePath()` 处理当前语言。字段、菜单结构、缓存、权限和验证方式见 [`docs/shopify-announcement-navigation.md`](docs/shopify-announcement-navigation.md)。

本分支不实现 Tarbo/Shopify 双后端、Tarbo runtime fallback 或 Tarbo 兼容层。迁移决策、功能映射、上线门槛和回滚策略见 [`docs/shopify-headless-migration.md`](docs/shopify-headless-migration.md)，按任务执行的实现计划见 [`docs/superpowers/plans/2026-09-03-shopify-headless-migration.md`](docs/superpowers/plans/2026-09-03-shopify-headless-migration.md)。

字体配置说明：

- 字体配置位于 `config/nuxt-fonts.ts`。
- 开发环境默认禁用 Google Fonts / Google Icons provider，避免本地启动时访问 Google metadata 超时。
- `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true`：强制禁用远程 Google 字体/图标 provider。
- `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=false`：强制启用默认远程 provider。

### 全局字体 MiSans + Noto 日韩字体（自托管）

全站拉丁文字使用 **MiSans**；日语页面补充 **Noto Sans JP**，韩语页面补充 **Noto Sans KR**。字体均自托管，不依赖运行时远程字体 provider。

字体来源：

- MiSans 为小米开放字体，可免费商用，从小米官网获取：<https://hyperos.mi.com/font>。
- MiSans 使用 **Latin 子集**；Noto 日韩字体保留 **100–900 可变字重**，按当前界面常用字和 `unicode-range` 分片，浏览器按需加载。
- 日韩字体的来源、生成脚本、验证方式及 **DigitalOcean + Cloudflare 托管加速步骤**见 [字体文档](docs/fonts.md)。

涉及文件：

- `public/fonts/MiSans-Latin.woff2`：裁剪后的 Latin 子集字体文件（构建产物，需提交）。
- `scripts/subset-misans.py`：把原始 TTF 裁剪成 Latin 子集 woff2 的脚本。
- `scripts/font-fallback-metrics.py`：计算回退字体度量(`size-adjust` 等)的脚本，用于降低字体切换时的 CLS。
- `app/assets/css/main.css`：MiSans `@font-face` + 度量对齐的 `MiSans Fallback` 回退 `@font-face` + `@theme { --font-sans }`。
- `nuxt.config.ts`：`app.head` 中对 `MiSans-Latin.woff2` 的 `preload`。
- `scripts/fonts/`：固定版本的 Noto 下载、切片、校验脚本和字符范围快照。
- `public/fonts/noto/`：带内容哈希的日韩 WOFF2、CSS 与 OFL 授权文件。
- `config/noto-fonts.json`、`app/app.vue`：按语言引入字体 CSS；英文页面不加载日韩字体。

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
| `pnpm i18n:check` | 检查多语言 key、空值、插值和源码引用 |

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
│  │  └─ auth.vue
│  ├─ middleware/
│  ├─ plugins/
│  └─ pages/
│     ├─ index.vue
│     ├─ about.vue            # 品牌故事 / 使命页
│     ├─ contact.vue          # 联系表单 / 客服支持页
│     ├─ faq.vue              # FAQ 分类手风琴 / 帮助中心页
│     ├─ help.vue
│     ├─ best-sellers.vue     # Shopify 热卖榜单 PLP
│     ├─ new-arrivals.vue     # Shopify 新品榜单 PLP
│     ├─ login.vue             # 登录页
│     ├─ register.vue          # 注册页
│     ├─ forgot-password.vue   # 找回 / 重置密码页
│     ├─ account/              # 账户中心、订单、收藏、地址簿、设置
│     ├─ collections/
│     │  ├─ all.vue              # 全部分类入口（含子分类）
│     │  └─ [slug].vue           # 分类 PLP
│     ├─ product/[slug].vue
│     ├─ search/
│     │  ├─ index.vue          # Search 落地页与热门词/推荐商品
│     │  └─ [keyword].vue      # Search 关键词商品结果与分页恢复
│     ├─ cart.vue
│     ├─ payment/
│     ├─ blog/
│     └─ policies/            # Shipping / Returns / Privacy / Terms
├─ components/
│  ├─ blog/
│  ├─ cart/
│  ├─ account/
│  ├─ auth/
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
│  ├─ msw/                # 全局严格 HTTP 请求拦截（各测试注册 handlers）
│  └─ unit/               # 单元测试与 API HTTP 契约测试
├─ types/
└─ utils/
```

## 国际化

站点按美国英语 `/`、韩国韩语 `/ko`、日本日语 `/ja` 提供三个固定市场入口，均使用 Shopify 返回的 USD。URL 决定市场，关闭浏览器语言与 Cookie 自动重定向；切市场同步商品、内容、购物车和结账语言。

静态词典按 `common / commerce / account / content / copy` 拆分；动态内容通过 Shopify language 查询译文。韩日路由可预览，公开入口、结账与索引默认关闭，待商品译文和真实 Checkout 验收后在 `config/storefront-markets.ts` 开放并重新构建。实现和回退说明见 [i18n](docs/i18n.md)、[完整计划](docs/superpowers/plans/2026-09-14-shopify-i18n-markets.md)、[验收矩阵](docs/shopify-i18n-testing.md)、[内容上下文](docs/shopify-content-context.md)及[购物车一致性](docs/shopify-cart-market-consistency.md)。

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

- `layout`：Header、Footer、导航、站点框架（账户入口已接通真实登录/账户中心，见 [`docs/account-system.md`](docs/account-system.md)）；桌面端与移动端顶栏均使用单个搜索图标按钮，统一打开全局右侧 `SearchModal` 搜索侧栏（桌面最大 560px、移动端全宽），见 [`docs/app-header-search.md`](docs/app-header-search.md)；桌面端地区选择器使用与其他操作按钮一致的单个地球图标，点击展开语言／币种下拉菜单；主导航使用等宽外轨三栏布局保持绝对居中，见 [`docs/app-header-navigation.md`](docs/app-header-navigation.md)
- `auth`：登录、注册、找回/重置密码表单与账户入口壳层；注册页仅收集邮箱与密码；认证页使用独立 `auth` layout，不显示全站 Header/Footer；邮箱输入支持 Tab 域名补全，见 [`docs/account-system.md`](docs/account-system.md)
- `account`：通过 Shopify Customer Account 提供资料、地址、订单及账户设置，Wishlist 使用现有 Shopify 会话同步；游客订单支持结账后在当前标签页自动查看，普通访问通过订单号 + 下单邮箱只读查询，见 [游客查单](docs/guest-order-lookup.md)。旧 Tarbo 账户、密码表单和本地账户 mock 已移除。
- `product`：商品卡片、图册、价格、规格选择（PDP 图册：多图轮播 + 缩略图 + 圆点 + 全屏缩放灯箱；关闭状态按需挂载灯箱，避免首屏重复轮播和全尺寸图片开销；Shopify 主图及灯箱使用 Nuxt Image breakpoint `sizes` 生成足够分辨率的代理图，见 [`docs/product-gallery-carousel.md`](docs/product-gallery-carousel.md)；PDP 移动端标题/价格上移 + 底部常驻 Add to Bag，见 [`docs/pdp-mobile-purchase.md`](docs/pdp-mobile-purchase.md)；PDP 缺货态：颜色/尺码划线置灰 + Sold out online 提示 + `Sold Out`（暂时隐藏 Notify Me 文案），见 [`docs/pdp-sold-out-state.md`](docs/pdp-sold-out-state.md)；颜色选择器选择框：与色块留 5px 间隙的偏移环（hover 淡灰预选 / 选中黑环）+ 缺货半透明遮罩 + 黑色划线贯穿两头（缺货可点击，选中态黑环与划线叠加），见 [`docs/color-selector-frame.md`](docs/color-selector-frame.md)；PDP Details 功能区：购买面板 Details 列表点击联动下方 Details 折叠区展开+滚动，见 [`docs/pdp-details-feature.md`](docs/pdp-details-feature.md)；PDP SEO 强化：Product 富结果（aggregateRating/brand/sku）+ og:type=product + sitemap 动态源 + 未知 slug 真 404 + `Home / 分类 / 商品` 面包屑，见 [`docs/pdp-seo.md`](docs/pdp-seo.md)；PDP 价格/划线价/折扣标签：原价高于现价时按 SKU 联动展示删除线原价 + 折扣百分比，见 [`docs/pdp-pricing-discount.md`](docs/pdp-pricing-discount.md)；PDP Review Highlights：读取产品评论、规则化摘要、Fit 信号、23px #FFA300 评分星星、Nuxt UI USelect 筛选/排序和 Load more，见 [`docs/pdp-review-highlights.md`](docs/pdp-review-highlights.md)；PDP 变体/价格/库存的后续代办清单（接真实后端、折扣口径、活动促销等）见 [`docs/pdp-todo.md`](docs/pdp-todo.md)）
- `cart`：侧滑 `CartDrawer` 保持 mini cart / 快速查看形态，独立 `/cart` 为 lululemon 式 My Bag 详情页，点击 Summary 的 `CHECKOUT` 后刷新 Shopify Cart 并直接进入 Shopify Hosted Checkout；商品行、订单汇总、对账提示与静态 Saved Items 提示见 [`docs/cart-page-plan.md`](docs/cart-page-plan.md)（购物车行项目结构化规格、旧数据 Color/Size 补标签、材质过滤、小计价格与紧凑 Qty 间距见 [`docs/cart-line-item-redesign.md`](docs/cart-line-item-redesign.md)；CartLineItem 数量选择器使用 Nuxt UI `USelect`，见 [`docs/cart-quantity-uselect.md`](docs/cart-quantity-uselect.md)；首次进入整页骨架 + 后续局部骨架策略见 [`docs/cart-skeleton-loading.md`](docs/cart-skeleton-loading.md)）
- `checkout`：本站 `/checkout` 页面和假 PayPal 入口已删除；购物车直接进入 Shopify Hosted Checkout。三个旧模拟交易 API 永久返回 410，旧结果页只提供中性引导；订单中心查询 Shopify 真实财务状态。详见 [支付边界](docs/shopify-checkout-payment.md) 与 [验收清单](docs/shopify-checkout-payment-testing.md)。
- `search`：提交式商品搜索；Shopify 模式每页 12 件，使用 `endCursor/after` 增量分页，展示真实 `totalCount` 与已加载数量。追加失败保留商品并仅重试失败页，关键词/国家/语言/币种切换隔离旧响应；支持 `?page=N` 恢复及前进后退，首次恢复最多 50 页，正常加载更多不受 50 页上限限制。推荐数据共享获取 8 件，完整页面最多展示 8 件、右侧抽屉最多 4 件；抽屉关闭恢复入口焦点。热门词数据源及输入联想后续接入，mock 保留 12+3 商品预览。实现、测试和真实店铺联调见 [`docs/search.md`](docs/search.md)。搜索与 PLP 底部分页按钮统一宽度，见 [`docs/load-more-button-width.md`](docs/load-more-button-width.md)。
- `marketing`：Newsletter 订阅折扣弹窗（1.0 使用后台预设“订阅用途”优惠券和固定兑换码；不自动生成唯一优惠码；见 [`docs/newsletter-discount-popup.md`](docs/newsletter-discount-popup.md)）
- `blog`：文章卡片、文章内容
- `collection`：商品列表页 PLP（`/collections/[slug]` 支持价格/规格/颜色筛选，以及与 Tarbo 线上一致的 Featured / Best Selling / Date, New to Old 三种排序；桌面与移动端排序选择器均提供可访问名称；支持精确库存聚合、可重试的增量 Load More 与分页 SEO；站内营销集合由集中注册表补齐元数据，后端分类优先，任意无效 slug 仍返回 404 且客户端导航不产生未捕获异常；超范围页码 302 到最后有效页；分类 Banner 数据已映射但视觉展示仍停用；`/collections/all` 为顶级/子分类入口；ProductCard 支持悬浮图、单 SKU 安全快速加购、多规格 Choose Options 和售罄态；精确访问 `/collections` 仍 301 回首页；详见 [`docs/collection-plp.md`](docs/collection-plp.md)，筛选项动画见 [`docs/collection-filter-animation.md`](docs/collection-filter-animation.md)）
- `RankedProductsPage`：`/best-sellers` 与 `/new-arrivals` 复用 PLP 标题、商品网格、状态和 Load More。线上分别使用 Shopify `BEST_SELLING` 与 `CREATED_AT` 倒序；Mock 新品仅在全部日期可靠时排序。首页两个模块均提供跳转入口，分页 SEO、缓存和 sitemap 规则见 [`docs/ranked-product-pages.md`](docs/ranked-product-pages.md)。
- `sections`：首页/专题页模块（首页 Hero 全屏轮播：手写横向滑动 + 克隆帧无缝循环 + 自动播放，已修复连续点「下一张」越界卡空白的缺陷，见 [`docs/hero-carousel.md`](docs/hero-carousel.md)）
- `ui`：项目级基础组件（错误页 404/500、加载骨架屏、空状态、Toast 提示等通用反馈组件，见 [`docs/ui-feedback-patterns.md`](docs/ui-feedback-patterns.md)；`PolicyPage` 统一渲染政策页标题、更新日期、目录锚点和正文，见 [`docs/faq-policy-pages.md`](docs/faq-policy-pages.md)）

组件优先接收稳定类型，不直接依赖后端字段。

### 状态层

`stores` 只放全局状态：

- 购物车抽屉开关、购物车商品、数量、`localStorage` 持久化
- 搜索侧栏开关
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
app/pages/collections/all.vue      -> /collections/all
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
app/pages/help.vue                 -> /help
app/pages/policies/shipping.vue    -> /policies/shipping
app/pages/policies/returns.vue     -> /policies/returns
app/pages/policies/privacy.vue     -> /policies/privacy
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
- 分类索引：`/collections/all` 展示全部顶级分类及子分类；`/collections` 精确路径仍重定向到首页 `/`
- 搜索页：`/search`、`/search/{keyword}`
- 账户页：`/login`、`/register`、`/forgot-password`、`/account`、`/account/orders`、`/account/orders/{orderNumber}`、`/orders/{orderNumber}`、`/orders/track`、`/account/favorites`、`/account/address-book`、`/account/settings`
  - Shopify 会员订单详情使用 `/account/orders/{ShopifyOrderId}`；独立 `/orders/{orderNumber}` 支持当前标签页结账会话恢复，无匹配回执时需输入下单邮箱。2026-09-10 已验证店铺安装授予 `read_orders`，新令牌可查询订单；真实订单与包裹展示仍待最近 60 天的测试订单验收。
  - 游客可通过 `/orders/track` 或 `/orders/{orderNumber}` 输入订单号 + 下单邮箱，查询 Shopify 最近 60 天的订单、金额和物流（只读，含限流及可扩展人机验证边界），见 [`docs/guest-order-lookup.md`](docs/guest-order-lookup.md)。
- Blog 详情：`/blog/{article-slug}`
- 政策页：`/policies/{policy-type}`
- FAQ：`/faq`（FAQPage schema + 分类锚点，内容来自 Shopify Metaobjects；`data/support.ts` 保留原始示例）
- 帮助中心：`/help`（自助入口、Shopify FAQ 分类预览、政策汇总与客服 CTA，见 [`docs/help-center.md`](docs/help-center.md)）
- 品牌页：`/about`
- 联系页：`/contact`（邮件服务已替换旧后端；姓名、邮箱、电话、问题类别、主题、留言、订单号及最多 5 张 / 合计 10 MB 图片，Web Worker 压缩，预留人机验证）。收件邮箱通过 `NUXT_CONTACT_EMAIL_TO` 在部署时配置；生产环境当前投递到 `support@ozero.com`，使用 Resend，兼容 Plunk 或私有 HTTPS bridge 作为回滚选项。发信、共享可信客户端 IP 配置及上传限制见 [`docs/contact-email.md`](docs/contact-email.md)。
- 国际化前缀：日文在上述路径前加 `/ja`，韩文加 `/ko`；slug 本身保持不变。

### Newsletter 订阅折扣弹窗

Newsletter 折扣弹窗已在代码中通过 `config/newsletter-offer.ts` 的 `NEWSLETTER_PROMOTION_ENABLED = false` 暂时停用；部署此版本后，页脚邮件订阅仍保留，新订阅不再添加欢迎优惠标签。`WELCOME15` 和测试码 `OZEROTEST15` 已在 Shopify 停用。移动端双击放大也将在部署后禁用，同时保留双指缩放。当前行为、恢复步骤及验证见 [Newsletter 优惠停用](docs/newsletter-promotion-disabled.md)；原订阅接入和欢迎邮件设计见 [`docs/shopify-newsletter.md`](docs/shopify-newsletter.md)。

2026-09-15 的 `WELCOME15` 首单分组规则为历史配置；2026-09-27 已停用此码。

`OZEROTEST15` 同日停用。购物车真实优惠码测试需要另行提供有效测试码；历史验收记录见 [`docs/shopify-cart-discounts-testing.md`](docs/shopify-cart-discounts-testing.md)。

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
useProductDetail()
  ↓
services/api/shopify.ts → server/api/shopify/catalog.get.ts
  ↓
mapShopifyProductDetail()
  ↓
types/product.ts
```

### `services/api`

封装同源 Nuxt 接口的路径、方法和参数。Shopify 私有 token 和客户会话由 `server/api/shopify` 与 `server/utils/shopify` 处理，浏览器使用 `$fetch` / `useRequestFetch` 调用同源路由。旧 `createApiClient` 和浏览器 Bearer token 认证已删除。

```ts
export async function subscribeNewsletter(email: string) {
  return $fetch('/api/shopify/newsletter', {
    method: 'POST',
    retry: 0,
    body: { email, consent: true },
  })
}
```

### `services/adapters`

职责：

- 后端字段转前端字段
- 默认值兜底
- 图片、价格、库存等格式统一
- 隔离接口命名差异

Shopify 商品使用 `mapShopifyProductCard` / `mapShopifyProductDetail`。保留的历史字段适配器只服务本地 preview fixtures，不再连接旧后端。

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

动态 PDP 通过 `sitemap.sources` 接入 `server/api/__sitemap__/urls.ts`。非 mock 模式按美国/日本市场分页读取 Shopify 商品，生成当前站点的 `/product/{handle}`、`/ja/product/{handle}`，包含真实更新时间和可访问语言版本的 hreflang；商品快照缓存 5 分钟，空目录及接口失败均不回退 mock。mock 模式继续使用本地完整商品目录。配置、缓存和验证见 [`docs/shopify-product-sitemap.md`](docs/shopify-product-sitemap.md)。Collection 则由 `nuxt.config.ts` 复用 `config/storefront-collections.ts` 的站内路由注册表生成静态 sitemap URL；未知集合 slug 同样返回真正的 404（经全局 `error.vue`），避免 soft-404。

## 测试策略

测试运行方式见下文；历史测试路线图见 [`docs/testing-roadmap.md`](docs/testing-roadmap.md)。当前清理与验证记录见 [Tarbo runtime 清理](docs/tarbo-runtime-cleanup.md)。

Analytics 页面完成回调已加入测试环境清理期间的生命周期保护，避免 `requestAnimationFrame` 或 DOM 消失后产生未处理异常；故障原因与回归验证见 [Analytics 测试清理竞态修复](docs/analytics/test-lifecycle-fix.md)。

### 当前已接入

- **运行器：** Vitest，配置在 `vitest.config.ts`（通过 `@nuxt/test-utils` 的 `defineVitestConfig`）。
- **默认环境：** `node`（纯函数、无 DOM，最快）。
- **HTTP 拦截：** `msw/node` 由 `test/msw/setup.ts` 全局启动，并以 `onUnhandledRequest: 'error'` 阻止未注册请求访问网络。
- **测试位置：** `test/unit/` 按源码路径镜像；HTTP handlers 由各测试通过 `server.use(...)` 注册。
- **命令：** `pnpm test`（单次）、`pnpm test:watch`（watch）。
- **提交门禁：** Claude Code `PreToolUse` 钩子（`.claude/hooks/pre-commit-test.mjs`，在 gitignore 的 `.claude/settings.local.json` 中接线）会在 Claude 执行 `git commit` 前运行 `pnpm test`，失败则阻止提交。

已覆盖纯转换层、购物车核心业务与高价值 composable：

- **adapters：** product、cart、category、blog、home、search、Shopify 与 Customer Account —— 字段映射、兜底链、默认值、类型转换、数组降级。
- **utils：** price、route、image、guards、schema（Product / Breadcrumb / FAQPage）、seo、search route、cart totals/free-shipping/quantity clamp、contact 表单校验/提交 payload 映射。
- **cart business：** 本地 cart preview 服务、Pinia cart store、`useCart` totals/coupon flow、PDP add-to-cart payload、CartLineItem 规格/数量交互。
- **product components：** `ProductCard` 核心分支与 `ProductGallery` 的灯箱延迟挂载、图片加载策略、拖拽/键盘打开行为。
- **stores/composables：** `ui` 搜索侧栏开关、`useEmailDomainCompletion`、`useProductPurchase` 选择/价格/缺货态、`useCurrency` cookie 格式化、`useNewsletterPopup` 延迟与关闭持久化、`useProductDetailsNav` 联动滚动、`useAnnouncementBar` 轮播/关闭、`useCollection` URL query + 数据流、`useHomePage` 聚合数据，以及 `useSearchDiscovery` 的按币种 10 分钟缓存/过期后台刷新/请求去重与 `useSearchResults` 的有界分页累积/局部重试。
- **HTTP 契约：** Shopify、Newsletter、游客订单和邮件等当前服务通过 MSW 验证请求与错误处理；不再注册 Tarbo 默认 handlers。

### 如何新增 HTTP 契约测试

1. 在对应测试中用 `server.use(...)` 注册精确 Method + URL 的 handler。
2. 调用真实 service，校验请求参数、响应映射和失败行为。
3. 每个测试结束后自动移除 handlers；禁止 catch-all passthrough，未注册请求必须失败。

### 如何新增组件 / composable 测试

`@vue/test-utils` 与 `happy-dom` 已安装，机制已接线：

1. 把测试放在 `test/unit/components/`（或 `test/unit/composables/`）。
2. 在文件顶部加 docblock 切换到 Nuxt 环境：`// @vitest-environment nuxt`。
3. 用 `@nuxt/test-utils/runtime` 的 `mountSuspended` / `renderSuspended`，纯组件可直接用 `@vue/test-utils` 的 `mount`。

无需改全局配置，环境按文件 opt-in。

登录、注册与忘记密码页面使用持久认证外壳和仅限认证路由内部的过渡动画；共享返回按钮固定进入首页，不受认证页面历史栈影响。实现边界、动效参数与回归检查见 [`docs/auth-page-transitions.md`](docs/auth-page-transitions.md)。

### 后续优先级

1. 高价值 UI 组件测试（CartDrawer、SearchModal；ProductCard 核心分支已覆盖）。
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

最近一次 ESLint 与关键业务链路人工审查见 [`docs/eslint-code-review-2026-08-24.md`](docs/eslint-code-review-2026-08-24.md)；其中支付、金额、游客订单授权与测试隔离问题仍为待处理项，不应视为已修复。

PR 检查建议：

- 页面是否响应式
- 是否有 loading / empty / error 状态
- 是否影响 SEO
- 是否直接依赖后端原始字段
- 是否破坏购物车/结账链路
- 是否新增公开环境变量泄露风险
- 是否影响移动端体验

## 店面安全

Turnstile 的 `refresh-timeout` 仅在 Managed 模式传入，避免 Invisible 控件出现参数被忽略的控制台警告。说明和发布后检查见 [Invisible Turnstile 接入](docs/turnstile-invisible-setup.md#控制台-refresh-timeout-警告)。

生产上线要求的目标保护链为 Cloudflare 边缘防护 → Cloudflare-only 源站入口与 Authenticated Origin Pulls → OpenResty 默认拒绝未知 Host、仅精确站点反代并归一化可信真实 IP → Nuxt 精确 Origin/JSON/字节上限/应用限流 → 选定表单的 Turnstile → Shopify 或邮件服务。仓库已实现 Nuxt 侧 guard/header；Cloudflare、防火墙、AOP 与 OpenResty 的线上状态必须以操作记录和验证证据为准，不能仅凭本文视为已启用。`X-Forwarded-For` 永不作为客户端身份；只有源站锁定并确认 OpenResty 覆盖头之后，才启用 `cf-connecting-ip`。

Managed Turnstile 仅保护联系表单 `contact` 与游客查单 `guest_order_lookup`；Invisible Turnstile 仅保护 newsletter `newsletter` 与登录/注册发起 `login`。购物车、运费、结账准备、已登录账户、商家页面、OAuth 回调和 webhooks 不加 Turnstile。Shopify 托管结账负责支付和卡数据，但本站 `POST /api/shopify/checkout` 仍有精确 Origin、8,192 字节、IP/cart/session 限流与会话绑定保护；Cloudflare 不得对该路由添加 blanket challenge。

生产必需的安全变量包括 `NUXT_SECURITY_RATE_LIMIT_KEY`、两组 Turnstile sitekey/secret、`NUXT_TURNSTILE_HOSTNAMES` 与四个 surface provider。`NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER` 和 `NUXT_SHOPIFY_BUYER_IP_HEADER` 在源站锁定验证前保持空值。完整变量表、响应头、监控、事故与轮换流程见 [安全架构](docs/storefront-security-hardening.md)。

## 部署说明

当前采用 **DigitalOcean NYC3 / Ubuntu 24.04 / 1Panel 2.3.0 + Cloudflare + GitHub Actions**：推送 `shopify-headless` 后，CI 按质量检查、镜像构建、隔离 smoke、服务器部署四个 job 串行执行；失败 job 可单独重跑，服务器始终按已验证的不可变镜像摘要更新单个 Nuxt 容器。工作流结构、缓存与重跑方式见 [GitHub Actions 质量检查与部署](docs/github-actions.md)；面板设置、仓库凭据和备份见 [1Panel 2.3.0 容器部署中文指南](docs/digitalocean-deployment.md)，边缘和源站保护见 [Cloudflare 安全运行手册](docs/cloudflare-turnstile-waf-runbook.md)，正式域名迁移见 [域名切换运行手册](docs/domain-cutover-runbook.md)。测试域名为 `ozero.cc`，正式主域名为 `ozero.com`。

Cloudflare Free 的静态资源、IPX 图片、五分钟公开 HTML 白名单、动态页面绕过、定向 purge、CWV 验证和回滚流程见 [Cloudflare CDN 与 Core Web Vitals 运维手册](docs/cloudflare-cdn-cwv.md)。

**2026-09-15 测试站已部署：** [https://ozero.cc](https://ozero.cc)。[GitHub Actions 运行 34947878659](https://github.com/summer-foam/ozero-storefront/actions/runs/34947878659) 的 attempt 6 全部成功，部署提交 `8af9fd2`；容器健康、无重启。公网页面、商品 API、静态资源、登录发起、临时购物车及结账地址准备验收通过，测试购物车已清空；页面 noindex 与公网 robots 禁抓取规则已验证。完整会员登录、邮件、真实支付及浏览器交互仍需业务验收，联系表单邮件配置尚未补齐。本次服务器配置修复、备份、精确版本与检查记录见[部署指南第 13 节](docs/digitalocean-deployment.md#13-服务器现场记录2026-09-15)。

**2026-09-15 结账复测通过：** 初次窗口自动关闭已定位为 Shopify 店铺密码保护。用户关闭保护、确认开启支付测试模式并授权测试订单后，Playwright CLI 验证打开结账、直接关窗后重试、官方测试卡付款、真实 `ec.complete / completed`、窗口自动关闭、返回感谢页及购物车清空均通过。测试订单标识 `LZJIF8JYV`，总额 USD39.00；未验收真实扣款或 Shopify Admin 财务状态。证据见 [ozero.cc 测试付款复测](docs/shopify-checkout-kit-web.md#ozerocc-测试付款复测2026-09-15)。

`pnpm test:deploy` 使用 Node 和 Python 验证配置、发布与回滚逻辑。CI / 镜像统一使用 `.node-version` 中的 Node 24.21.0 LTS，pnpm 版本由 `package.json` 的 `packageManager` 固定；VPS 宿主机只需要 Python 3 和 Docker Compose，不安装 Node。

### 本机生产构建预览

下面命令用于本机预览；1Panel 容器运行配置按上方指南填写服务器的 `shared/storefront.env`。

预览前确认 `.env.production` 已填写环境变量：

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
- 重新执行 `pnpm build` 前先停止正在运行的 `.output/server/index.mjs`；Windows 会锁定产物内的原生模块，未停止时可能出现 `EPERM ... unlink`。
- 构建后至少请求一次首页和 PDP，确认 SSR 路由返回 HTTP 200；Unhead 生产依赖追踪的故障背景与验证步骤见 [`docs/production-output-unhead.md`](docs/production-output-unhead.md)。
- 静态部署前必须确认所有页面是否适合 `pnpm generate`。
- 支付、购物车、个性化内容通常更适合 SSR 或动态服务，不建议贸然全站静态化。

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
- 英文 / 日文 / 韩文基础国际化、语言路由与 SEO alternate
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
- 日/韩长篇文案母语校对与动态内容多语言 API
- 未来经业务确认后扩展本地币种（首期 US / KR / JP 均为 USD）
- Gift Guide
- Product Finder / Quiz
- A/B 测试
- 更完整的 CMS 页面搭建能力

## 常见问题

### 本地启动报错找不到 `C:\scripts\deploy\captcha-providers.mjs`

该错误曾由 Nitro 在 Windows 下错误重写跨目录相对导入导致，现已改为使用 Nuxt 根别名。原因、修复方式和验证步骤见 [本地 Nuxt CAPTCHA 模块导入故障](docs/local-nuxt-captcha-import.md)。不要直接修改 `.nuxt/` 生成文件。

分类页已补齐 Shopify 规格筛选链路，恢复 Color（Black / Sand / Navy）和 Size（S / M / L）的历史选项、色块与 URL，支持组合价格/可售状态筛选、三种排序和游标分页。开发店铺已在 Search & Discovery 中启用 Color、Size，并通过真实商品组合筛选与分页验证；配置、验收和可售状态边界见 [`docs/shopify-collection-filters.md`](docs/shopify-collection-filters.md)。

About、FAQ 和配送、退换货、隐私、服务条款四个政策页已接入 Shopify，保留现有 Nuxt 设计。已上传原有英文示例：About 6 个分区、9 个子项目和 2 张配图，FAQ 5 个分类、17 条问答，以及配送、退换货、服务条款；隐私政策保留后台已有版本。政策读取 Shopify「设置 → 政策」。缺少内容显示“正在更新中”，接口失败可重试。配置字段、填写步骤、翻译及缓存说明见 [`docs/shopify-support-content.md`](docs/shopify-support-content.md)。

首页 Shop by Category 的冬季手套、运动手套、工作手套及帽子围巾四张 AI 产品配图已上传至 Shopify 并设置为对应 Collection 图片。主页优先读取后台图片，缺图时使用本地素材，支持响应式 WebP 与懒加载。发布记录、素材路径及生成提示词见 [`docs/home-category-images.md`](docs/home-category-images.md)。

购物车页面与侧边购物车已使用 PDP 同款加减数量交互，并适配购物车紧凑样式，详见 [`docs/cart-quantity-selector.md`](docs/cart-quantity-selector.md)。

首页 Hero 轮播圆点已调整至底部水平居中，详见 [`docs/hero-pagination-position.md`](docs/hero-pagination-position.md)。

首页 Hero 的 EXPLORE ALL 按钮已通过模板注释隐藏，恢复方式见 [`docs/hero-secondary-cta.md`](docs/hero-secondary-cta.md)。

PDP Shopify 加购已加入提交锁、相同请求去重、串行加购和桌面/移动端失败反馈；未知库存使用单次请求保护上限。已修正 Cart `?key` / CartLine `?cart` 完整 ID 校验，并通过真实接口创建、再次加购、恢复、更新和删除测试。具体行为、测试结果与已知边界见 [`docs/pdp-cart-reliability.md`](docs/pdp-cart-reliability.md)。

Shopify 登录与收藏已接入：PDP 收藏按钮独立于商品特性显示，游客可在本机保存商品，登录后自动合并到 Shopify 客户收藏。顾客先在本站输入邮箱，点击 Continue 后携带 `login_hint` 跳转 Shopify 验证，完成后自动返回本站，由服务端建立会话并同步收藏。登录和注册使用 Shopify 邮箱验证，忘记密码旧入口回到登录；订单、地址、资料和售后均在 Nuxt 账户中心完成。服务器上线前需要配置 Headless Customer Account 凭据、HTTPS 回调/退出地址、会话密钥和持久化目录，以及客户收藏字段和 Admin 权限。完整配置及验收步骤见 [`docs/shopify-wishlist.md`](docs/shopify-wishlist.md)。

### Cloudflare 开发工具

本机 Codex 已安装 Cloudflare 官方技能并注册五个 MCP 服务，重启 Codex 后加载。安装位置、OAuth 授权和验证方法见 [Cloudflare agent setup](docs/cloudflare-agent-setup.md)。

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

第一阶段的 GA4 + Google Ads 店面代码已接入：Nuxt 通过 `@nuxt/scripts` 手动加载 GTM，Shopify Customer Privacy 控制同意状态；页面、列表、商品、确认后的购物车、结账跳转与 newsletter 经过统一脱敏和去重。Shopify 托管结账及 purchase 由 Google & YouTube 官方应用负责，Nuxt 不重复发送购买事件。

生产 GA4 基础采集已通过 GTM 版本 2 上线，并由 Shopify Customer Privacy 显式同意门控；同意前不加载 Google，同意后 page_view、search 与 Newsletter 事件进入 GA4。生产电商仍需核对官方商品 ID 样本，`itemContractVerified=false` 继续阻止电商事件；真实订单、跨域 purchase 与 Google Ads 尚未完成。配置步骤见 [GTM/GA4/Ads](docs/analytics/google-tag-manager.md)、[隐私同意](docs/analytics/google-tag-manager-consent.md)，字段与业务口径见[事件目录](docs/analytics/event-catalog.md)，上线流程见[验收记录](docs/analytics/verification.md)和[运维说明](docs/analytics/operations.md)。

完整范围与数据口径见[设计说明](docs/superpowers/specs/2026-09-11-headless-google-analytics-design.md)，文件清单、分阶段任务、后台配置与验收关卡见[实现计划](docs/superpowers/plans/2026-09-11-headless-google-analytics.md)。正式店面 canonical 固定为 `https://ozero.com`，`www.ozero.com` 仅作为重定向来源；实际 Shopify checkout hostname、绑定与生效情况需在实施时核验。

本次代码范围、验证结果和剩余外部依赖见[实施记录](docs/analytics/implementation-report.md)。

2026-09-22 正式站审计确认初始生产分析关闭、GTM 未发布且 GA4 无数据；同日已修正共享生产环境与 GA4 Enhanced Measurement，将结账事件统一为 `begin_checkout`，部署 Consent 去重并发布 GTM 版本 2。Tag Assistant、GA4 Realtime 和无 Preview 请求均已通过；真实电商订单和 Google Ads 仍待完成，详见 [Google Analytics / Google Ads 部署审计与补齐进度](docs/analytics/deployment-audit-2026-09-22.md)。

GTM 后台工作区配置已发布为版本 2 `2026-09-22 GA4 consent + pageview`；备份、配置源文件、回滚点和剩余联调项见[容器配置交接](docs/analytics/gtm/README.md)。

Google Ads 配置按用户要求暂缓（2026-09-11），后续账户连接、AW ID、标签与转化验收见 [Google Ads 配置待办](docs/tasks/google-ads-setup.md)；当前继续处理 GA4 与 Shopify 隐私配置。


账户中心现已接入站内资料、Shopify 原生邮箱管理入口、地址、订单自助操作及 Shopify 后台嵌入审核。完整执行计划见 [`docs/superpowers/plans/2026-09-10-shopify-account.md`](docs/superpowers/plans/2026-09-10-shopify-account.md)，配置和上线验收见 [`docs/shopify-account.md`](docs/shopify-account.md)，邮件服务见 [`docs/shopify-account-email.md`](docs/shopify-account-email.md)，订单规则见 [`docs/shopify-order-self-service.md`](docs/shopify-order-self-service.md)。应用配置/真实店铺验收尚待部署配置后执行。

账户中心未登录按钮、加载失败时的重试按钮及错误提示框在桌面与移动端均左对齐、按内容适配宽度；长错误信息在模块内换行，样式说明见 [`docs/shopify-account.md`](docs/shopify-account.md#分层与接口)。

退出登录改为异步 POST，修复账户页 `no-referrer` 与原生表单来源校验冲突造成的 403；账户中心和收藏页退出后均返回当前语言首页。Shopify 仍使用固定退出白名单，本站通过短期语言 cookie 完成回跳。流程、配置和上线验收见 [`docs/shopify-logout.md`](docs/shopify-logout.md)。

Shopify 账户中心版本 `ozero-account-20260910` 已上传并通过远端检查，尚未启用；待 HTTPS 部署地址及凭据确认后继续 release 和安装授权。详见 [`docs/shopify-account.md`](docs/shopify-account.md)。

账户中心开发联调已在用户授权的临时 HTTPS 地址启动，使用独立4173构建产物服务，匿名访问与接口权限检查已通过；Resend 单封真实投递测试已通过，Shopify 登录回调和测试客户基础资料、地址、订单的 API 读取已通过；已用规范的 US/CA 数据创建一条测试地址；州全名导致的前端保存失败已定位，国家/州已改为联动下拉并自动提交代码；订单操作和邮箱变更联调仍待测试数据及发送域名。当前地址、启动方式和待补齐配置见 [`docs/shopify-account-development.md`](docs/shopify-account-development.md)。

个人资料页的保存、发送验证码和确认验证码按钮各自显示加载状态；具体行为与联调记录见 [`docs/shopify-account-development.md`](docs/shopify-account-development.md)。

账户地址和订单改地址使用 Nuxt UI `USelect` 国家、州／省联动下拉，支持英文/日文地区名称及原值回显；国家／地区位于姓名和公司之后，后接街道地址、城市、州／省、邮编和电话。数据来源见 [`data/address-regions/README.md`](data/address-regions/README.md)。

账户 HTTPS 联调现用独立构建目录：`node scripts/shopify-account-dev.mjs --build` 后重启同一脚本，避免普通 `.output` 重建中断会话页面。

2026-09-10 临时联调构建已更新至 Shopify 游客查单版本，沿用当前 HTTPS 地址；公网只读查询与隐私响应头复测通过，记录见 [`docs/shopify-account-development.md`](docs/shopify-account-development.md)。

邮箱更改由 Shopify 原生账户 Profile 完成；返回商城会重新核验邮箱并让旧会话失效。旧双验证码接口返回 410，历史撤销数据继续保留。邮件职责、Resend 配置、上线状态与 Plunk 退役条件见 [邮件服务收敛](docs/email-services.md)。

邮箱更改真实联调按用户决定暂缓，等待已购买域名转让完成后恢复；待办记录见 [`docs/shopify-account-development.md`](docs/shopify-account-development.md)。

账户中心真实操作验收请按 [`docs/shopify-account-testing-checklist.md`](docs/shopify-account-testing-checklist.md) 逐项执行，包含当前状态、测试条件、预期结果和记录表。

支付跳转配置：`NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS` 可填写已核实的额外结账/账户域名（逗号分隔、精确主机名，无通配符）；默认仅信任 `NUXT_SHOPIFY_STORE_DOMAIN`。查询或校验失败不会回退为模拟付款。

支付改造已在新的临时 HTTPS 联调地址启动，公网访问和旧支付接口停用检查通过；当前地址及新域名的 Shopify 登录回调配置见 [`docs/shopify-account-development.md`](docs/shopify-account-development.md#支付改造临时联调启动2026-09-10)。

结账域名校验兼容运行时带 `https://` 的店铺配置，避免合法 Shopify 结账被误拒绝为422；额外域名仍要求精确主机名。复现与回归记录见 [`docs/shopify-checkout-payment-testing.md`](docs/shopify-checkout-payment-testing.md#runtime-store-domain-regression-2026-09-10)。

2026-09-11 Shopify 测试付款临时联调完成启动验证后，已按用户要求关闭商城服务和公网隧道，其他问题留到周一处理。此前独立构建、47项结账回归和公网结账准备检查通过；当前店铺为 `ozero-store.myshopify.com`。旧临时链接不再提供本次联调服务，运行、关闭与恢复配置记录见 [`docs/shopify-account-development.md`](docs/shopify-account-development.md#shopify-测试付款联调2026-09-11)。

2026-09-13 已恢复临时联调：<https://let-diff-determine-pie.trycloudflare.com>。独立构建和公网结账准备验证通过；会员登录需更新新域名回调，当前进程及配置见[恢复记录](docs/shopify-account-development.md#恢复联调2026-09-13)。

2026-09-14 临时联调新入口：<https://happened-erp-fleet-tune.trycloudflare.com>。独立构建和公网结账准备检查通过；会员登录仍需修正 Client ID 并同步新域名回调。当前进程、日志及配置见[启动记录](docs/shopify-account-development.md#启动联调2026-09-14)。

Checkout Kit Web 已接入默认分支 `shopify-headless` 的购物车业务，固定使用官方 `4.0.0-alpha.4`。点击一次 Checkout 即打开结账窗口，校验后自动载入 Shopify，完成后关闭并返回 Nuxt 感谢页；已删除中间的测试面板和第二次打开按钮。直接关窗后恢复原 Checkout 按钮，弹窗被拦截则自动回退到当前页面结账。感谢页调试事件默认隐藏，可用 `NUXT_PUBLIC_CHECKOUT_KIT_DEBUG=true` 临时开启；设置 `NUXT_PUBLIC_CHECKOUT_KIT_ENABLED=false` 并重新构建、重启可回退为常规结账。感谢页表示客户端结账完成，付款状态以 Shopify 为准。配置、验证与兼容性限制见 [Kit Web 业务接入文档](docs/shopify-checkout-kit-web.md)。

2026-09-20：游客结账后的 **View order** 改为 OZERO 站内订单详情，自动使用结账回执中的订单 ID 与邮箱进行服务端校验。同一标签页刷新、前进后退可恢复结果；正常关闭标签页后重新打开需要手动查询。人机验证仍保留，状态可主动刷新。边界、浏览器会话恢复限制与验证见 [付款后游客订单会话](docs/guest-order-checkout-session.md)。

2026-09-14 单击结账版本已通过 Playwright CLI 真实页面验证：SDK 版本与启动事件确认、直接关窗恢复、重新结账、拒付后同窗口换卡成功、自动关闭返回感谢页和购物车清空。桌面及移动宽度截图已保存；移动真机及其他支付方式兼容性仍待验收。证据见 [单击 Kit 实测](docs/shopify-checkout-kit-web.md#解锁店铺后的-kit-实测结果)。

取消后重新结账、失败后成功重试已补充 SDK 集成测试，相关4文件28项测试通过。用户随后确认两项真实浏览器测试均通过：取消后购物车保留且可重新结账；拒付后同窗口换卡成功，自动关闭并返回感谢页。步骤和结果见 [Kit Web 测试文档](docs/shopify-checkout-kit-web.md#取消与付款失败重试2026-09-14)。

2026-09-14 后续使用 Playwright CLI 完成 Chrome 桌面及 Pixel 7 移动模拟实测：信用卡拒付、同窗口改卡成功、完成后购物车清空、商城按钮取消通过；Shop Pay 登录页返回通过，成功与拒付由用户后续自测；Google Pay 停滞且取消提示未退出。另记录无头环境直接关窗后状态未恢复和移动商品页溢出。完整矩阵、截图位置与限制见 [CLI 实测报告](docs/shopify-checkout-kit-web.md#playwright-cli-实测2026-09-14)。

会员到货提醒已实现：仅登录会员按商品规格订阅，订阅与发送记录保存在 Shopify，可通过自建 Plunk + SES 发送并接收认证回调；webhook 合并约30秒触发、每两小时补查，支持取消、90天有效期及重复发送防护，不改变营销订阅状态。Shopify 配置版本 `ozero-restock-20260914` 已发布并确认 active。功能与发送本轮继续关闭，后续单独验收 Resend 路径及单 Node 进程部署后再启用。配置、恢复与验收见 [docs/back-in-stock.md](docs/back-in-stock.md)。

自建邮件平台现使用 `marketmail.ozero.com` / `marketmail-api.ozero.com`、悉尼区 Amazon SES、SNS 事件回流、Cloudflare 代理和每日校验备份。SES 已退出沙盒，用户确认唯一一封正式域名测试邮件进入 iCloud 收件箱；此前账户事务邮件和联系表单通知使用 Plunk；当前职责已按 [邮件服务收敛](docs/email-services.md) 转为 Shopify 原生账户与 Resend Contact。营销自动化和到货提醒仍未启用；运行状态与回滚见 [docs/plunk-ses-deployment.md](docs/plunk-ses-deployment.md)。

Plunk 原 `mail-api.ozero.com` 保留独立兼容代理，HTTPS 请求直接转发到新 API 上游，继续支持旧邮件中的跟踪/资源链接及尚未迁移的调用；`.cc` 入口继续向上游发送对应 `marketmail` Host。landing/wiki 仍为 `mail-www.ozero.com` / `mail-docs.ozero.com`。`mail.ozero.com` 不再配置 Plunk 入口，企业邮箱使用 Mailu；部署、资源限制、证书和恢复说明见 [docs/mailu-deployment.md](docs/mailu-deployment.md)。

2026-09-14 17:37（Asia/Shanghai）在线联调已再次启动：<https://lowest-connect-frontier-integration.trycloudflare.com/cart>。当前工作区独立构建、公网13项 HTTP 检查、Kit 配置及资源验证通过，临时购物车已清理；未提交订单或付款。会员登录仍需修正 Client ID 并同步新域名回调。进程、日志和配置见[本次启动记录](docs/shopify-account-development.md#再次启动在线联调2026-09-14)。

2026-09-14 Customer Account Client ID 已删除误附的“未命名模板”，原地址商城已重启生效；公网登录发起接口确认使用修正后的 ID。Shopify 新域名回调白名单及完整登录仍待验证，见[修正记录](docs/shopify-account-development.md#customer-account-client-id-修正2026-09-14)。

2026-09-15 国家切换改为保留 OZERO 视觉的确认弹窗，美国、日本、韩国全部开放选择和结账；修复购物车焦点恢复误报，增加跨窗口同步保护。线上 SSL 请求已定位到 Shopify 隐私横幅域名配置，仍需生产环境变量更新及部署。交互、配置和验证记录见 [国家切换与购物车恢复](docs/country-switcher.md)。

购物车后台刷新已改为静默：刷新状态、错误及重试仅显示在购物车页面或主动打开的购物袋抽屉内，首页不再出现购物车刷新横幅。详见 [国家切换与购物车恢复](docs/country-switcher.md#quiet-background-refresh--follow-up)。

2026-09-18 已调整 `ozero.com` / `www.ozero.com` 的 Cloudflare WAF：保留用户停用的 ASN 规则，移除主站泛化质询和已验证爬虫误拦截，保留明确扫描器拦截；五条表达式均低于 4000 字符，Bot Fight Mode 未改动。验证及回滚见 [海外访问 WAF 调整记录](docs/waf-overseas-access-2026-09-18.md)。

2026-09-16 页脚改为炭灰色，采用左侧邮件订阅、右侧后台导航分栏，手机端支持多组独立折叠。邮箱输入栏聚焦时仅高亮下划线，不显示矩形外框；空邮箱不报错，订阅按钮保持禁用并使用普通光标；Cookie 设置按钮仅在悬停时显示下划线。复用现有 Shopify 订阅流程，保留多语言链接与 Cookie 设置。布局、交互和验收说明见 [炭灰色页脚](docs/footer-design.md)。

页脚社媒入口现由 [`config/social-links.ts`](config/social-links.ts) 统一配置，已接入 Facebook、Instagram 和 TikTok，使用 Vuori 风格的单色图标、44px 点击区域及安全外链属性；三枚品牌 SVG 通过项目内轻量图标集合提供，避免完整 Simple Icons 集合增加 Nitro 构建内存；维护方法和验收要求见 [Footer 社媒链接](docs/footer-social-links.md)。

17TRACK API 已接入游客与会员订单详情：在现有订单身份校验后按需注册 Shopify 运单，并在站内展示多包裹运输轨迹。通过服务端 `NUXT_SEVENTEEN_TRACK_API_KEY` 启用；配置、额度行为、缓存与验收见 [17TRACK 物流追踪](docs/seventeen-track.md)。

17TRACK 可选后台同步已实现：Shopify 发货事件触发运单注册，17TRACK Webhook 触发物流状态回写；支持加密持久化队列、去重、重试、多包裹汇总及测试发货记录白名单。2026-09-22 生产已取消测试白名单，对现有可访问订单及后续订单开放，首轮补扫已完成；历史扫描起点为 2026-09-13，仍受 Shopify 默认最近 60 天的订单访问权限限制。官方测试单号 123456 已通过真实回调、Shopify“运输中”回写及重复推送去重验收。其他环境默认关闭，回调地址、持久化配置与验收记录见 [17TRACK 后台同步](docs/seventeen-track.md#optional-17track--shopify-background-synchronization)。


2026-09-23：VVIP 封面到邀请信的动画已修复，明确前后层级，预加载手套图，并使用动画结束事件完成切换。已增加韩英、桌面/手机、再次体验及减少动态效果的 Playwright CLI 回归脚本，见 [开场动画修复](docs/aramco-vip-preview.md#开场动画修复2026-09-23)。

2026-09-24：VVIP 首页中央区域按参考图重排，采用 Reserved for you 标题、放大金色圆环与 OPEN INVITAION 入口，赛事信息使用 MiSans，第二层移除右上角邀请标记，赛事名称位于中央图标下方，英文标题为 A private / viewing（两行，viewing 使用强调色），手套图注保留 OZERO Golf Glove 产品名并补充 Cabretta Leather Black 及细节说明，购买入口为衬线字体 EXPLORE，独立购买页移除缩略图，主图完整居中，采用左下角细线箭头与柔和淡化过渡切换，支持韩英及手机短屏，活动日期统一为 07 — 11 OCTOBER，详见 [活动页说明](docs/aramco-vip-preview.md)。

2026-09-24：VVIP 购买页接入 TD-005 正式商品，4 个尺码各 US$15.99、初始库存各 40，保留 Unlisted 与 noindex，详见 [正式商品导入记录](docs/aramco-vip-product-import.md)。

VVIP 购买页数量选择器与标签紧邻左对齐，桌面与手机统一使用 35px 间距。
## Contact page

The `/contact` page layout is documented in [docs/contact-page.md](docs/contact-page.md).
