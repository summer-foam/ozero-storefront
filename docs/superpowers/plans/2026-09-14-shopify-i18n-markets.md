# Shopify i18n 与 Markets 完整实现计划

> **For agentic workers:** Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. 用户已于本轮明确授权 `begin`。

**Goal:** 将旧后端时代的国际化适配为 Shopify Headless 三市场入口：美国英语、韩国韩语、日本日语，全部使用 Shopify 返回的 USD 价格。

**Architecture:** Nuxt 路由决定店面上下文；国家、界面 locale、Shopify LanguageCode 独立建模但首期只接受三个固定组合。内容通过 BFF → Shopify → adapter → 稳定前端模型传递。购物车使用 buyerIdentity 国家与查询语言，结账由服务端重新校验。

**Tech Stack:** Nuxt 4、Vue 3、Pinia、Nuxt i18n 10、Shopify Storefront API 2026-07、Vitest。

**Spec:** 本文“业务规则与边界”为实施规范，整合本次对话的方案与八项审查修订。

## 业务规则与边界

| 入口 | 国家 | Nuxt locale / Intl | Shopify language | 币种 |
| --- | --- | --- | --- | --- |
| `/` | US | en / en-US | EN | USD |
| `/ko` | KR | ko / ko-KR | KO | USD |
| `/ja` | JP | ja / ja-JP | JA | USD |

- 根路径始终美国；关闭浏览器语言自动重定向。选择器展示地区和语言，偏好不覆盖显式 URL。
- `enabled` 决定路由是否支持；`listed` 决定公开选择器入口；`checkoutEnabled` 决定服务端是否允许开始结账；`indexable` 决定搜索索引。路由支持与运营开放分开；韩日可直接预览，不代表内容已经审核。预览默认不索引，未审核市场不公开入口、不允许结账。
- 不改变已有中国市场、配送范围、源语言、域名和商品分配；不批量发布未经审核的商品译文。后台已配置三市场 USD 仍须上线前复核。真实收货地址决定 Shopify 最终交易上下文。
- 不把任何返回币种简单改标签成 USD；非 USD、国家不匹配或购物车同步失败时阻止结账。
- 保留当前未提交工作（会员、评价、补货、尺码表、Checkout Kit 等），不启用 Blog，不引入 axios，不提交或发布。
- 保留稳定 product/variant GID 与 handle；翻译仅用于展示。缺翻译可使用源文，市场未发布商品不能回退成美国可售商品。
- 当前工作区含实现依赖的未提交改动；在用户提供的 `shopify-headless` 工作区增量实施，避免从 HEAD 新建工作树遗漏这些功能。不自动提交其他人的改动。

## Task 1：市场与路由基础

**Files:** `config/storefront-markets.ts`, `composables/useStorefrontMarket.ts`, `nuxt.config.ts`, 地区选择器组件、市场切换 composable、相关 config/composable tests。

**接口:** market 增加 `shopifyLanguage`, `listed`, `indexable`；保留 `language` 为 Intl 格式及兼容字段 `checkoutEnabled`。统一上下文解析器接受 US/EN、KR/KO、JP/JA（含对应 locale/Intl 别名），拒绝不支持或不一致组合。

- [x] 扩展 KO，JP 改 USD，停用非首期市场；为发布和回退明确静态配置开关（修改后需重新构建）。
- [x] cacheKey 包含国家、语言、币种及请求参数；三入口独立 SSR 数据。
- [x] 禁用 detectBrowserLanguage；地区选择器保留有效页面，跨市场移除旧分页游标与筛选，不自动重定向根路径。
- [x] 测试三市场映射、错误组合、带 query/hash 路径、默认路径不被 Cookie 覆盖。

## Task 2：界面文案与账户链路

**Files:** `i18n/locales/{en,ja,ko}/*.json`, `scripts/i18n-check.mjs`, auth return-path、contact/account email locale 处理与 tests。

- [x] 补齐韩语 common/commerce/account/content/copy 五个域，保留占位符及 Vue i18n plural 语义。
- [x] 修复检查器对不同复数分支重复占位符的误判，同时继续检测缺少或多出变量。
- [x] auth 安全返回路径统一识别 ko/ja；登录、退出、邮件返回当前 locale；联系表单及其邮件支持 ko。
- [x] 复用现有补货韩语支持，补充 locale 回归用例，不发送真实邮件。
- [x] `pnpm i18n:check` 及针对性 auth/contact 测试通过。

