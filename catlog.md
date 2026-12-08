# 更改记录

> 以下记录整理自 [`README.md`](README.md)，按标注日期倒序列出；未标注明确日期的记录按原位置保留在后半部分。

## 带日期的变更记录

### 2026-12

- **2026-12-08** CSP `frame-src` 结账源补齐与 Checkout Kit Web 稳定版升级：`server/utils/security/headers.ts` 将校验后的 Shopify 店铺域名、`NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS` 与 `NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN` 同步加入 `Content-Security-Policy-Report-Only` 的 `frame-src`；将 `@shopify/checkout-kit` 从 `4.0.0-alpha.4` 固定升级至 `4.0.1`，适配显式 `ShopifyCheckout.register()` 与稳定版生命周期事件（`start`、`complete`、`close`、`error`、`blocked`），并更新单测与文档。详见 [Kit Web 业务接入文档](docs/shopify-checkout-kit-web.md#2026-12-08-升级至-shopifycheckout-kit401-与-csp-frame-src-补齐)。
- **2026-12-01** Cookie Preferences 改为 opt-out。分析和营销在 Shopify 地区权限允许时默认启用，显式退出立即生效。GPC 禁用出售数据权限，退出分析时清理 host-only 和共享根域的 Shopify 归因 Cookie。同步更新英、日、韩文案和回归测试。详见 [Cookie 设置](docs/cookie-settings.md)。

### 2026-11

- **2026-11-30** GitHub Actions 构建与部署加固：生产模式关闭默认 sourcemap（`nuxt.config.ts` `sourcemap: !isProduction`，待 `codex/sentry-observability` 合并后再按需开启上传），降低 Nitro 构建 OOM 风险；`Dockerfile` 将 `ARG RELEASE_ID` 后移至 `pnpm build` 之后以保留重跑缓存，并将 `PNPM_VERSION` 与 `NUXT_DISABLE_REMOTE_FONT_PROVIDERS` 参数化由工作流透传；`build_image` 与 `deploy` 统一通过 `actions/setup-node` 锁定 `.node-version`；新增 `scripts/deploy/run-python-tests.mjs` 跨平台调用 Python 单元测试并防止通配符展开；加固 `smoke_image` 临时目录权限、早退检测与 SSR 诊断，以及 `deploy` 凭据校验与私钥 CRLF 清理，并补充对齐回归测试。详见 [GitHub Actions 质量检查与部署](docs/github-actions.md)。
- **2026-11-27** 帮助中心 `/help` 正式上线：将原占位页 `app/pages/help.vue` 重构为 OZERO Help & Support 聚合页，串联 `/orders/track`、`/account/orders`、`/size-guide`、`/contact` 快捷自助入口、Shopify `faq_category`/`faq_item` 热门主题预览（`ContentStatus` 容错降级）、四大政策汇总及底部人工客服 CTA；同步补齐 `en`/`ja`/`ko` 三语词典（`content.help`）、可索引 SEO 与 `BreadcrumbList` JSON-LD。详见 [Help & Support 帮助中心](docs/help-center.md)。
- **2026-11-27** Shopify Webhook 投递路径与规范域名兼容修复：`shopify/newsletter/shopify.app.toml` 中 `storefront-sync`（含 12 条 Metaobject 订阅）、`account-orders` 与 `restock` 全部改为绝对 HTTPS URL（`https://ozero.com/api/shopify/webhooks/...`），避免 Shopify 拼接到 `application_url` 子路径导致 404；服务端新增统一 Webhook 店铺域名白名单解析（`server/utils/shopify/webhook-shop.ts`，支持 `NUXT_SHOPIFY_WEBHOOK_SHOP_DOMAIN` 并自动兼容 `NUXT_SEVENTEEN_TRACK_SYNC_WEBHOOK_SHOP_DOMAIN` 与 `NUXT_SHOPIFY_STORE_DOMAIN`），修复改名别名与规范域名 `gv1j1n-cf.myshopify.com` 不一致导致的 401；同步修复 `/blog` 与 `/blog/[slug]` 在 `computed` 内调用 `useRuntimeConfig()` 引起的 SSR `[nuxt] instance unavailable` 异常。详见 [Shopify 动态 USD 市场与实时同步说明](docs/shopify-markets-realtime-sync.md)。
- **2026-11-26** 动态 USD 市场、统一服务端标签缓存与实时同步已完成：基于 Storefront API `localization` 动态加载并严格过滤 Shopify `USD` 市场（未配置/故障时安全降级静态 `US`/`JP`/`KR`），将收货国家（`ozero_country` Cookie）与 `@nuxtjs/i18n` 界面语言（`en`/`ja`/`ko`）解耦并保持全链路 USD 强校验；新建统一 Nitro 标签缓存（`storefront-cache`）接入全部 Shopify 公开读接口并防击穿；新增 `/api/shopify/webhooks/storefront-sync`（HMAC-SHA256、事件去重、突发合并）实时失效服务端标签并联动 Cloudflare CDN 边缘刷新（支持由 `NUXT_PUBLIC_SITE_URL` 自动发现 Zone ID）。详见 [Shopify 动态 USD 市场与实时同步说明](docs/shopify-markets-realtime-sync.md)。
- **2026-11-26** 转化与体验深度整合已完成：搜索抽屉接入 Shopify `predictiveSearch` 实时联想（联想词/商品/合集/文章、防抖取消与键盘导航、私密商品过滤）；购物车动态运费打通 Admin `deliveryProfiles` 服务端自动联动、支持配送方式预选回写（`cartSelectedDeliveryOptionsUpdate`）、多币种兼容及登录用户默认地址一键填充；结账完成页 `/checkout/complete` 接入服务端 Admin API 订单归属与财务状态核验，签发 30 分钟 HttpOnly 签名回执 Cookie 并展示脱敏订单明细；分析层基于 `@shopify/hydrogen-react` 纯 JS 分析子模块接入 Shopify 原生上报与 `_shopify_y`/`_shopify_s` + `X-Shopify-UniqueToken`/`X-Shopify-VisitToken` 全链路归因。详见 [Shopify 转化与体验深度整合说明](docs/shopify-conversion-experience.md)。
- **2026-11-26** 运营可控性已全面接入 Shopify：购物车预计运费与免邮门槛通过 Admin API `deliveryProfiles` 自动同步（支持美国包邮，Shopify App `ozero-8` 已通过 CLI 发布 `read_shipping` 权限）；顶栏主导航恢复读取 Shopify `main-menu`（桌面最多展示 6 项并做防溢出兜底）；合集与已发布文章纳入动态 Sitemap，`/collections/[slug]` 不再依赖前端白名单；页脚社媒链接与 Newsletter 优惠接入 Metaobject（`social_link` / `newsletter_promotion`）；博客接入 Shopify Blog/Articles（有发布文章自动显示，0 篇自动隐藏）。配置、权限确认与验证见 [Shopify 运营可控性整合说明](docs/shopify-operational-controllability.md)。

### 2026-10

- **2026-10-28** 活动邀请页的 **Explore the Shop** 在当前窗口打开用户提供的[微信小店直链](https://store.weixin.qq.com/shop/a/Y6jsJI9MtnvhZYk)，图片页保留备用。说明见 [微信小店直链](docs/aramco-vip-preview.md#2026-10-28-微信小店直链)。
- **2026-10-20** PDP 已增加独立详情描述图区，画廊按颜色主图关联筛选；尺寸、功能和材质说明图通过 Shopify `custom.detail_images` 维护，旧颜色素材可通过隐藏列表保留原文件。2026-10-20 已完成实际店铺分类及 1008、2415 的变体主图补齐，页面变化需部署本次代码后生效。维护方法与验证边界见 [PDP 图片分类](docs/shopify-product-media.md)。

### 2026-09

- **2026-09-28—29** 已将核心商品表格与图片上架至 Shopify：新增 12 款、92 个 SKU、277 张商品图片，开启库存追踪并将初始库存设为 0，供领星 ERP 按 SKU 同步；48 款带测试标签的商品已删除，原有 TD-005 保留。12 款商品已按用途和适用人群匹配店铺原有 7 个合集，空的 Ski Gloves 合集及对应前端分类已删除。资料纠错、款号对应、分类映射、商品 ID 与验收记录见 [Shopify 核心商品上架记录](docs/shopify-core-product-upload-2026-09-29.md)。
- **2026-09-28** 活动页已按 `design/ozero-aramco-invitation.html` 重做开场：保留参考稿的 Logo、赛事标题、数字进度及淡出顺序，正常播放时长调整为约 5 秒；邀请内容页和独立购买页统一采用浅灰底色、赛事细线、标题层级与苔绿购买入口。购买页尺码选择旁复用全站 Size Chart，可查看 22–25 码对应的尺码表；现有商品选择与购物袋流程继续沿用。设计及持卡资格说明见 [活动页说明](docs/aramco-vip-preview.md#2026-09-28-参考开场与第二页重做)。
- **2026-09-28** 活动页当前材质展示文案已改回 Microfiber，与 Shopify 商品 TD-005 的标题和资料一致；仅调整前端展示，商品数据未修改，详见 [活动页说明](docs/aramco-vip-preview.md#2026-09-28-材质展示文案)。
- **2026-09-27** Newsletter 折扣弹窗在代码中通过 `config/newsletter-offer.ts` 的 `NEWSLETTER_PROMOTION_ENABLED = false` 暂时停用；页脚邮件订阅保留，新订阅不再添加欢迎优惠标签；移动端双击放大在部署后禁用，保留双指缩放。`WELCOME15`（原 2026-09-15 首单分组规则为历史配置）和测试码 `OZEROTEST15` 同日在 Shopify 停用。详见 [Newsletter 优惠停用](docs/newsletter-promotion-disabled.md) 与 [优惠码测试](docs/shopify-cart-discounts-testing.md)。
- **2026-09-24** VVIP 首页中央区域按参考图重排，采用 Reserved for you 标题、放大金色圆环与 OPEN INVITAION 入口，赛事信息使用 MiSans，第二层移除右上角邀请标记，赛事名称位于中央图标下方，英文标题为 A private / viewing（两行，viewing 使用强调色），手套图注保留 OZERO Golf Glove 产品名并补充 Cabretta Leather Black 及细节说明，购买入口为衬线字体 EXPLORE，独立购买页移除缩略图，主图完整居中，采用左下角细线箭头与柔和淡化过渡切换，支持韩英及手机短屏，活动日期统一为 07 — 11 OCTOBER，详见 [活动页说明](docs/aramco-vip-preview.md)。
- **2026-09-24** VVIP 购买页接入 TD-005 正式商品，4 个尺码各 US$15.99、初始库存各 40，保留 Unlisted 与 noindex，详见 [正式商品导入记录](docs/aramco-vip-product-import.md)。
- **2026-09-23** VVIP 封面到邀请信的动画已修复，明确前后层级，预加载手套图，并使用动画结束事件完成切换。已增加韩英、桌面/手机、再次体验及减少动态效果的 Playwright CLI 回归脚本，见 [开场动画修复](docs/aramco-vip-preview.md#开场动画修复2026-09-23)。
- **2026-09-22** 正式站 GA4 审计确认初始生产分析关闭、GTM 未发布且 GA4 无数据；同日修正共享生产环境与 GA4 Enhanced Measurement，将结账事件统一为 `begin_checkout`，部署 Consent 去重并发布 GTM 版本 2（`2026-09-22 GA4 consent + pageview`）。Tag Assistant、GA4 Realtime 和无 Preview 请求均已通过；真实电商订单和 Google Ads 仍待完成，详见 [Google Analytics / Google Ads 部署审计与补齐进度](docs/analytics/deployment-audit-2026-09-22.md) 与 [容器配置交接](docs/analytics/gtm/README.md)。
- **2026-09-22** 17TRACK 可选后台同步生产已取消测试白名单，对现有可访问订单及后续订单开放，首轮补扫已完成；历史扫描起点为 2026-09-13，仍受 Shopify 默认最近 60 天的订单访问权限限制。官方测试单号 123456 已通过真实回调、Shopify“运输中”回写及重复推送去重验收。详见 [17TRACK 后台同步](docs/seventeen-track.md#optional-17track--shopify-background-synchronization)。
- **2026-09-21** 邮件收敛已上线（`a9f9dc6`）：Shopify 负责认证、原生邮箱换绑和订单通知，营销继续使用 Flow + Messaging；Contact 已切换到 Resend `updates.ozero.com`。验收与回滚见 [邮件服务收敛记录](docs/email-services.md)。Plunk 暂保留回滚，Mailu 和共用 SES 保留，到货提醒继续关闭。
- **2026-09-20** 游客结账后的 **View order** 改为 OZERO 站内订单详情，自动使用结账回执中的订单 ID 与邮箱进行服务端校验。同一标签页刷新、前进后退可恢复结果；正常关闭标签页后重新打开需要手动查询。人机验证仍保留，状态可主动刷新。详见 [付款后游客订单会话](docs/guest-order-checkout-session.md)。
- **2026-09-18** 商城与 Plunk 已迁移到 `.com`，Shopify 应用新版本已发布，旧商城及 www 已跳转到正式域名。Plunk 后台使用 `marketmail.ozero.com`，API 使用 `marketmail-api.ozero.com`；`mail.ozero.com` 留给企业邮箱（见 [Mailu 运维文档](docs/mailu-deployment.md)）。SES 转生产已获批，模拟器与真实 iCloud 收件箱验收通过；2026-09-21 起邮箱换绑改由 Shopify 原生账户处理，Contact 切换为 Resend `notify@updates.ozero.com`。原 `.com` 迁移验证与回滚信息见 [2026-09-18 域名迁移记录](docs/domain-migration-2026-09-18.md)。
- **2026-09-18** 已调整 `ozero.com` / `www.ozero.com` 的 Cloudflare WAF：保留用户停用的 ASN 规则，移除主站泛化质询和已验证爬虫误拦截，保留明确扫描器拦截；五条表达式均低于 4000 字符，Bot Fight Mode 未改动。验证及回滚见 [海外访问 WAF 调整记录](docs/waf-overseas-access-2026-09-18.md)。
- **2026-09-18** 联系表单和游客查单复用已创建的 Managed Turnstile widget，在 `ozero.cc` 部署启用，缺失和伪造 token 的接口拦截及普通 Chrome 真实前端挑战已验证，真实 token 的接口放行与重放验收待完成；本地代码另移除额外“重试”按钮（未发布）。详见 [Managed Turnstile 接入](docs/turnstile-managed-setup.md)。
- **2026-09-18** 登录/注册发起与 Newsletter 具备独立的 Invisible Turnstile 验证链路，Nuxt 隐私页补充英、日、韩 Turnstile 披露；管理员修正 Dashboard 的 Widget Mode 为 Invisible 后，登录页加载及触发挑战时控件高度均为 0；真实登录接口放行与重放验收待完成。详见 [Invisible Turnstile 接入](docs/turnstile-invisible-setup.md)。
- **2026-09-16** 页脚改为炭灰色，采用左侧邮件订阅、右侧后台导航分栏，手机端支持多组独立折叠。邮箱输入栏聚焦时仅高亮下划线，不显示矩形外框；空邮箱不报错，订阅按钮保持禁用并使用普通光标；Cookie 设置按钮仅在悬停时显示下划线。详见 [炭灰色页脚](docs/footer-design.md)。
- **2026-09-15** 测试站已部署：[https://ozero.cc](https://ozero.cc)。[GitHub Actions 运行 34947878659](https://github.com/summer-foam/ozero-storefront/actions/runs/34947878659) attempt 6 全部成功，部署提交 `8af9fd2`；公网页面、商品 API、静态资源、登录发起、临时购物车、结账地址准备、页面 noindex 与 robots 禁抓取均验收通过。详见 [部署指南第 13 节](docs/digitalocean-deployment.md#13-服务器现场记录2026-09-15)。
- **2026-09-15** `ozero.cc` 结账复测通过：定位初次窗口自动关闭原因为 Shopify 店铺密码保护；关闭保护并开启支付测试模式后，Playwright CLI 验证打开结账、关窗重试、官方测试卡付款、真实 `ec.complete / completed`、窗口自动关闭、返回感谢页及购物车清空均通过（测试订单 `LZJIF8JYV`，总额 USD39.00）。详见 [ozero.cc 测试付款复测](docs/shopify-checkout-kit-web.md#ozerocc-测试付款复测2026-09-15)。
- **2026-09-15** 国家切换改为保留 OZERO 视觉的确认弹窗，美国、日本、韩国全部开放选择和结账；修复购物车焦点恢复误报，增加跨窗口同步保护；线上 SSL 请求定位到 Shopify 隐私横幅域名配置。详见 [国家切换与购物车恢复](docs/country-switcher.md)。
- **2026-09-15** 购物车支持固定运费与可选的 Shopify 动态地址报价（`NUXT_PUBLIC_SHIPPING_MODE=fixed|dynamic`，默认固定 **US$10／单**）；已将 Shopify 现有配送区域统一为标准配送 USD 10，仅关闭免邮公告并移除其前端默认文案，其他公告保留。详见 [购物车运费与免邮进度](docs/cart-shipping.md)。
- **2026-09-14** Customer Account Client ID 已删除误附的“未命名模板”，原地址商城重启生效；公网登录发起接口确认使用修正后的 ID。详见 [修正记录](docs/shopify-account-development.md#customer-account-client-id-修正2026-09-14)。
- **2026-09-14** 17:37（Asia/Shanghai）在线联调再次启动（`<https://lowest-connect-frontier-integration.trycloudflare.com/cart>`）：独立构建、公网 13 项 HTTP 检查、Kit 配置及资源验证通过，临时购物车已清理。详见 [本次启动记录](docs/shopify-account-development.md#再次启动在线联调2026-09-14)。
- **2026-09-14** 会员到货提醒已实现：仅登录会员按商品规格订阅，支持 webhook 合并触发、每两小时补查、取消、90 天有效期及防重复发送；Shopify 配置版本 `ozero-restock-20260914` 已发布并确认 active，功能与发送本轮继续关闭。详见 [docs/back-in-stock.md](docs/back-in-stock.md)。
- **2026-09-14** 使用 Playwright CLI 完成 Chrome 桌面及 Pixel 7 移动模拟实测：信用卡拒付、同窗口改卡成功、完成后购物车清空、商城按钮取消及 Shop Pay 登录页返回通过；记录 Google Pay 停滞、无头直接关窗状态未恢复和移动商品页溢出。详见 [CLI 实测报告](docs/shopify-checkout-kit-web.md#playwright-cli-实测2026-09-14)。
- **2026-09-14** 取消后重新结账、失败后成功重试补充 SDK 集成测试（4 文件 28 项通过），用户随后确认两项真实浏览器测试均通过。详见 [Kit Web 测试文档](docs/shopify-checkout-kit-web.md#取消与付款失败重试2026-09-14)。
- **2026-09-14** 单击结账版本通过 Playwright CLI 真实页面验证（SDK 版本与启动事件、关窗恢复、重新结账、拒付换卡、自动关闭返回感谢页、购物车清空）。详见 [单击 Kit 实测](docs/shopify-checkout-kit-web.md#解锁店铺后的-kit-实测结果)。
- **2026-09-14** 临时联调新入口启动（`<https://happened-erp-fleet-tune.trycloudflare.com>`），独立构建和公网结账准备检查通过。详见 [启动记录](docs/shopify-account-development.md#启动联调2026-09-14)。
- **2026-09-13** 恢复临时联调（`<https://let-diff-determine-pie.trycloudflare.com>`），独立构建和公网结账准备验证通过。详见 [恢复记录](docs/shopify-account-development.md#恢复联调2026-09-13)。
- **2026-09-11** Shopify 测试付款临时联调完成启动验证（独立构建、47 项结账回归和公网结账准备检查通过，店铺 `ozero-store.myshopify.com`）后，按用户要求关闭商城服务和公网隧道。详见 [Shopify 测试付款联调](docs/shopify-account-development.md#shopify-测试付款联调2026-09-11)。
- **2026-09-11** Google Ads 配置按用户要求暂缓，后续待办见 [Google Ads 配置待办](docs/tasks/google-ads-setup.md)。
- **2026-09-10** 结账域名校验兼容运行时带 `https://` 的店铺配置，避免合法 Shopify 结账被误拒绝为 422。详见 [runtime-store-domain-regression-2026-09-10](docs/shopify-checkout-payment-testing.md#runtime-store-domain-regression-2026-09-10)。
- **2026-09-10** 支付改造在新的临时 HTTPS 联调地址启动，公网访问和旧支付接口停用检查通过。详见 [支付改造临时联调启动](docs/shopify-account-development.md#支付改造临时联调启动2026-09-10)。
- **2026-09-10** 临时联调构建更新至 Shopify 游客查单版本，公网只读查询与隐私响应头复测通过。详见 [docs/shopify-account-development.md](docs/shopify-account-development.md)。
- **2026-09-10** Shopify 账户中心版本 `ozero-account-20260910` 已上传并通过远端检查（尚未启用）。详见 [docs/shopify-account.md](docs/shopify-account.md)。
- **2026-09-10** 已验证店铺安装授予 `read_orders`，新令牌可查询订单；真实订单与包裹展示待最近 60 天的测试订单验收。

### 2026-08

- **2026-08-24** 完成 ESLint 与关键业务链路人工审查，记录见 [docs/eslint-code-review-2026-08-24.md](docs/eslint-code-review-2026-08-24.md)。

---

## 未标注明确日期的变更记录

### 来自 README 顶部记录

- `/sitemap.xml` 直接输出包含多语言链接的 XML，避免 AI 发现模块内部抓取重定向时误报 Sitemap 无效或不存在；商品源、hreflang 和排除规则继续沿用。配置与验证见 [Shopify 商品 Sitemap](docs/shopify-product-sitemap.md)。
- 物流后台同步警告现按失败阶段和安全原因分类，保留重试及未知写入核对机制；API 域名继续使用 `shop.ozero.com`。诊断方式及服务器端口转发故障说明见 [17TRACK 后台同步运维](docs/seventeen-track.md#unknown-outcomes-monitoring-and-rollback)。
- 顶栏分类固定为 **Sport、Winter、Work、Beanie & Scarf**，桌面和手机菜单使用相同顺序；分类路由与数据来源见 [顶栏主导航](docs/app-header-navigation.md)。
- Aramco Shenzhen Championship VVIP 邀请页及独立购买页已恢复到当前分支：`/private/aramco-korea`、`/private/aramco-korea/boutique`。活动文案为简体中文，保留 OZERO、Aramco、Shenzhen 等专名；旧韩文及日文链接自动跳转至无语言前缀的活动地址；支持自动开场动画和 Shopify 商品购买，页面禁止索引。详见 [活动页说明](docs/aramco-vip-preview.md)。
- 用户中心现已统一校验登录状态：游客点击顶栏账户入口或直接访问账户子页面先进入当前语言登录页，登录后返回原目标；登录页新增默认不勾选的“记住登录 7 天”；新 OAuth 登录添加重新验证请求。详见 [用户中心登录跳转](docs/account-login-routing.md)。
- 首次访问或清除本站 Cookie 后，所有地区访客展示 Cookie 横幅，授权由 Shopify Customer Privacy API 持久化，统计和营销采用显式 opt-in；页脚 **Cookie settings** 使用独立偏好面板。详见 [Cookie 设置](docs/cookie-settings.md)。
- 商品详情页已恢复适配现有商品图的单张主图轮播（桌面缩略图、手机圆点、深色全屏预览），主图和缩略图采用等比完整显示；颜色选项使用纯色圆点实现，优先读取 Shopify 色值，缺失时按中英文原始颜色名称映射（见 [颜色显示规则](docs/pdp-vuori-replica.md#颜色显示规则)）。详见 [商品图册轮播](docs/product-gallery-carousel.md) 与 [PDP 复刻说明](docs/pdp-vuori-replica.md)。
- Codex 已接入 Agent Toolkit for AWS，使用 `BML-Ozero` profile 和项目区域 `ap-southeast-2`。详见 [Agent Toolkit for AWS 配置](docs/agent-toolkit-for-aws.md)。
- 首页主视觉下方的信任信息栏已暂时隐藏，恢复方式见 [首页信任信息显隐](docs/home-trust-visibility.md)。
- 首页 Best Sellers 和 New Arrivals 商品图采用等比完整显示，取消悬停放大，保留颜色切图和悬停替换图效果，见 [首页商品图显示](docs/home-category-images.md#首页商品图显示)。
- 分类 PLP、Best Sellers 和 New Arrivals 列表页同步采用完整商品图显示，主图与悬停替换图均不裁切、不放大，见 [PLP 商品图片显示](docs/collection-plp.md#商品图片显示)。
- PDP 的 You May Also Like 推荐商品图及颜色替换图采用等比完整显示，保留规格选择和快速加购，见 [商品图册说明](docs/product-gallery-carousel.md#设计取舍)。
- 商品页 **Size Chart** 弹窗和独立 **[Size Guide](docs/size-guide.md)** 页面（`/size-guide`）共用 Shopify Metaobject `ozero_size_guide_row` 中的儿童／女款／男款尺码表，支持公制与英制切换；关闭按钮修复为桌面／手机右上角定位并补充回归脚本。
- Blog 暂时关闭：隐藏全站博客入口、首页文章区和 PDP 故事区块，博客列表及文章地址返回 404。恢复开关与验证方式见 [Blog 暂时隐藏](docs/blog-visibility.md)。
- 搜索框热门词已接入 Shopify 商店字段 `custom.popular_search_terms`，后台维护有序英文词表，搜索抽屉和搜索页同步展示。详见 [Shopify 热门搜索词](docs/shopify-search-terms.md)。
- 购物车支持 **Save for later** 保存到现有 Wishlist 后移出购物车，以及在弹窗内修改颜色／尺码、保留数量并同步 Shopify 价格。详见 [购物车收藏与修改规格](docs/shopify-cart-item-actions.md)。
- 购物车现已接入 Shopify 优惠码应用与移除，同步远端优惠状态、实际金额及结账前购物车更新。详见 [购物车优惠码](docs/shopify-cart-discounts.md) 与 [优惠码测试](docs/shopify-cart-discounts-testing.md)。
- 购物车窗口焦点同步采用五分钟新鲜度阈值：短暂切换窗口不请求，过期后后台静默读取，失败不显示全局错误。详见 [购物车窗口焦点静默同步](docs/cart-focus-sync.md)。
- Cart 页在移动端将 Summary、优惠码和 Checkout 提前到推荐商品之前；优惠码采用可折叠行内输入，推荐商品采用横向滑动卡片轨道；桌面端推荐卡片与收藏页卡片统一纵向 Flex 列与贴底按钮对齐。详见 [Cart 移动端结账与推荐商品布局](docs/cart-recommendations-mobile.md)。
- Tarbo runtime 已移除，当前分支以 **Shopify Headless** 提供商品、购物车、结账和账户能力，评价使用 Judge.me，联系表单使用服务端邮件通道。详见 [Tarbo runtime 清理](docs/tarbo-runtime-cleanup.md)。
- 会员附属功能已补齐：`/account/history` 跨设备同步最近 50 件浏览商品，支持删除和清空；`/account/reviews` 查看本人 Judge.me 评价及状态，并从本人已付款订单提交评价（含持久化防重复保护）。详见 [会员浏览记录与我的评价](docs/shopify-member-extras.md)。

### 来自 README 正文穿插记录

- Analytics 页面完成回调已加入测试环境清理期间的生命周期保护，避免 `requestAnimationFrame` 或 DOM 消失后产生未处理异常。详见 [Analytics 测试清理竞态修复](docs/analytics/test-lifecycle-fix.md)。
- Turnstile 的 `refresh-timeout` 仅在 Managed 模式传入，避免 Invisible 控件出现参数被忽略的控制台警告。详见 [Invisible Turnstile 接入](docs/turnstile-invisible-setup.md#控制台-refresh-timeout-警告)。
- 分类页已补齐 Shopify 规格筛选链路，恢复 Color（Black / Sand / Navy）和 Size（S / M / L）选项、色块与 URL，支持组合价格/可售状态筛选、三种排序和游标分页。详见 [docs/shopify-collection-filters.md](docs/shopify-collection-filters.md)。
- About、FAQ 和配送、退换货、隐私、服务条款四个政策页已接入 Shopify（上传原有英文示例，政策读取 Shopify「设置 → 政策」）。详见 [docs/shopify-support-content.md](docs/shopify-support-content.md)。
- 首页 Shop by Category 的冬季手套、运动手套、工作手套及帽子围巾四张 AI 产品配图已上传至 Shopify 并设为对应 Collection 图片，缺图时回退本地素材。详见 [docs/home-category-images.md](docs/home-category-images.md)。
- 购物车页面与侧边购物车改用 PDP 同款加减数量交互并适配紧凑样式，详见 [docs/cart-quantity-selector.md](docs/cart-quantity-selector.md)。
- 首页 Hero 轮播圆点调整至底部水平居中，详见 [docs/hero-pagination-position.md](docs/hero-pagination-position.md)。
- 首页 Hero 的 EXPLORE ALL 按钮通过模板注释隐藏，恢复方式见 [docs/hero-secondary-cta.md](docs/hero-secondary-cta.md)。
- PDP Shopify 加购加入提交锁、相同请求去重、串行加购和桌面/移动端失败反馈；修正 Cart `?key` / CartLine `?cart` 完整 ID 校验。详见 [docs/pdp-cart-reliability.md](docs/pdp-cart-reliability.md)。
- Shopify 登录与收藏已接入：游客本机保存收藏，登录后自动合并到 Shopify 客户收藏；登录携带 `login_hint` 跳转 Shopify 验证并返回建会话。详见 [docs/shopify-wishlist.md](docs/shopify-wishlist.md)。

### 来自 README 底部历史记录

- 第一阶段 GA4 + Google Ads 店面代码已接入：通过 `@nuxt/scripts` 手动加载 GTM，Shopify Customer Privacy 控制同意状态；生产 GA4 基础采集已通过 GTM 版本 2 上线，电商事件待核对官方商品 ID 样本。详见 [GTM/GA4/Ads](docs/analytics/google-tag-manager.md)、[隐私同意](docs/analytics/google-tag-manager-consent.md)、[事件目录](docs/analytics/event-catalog.md)、[验收记录](docs/analytics/verification.md)、[运维说明](docs/analytics/operations.md)、[设计说明](docs/superpowers/specs/2026-09-11-headless-google-analytics-design.md)、[实现计划](docs/superpowers/plans/2026-09-11-headless-google-analytics.md) 与 [实施记录](docs/analytics/implementation-report.md)。
- 账户中心接入站内资料、Shopify 原生邮箱管理入口、地址、订单自助操作及 Shopify 后台嵌入审核。详见 [执行计划](docs/superpowers/plans/2026-09-10-shopify-account.md)、[docs/shopify-account.md](docs/shopify-account.md)、[docs/shopify-account-email.md](docs/shopify-account-email.md)、[docs/shopify-order-self-service.md](docs/shopify-order-self-service.md) 与 [验收清单](docs/shopify-account-testing-checklist.md)。
- 账户中心未登录按钮、加载失败重试按钮及错误提示框在桌面与移动端均左对齐、按内容适配宽度，长错误信息模块内换行。详见 [docs/shopify-account.md](docs/shopify-account.md#分层与接口)。
- 退出登录改为异步 POST，修复账户页 `no-referrer` 与原生表单来源校验冲突导致的 403；账户中心和收藏页退出后均返回当前语言首页。详见 [docs/shopify-logout.md](docs/shopify-logout.md)。
- 账户中心开发联调启动（独立 4173 构建产物），Resend 单封投递与 Shopify 资料/地址/订单 API 读取通过；定位州全名保存失败并将国家/州改为联动下拉。详见 [docs/shopify-account-development.md](docs/shopify-account-development.md)。
- 个人资料页的保存、发送验证码和确认验证码按钮各自显示加载状态。详见 [docs/shopify-account-development.md](docs/shopify-account-development.md)。
- 账户地址和订单改地址使用 Nuxt UI `USelect` 国家、州／省联动下拉，支持英文/日文地区名称及原值回显。数据来源见 [data/address-regions/README.md](data/address-regions/README.md)。
- 账户 HTTPS 联调改用独立构建目录：`node scripts/shopify-account-dev.mjs --build` 后重启同一脚本，避免普通 `.output` 重建中断会话页面。
- 邮箱更改改为由 Shopify 原生账户 Profile 完成，返回商城重新核验邮箱并让旧会话失效；旧双验证码接口返回 410。真实联调暂缓，待域名转让完成。详见 [邮件服务收敛](docs/email-services.md) 与 [docs/shopify-account-development.md](docs/shopify-account-development.md)。
- 支付跳转配置新增 `NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS`（逗号分隔精确主机名），默认仅信任 `NUXT_SHOPIFY_STORE_DOMAIN`。
- Checkout Kit Web（`4.0.0-alpha.4`）接入 `shopify-headless` 购物车业务：单击 Checkout 打开结账窗口，完成后自动关闭并返回 Nuxt 感谢页，弹窗拦截自动回退常规结账，支持 `NUXT_PUBLIC_CHECKOUT_KIT_ENABLED=false` 回退。详见 [Kit Web 业务接入文档](docs/shopify-checkout-kit-web.md)。
- 自建邮件平台使用 `marketmail.ozero.com` / `marketmail-api.ozero.com`、悉尼区 Amazon SES、SNS 事件回流、Cloudflare 代理和每日校验备份；SES 已退出沙盒。详见 [docs/plunk-ses-deployment.md](docs/plunk-ses-deployment.md)。
- Plunk 原 `mail-api.ozero.com` 保留独立兼容代理；`mail.ozero.com` 不再配置 Plunk 入口，企业邮箱改用 Mailu。详见 [docs/mailu-deployment.md](docs/mailu-deployment.md)。
- 购物车后台刷新改为静默：刷新状态、错误及重试仅显示在购物车页面或主动打开的购物袋抽屉内，首页不再出现购物车刷新横幅。详见 [国家切换与购物车恢复](docs/country-switcher.md#quiet-background-refresh--follow-up)。
- 页脚社媒入口改为由 [`config/social-links.ts`](config/social-links.ts) 统一配置（Facebook、Instagram、TikTok），三枚品牌 SVG 通过项目内轻量图标集合提供。详见 [Footer 社媒链接](docs/footer-social-links.md)。
- 17TRACK API 接入游客与会员订单详情，在订单身份校验后按需注册 Shopify 运单并展示多包裹运输轨迹。详见 [17TRACK 物流追踪](docs/seventeen-track.md)。
- VVIP 购买页数量选择器与标签紧邻左对齐，桌面与手机统一使用 35px 间距。