## Task 3：Shopify 内容上下文与内部链接

**Files:** `services/shopify/content.ts`, 内容 BFF/API/composables、`services/adapters/shopify-menu.adapter.ts` 与对应 tests。

- [x] Home、navigation、公告、搜索推荐词、support 内容请求传递统一国家和语言；BFF 缺省仅默认 US/EN，有显式非法参数返回 400。
- [x] 缓存隔离国家与语言；旧市场请求返回时不覆盖新市场状态。
- [x] Shopify `/products/:handle`、集合、页面、政策链接转换项目路由，再添加 locale；覆盖语言前缀、query/hash、本站域名、外链。
- [x] 翻译缺失与上游失败分别处理；实模式接口失败不引入 mock 商品；当前市场不可售引用不能变成源市场商品。
- [x] 测试实际查询变量、混合内外链和失败路径。

## Task 4：商品与规格身份

**Files:** catalog queries/service、Shopify product adapter、产品类型及 `useProductPurchase.ts`（由主协调者负责此文件）、PLP filter adapters 与 tests。

- [x] product/variant GID 为身份；颜色/尺码名称与值的译文不作为业务标识。使用同一国家的源语言与目标语言数据按 variant GID 连接，保留原始筛选值，避免不同市场基线混用。
- [x] 商品详情和购物车规格编辑正确使用稳定身份；展示译文；旧过滤 URL 保持可解析。
- [x] 描述解析不因缺少英文标题而丢弃 HTML；未识别内容完整保留并按已有安全策略渲染。
- [x] 同一商品切市场重校验 variant/库存/数量；旧异步操作不更新新市场；所有购买入口同步后才操作。
- [x] 商品不可售/不存在返回 404；上游失败保留 502/503 与重试语义，避免假 404。
- [x] 以日文/韩文规格和相同 GID 测试选码、加购及市场变化。

## Task 5：购物车 BFF 与结账一致性

**Files:** `server/utils/shopify/cart.ts`, `services/shopify/cart.ts`, `services/adapters/shopify-cart.adapter.ts`, `services/api/shopify-cart.ts`, `types/cart.ts`, cart/checkout server routes、hosted-checkout helper 与 tests。

**接口:** cart 增加 `buyerCountryCode?: string`, `warnings?: Array<{code: string; message: string; target?: string}>`。请求上下文采用 `{country: string, language: string}`；服务层函数在已有参数后增加可选上下文参数。`getShopifyCheckout(cartId, context)` 传递所选市场。

- [x] 每次 cart query/mutation 传入 language；创建和同步使用 buyerIdentity.countryCode；不依赖 country directive 改购物车国家。
- [x] 查询实际买家国家，保留结构化 userErrors/warnings；按 API schema 检查各 mutation 的 warning 支持。
- [x] 服务端同一 cart 的国家同步、写操作和准备结账统一协调；避免只有 checkout 自己加锁。明确当前 Node 部署的锁适用范围，不能把进程内锁描述成跨实例保证。
- [x] checkout 服务端验证市场允许结账、购物车国家、所有费用币种及 session；获取当前语言的新 checkoutUrl，保留原有可信域名校验。
- [x] 过期 cart、商品调整警告、非法组合、非 USD、跨市场并发和会话变化有明确测试。

## Task 6：前端购物车状态与切换

**Files:** `stores/cart.ts`, `composables/useCart.ts`, `composables/useProductPurchase.ts`, `composables/useCartItemActions.ts`, Checkout Kit 调用点、cart UI 与 tests。

- [x] 单一同步责任方；区分 URL 请求市场与 cart 已确认市场；等待已有队列后同步，成功前暂停所有购买写操作与 checkout。
- [x] 对比同步前后行、数量、金额、优惠，展示变化及 Shopify 警告；失败支持重试，不伪装成已回滚远端。
- [x] 所有读写携带上下文；旧响应通过市场/操作代际丢弃；同商品切换也触发校验。
- [x] 多标签页共享 cart 变化通知，不持久化可信的已同步状态；重新聚焦与 checkout 前重新核对。保留单 cart，并发边界须文档说明。
- [x] 切市场关闭旧 Checkout Kit，会话变化/跳转失败保留已有保护；不得复用持久化旧 checkoutUrl 开始结账。
- [x] 测试空/非空购物车、快速切换、写入期间切换、失败重试、同 ID 商品及多标签页失效。

## Task 7：SEO、发布与运营检查

**Files:** `app/app.vue`, `nuxt.config.ts`, `services/shopify/sitemap.ts`, sitemap endpoint、相关 SEO helper/tests、只读 readiness 脚本。

- [x] 为 ko 生成路由与私密页面 Cache-Control/noindex；账户、购物车、结账、认证返回页不可索引。
- [x] canonical/OG/schema 使用当前路由/实际货币；hreflang 与 sitemap 只包含 indexable 市场及实际存在的商品，x-default 指美国对应页面。
- [x] 未开放 KO/JA 默认 noindex，选择器隐藏且服务端拒绝开始结账；预览仍明确显示地区。
- [x] 只读 readiness 检查三个 country/language 的实际 Shopify context 与 USD，不读取或输出秘密；商品翻译 missing/outdated 通过 Admin 运营审核，不能靠字符串相等判断。
- [ ] 上线人工验收：使用运营批准的差异商品检查目录继承和 Headless 发布；本次未改变生产目录，待提供真实差异样本。

## Task 8：验证、完整文档与交付

**Files:** `docs/i18n.md`, `docs/shopify-i18n-testing.md`, `README.md`, 本计划执行记录。

- [x] 先跑基线：`pnpm i18n:check`、`pnpm test`；记录已有失败。
- [x] 每个任务先添加有意义的回归测试，观察失败，再实现；整合后运行 `pnpm i18n:check`、`pnpm test`、`pnpm typecheck`、`pnpm build:dev`。
- [x] 启动本地服务，检查 `/`, `/ko`, `/ja` 的 SSR 文案、商品路由与响应 SEO/缓存；网络和后台可用时执行只读 Shopify readiness。
- [x] 已制定 Hosted Checkout 人工验收矩阵：三国可配送地址、USD、市场商品差异、优惠、地址变更、登录/访客和返回流程；详见验收文档。
- [ ] 上线人工验收：完成上述真实 Checkout、商品译文母语审核及移动端视觉验收，再开放韩日 listed/checkoutEnabled/indexable。真实支付和生产发布未执行。
- [x] 文档解释配置方式、内容维护职责、发布开关、回退需构建、配送范围不等于入口范围及诊断步骤；README 链接到计划和验收文档。

## 文档依据

- [Shopify contextual queries](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/in-context)
- [Shopify multiple languages](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/markets/multiple-languages)
- [Cart buyer identity](https://shopify.dev/docs/api/storefront/2026-07/mutations/cartBuyerIdentityUpdate)
- [Market catalogs and inheritance](https://help.shopify.com/en/manual/markets/customizations/catalogs)
- [Nuxt i18n browser detection](https://i18n.nuxtjs.org/docs/guide/browser-language-detection)
- [Nuxt i18n SEO](https://i18n.nuxtjs.org/docs/guide/seo)

## 执行记录

- 2026-09-14：完整计划落盘。保留已有 dirty 工作区，无提交、无部署；开始基线检查与分工实现。
- 2026-09-14：完成 Task 1–7 的代码与回归测试。初始检查发现 EN/JA 空文案及日语复数占位符重复误判，已修复；整合期间的旧币种/上下文测试断言已按本计划更新。初始并行运行出现超时，不作为干净基线结论。
- 2026-09-14：最终全量测试 232 文件、1341 测试通过，i18n 检查、类型检查及构建通过；Shopify 只读实测确认 US/EN、KR/KO、JP/JA 均返回 USD。
- 2026-09-14：构建产物 SSR 检查发现 robots 模块覆盖手写响应头，已改为同时声明 robots 路由规则，并加入可重复运行的 HTTP 检查脚本。详细结果见 [验收记录](../../shopify-i18n-testing.md)。
- 2026-09-14：追加修复 Markdown 输出的预览 noindex 与私密禁缓存，新增 13 项回归通过，并扩展 HTTP 脚本至 19 项检查；此修复单独验证，不计入前一轮 1341 个全量测试的数字。
- 交付边界：代码与文档已实现；人工上线验收待完成，韩日继续保持预览开关。没有真实支付、发信、商品目录写入、提交或部署。
