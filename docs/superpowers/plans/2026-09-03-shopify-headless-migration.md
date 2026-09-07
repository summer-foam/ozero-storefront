# Shopify Headless Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 OZERO 从 Tarbo 后端迁移为以 Shopify 为唯一 Commerce backend 的 Nuxt 4 Headless storefront，并通过 Shopify Hosted Checkout 使用 Stripe 默认币种结算。

**Architecture:** Nuxt 页面和组件继续消费 `types/` 稳定模型；新的 `commerce provider` 通过 Nuxt server BFF 调用 Shopify Storefront API、Customer Account API 和受限的 Admin API/Webhooks。购物车由 Shopify Cart API 管理，Checkout 使用 Shopify `checkoutUrl`，Stripe 仅作为 Shopify 支付配置使用。

**Tech Stack:** Nuxt 4, Vue 3, TypeScript, Pinia, Nuxt `$fetch`, Shopify Storefront GraphQL API, Shopify Customer Account API, Shopify Admin GraphQL API, Shopify Hosted Checkout, Stripe configured as Shopify third-party provider, Vitest, MSW.

**Spec:** `docs/shopify-headless-migration.md`

## Global Constraints

- Shopify 是新分支唯一 Commerce backend；不实现 Tarbo/Shopify 双写、双读或 runtime fallback。
- Nuxt 继续负责 storefront UI、SSR、SEO、路由和静态翻译。
- Stripe 通过 Shopify Hosted Checkout 使用；Nuxt 不直接创建生产 PaymentIntent。
- 结算统一使用 Shopify 店铺默认币种；页面展示币种与结算币种可以不同。
- Storefront private token、Customer Account refresh token 和 Admin token 只能放服务端配置。
- 页面和组件不得读取 Shopify GraphQL 原始结构；所有数据必须经过 adapter 映射到 `types/`。
- 不在本次迁移中实现订阅、批发、分销或复杂促销引擎。
- 不删除旧 `main` 分支或 Git 历史；Tarbo runtime 文件在新分支的清理阶段统一移除。
- 每个任务完成后运行对应的单元测试；合并前必须通过 `pnpm lint`、`pnpm typecheck`、`pnpm test` 和 `pnpm build:dev`。

## File Map

- Create `services/shopify/`: Shopify GraphQL client、queries、mutations 和 provider 接口。
- Create `server/utils/shopify/`: 服务端 token、请求、OAuth、Webhook 和错误处理。
- Create `server/api/shopify/`: 仅暴露给 storefront 的同源 BFF route。
- Modify `types/`: 保留前端稳定模型，补充 Shopify 需要的 cart、market、customer 和 checkout 字段。
- Modify `composables/`: 将 Tarbo service 调用替换为 commerce provider 调用。
- Modify `stores/cart.ts`, `stores/auth.ts`: 分别改为 Shopify Cart ID 状态和 Customer Account session 状态。
- Modify `config/storefront-markets.ts`, `composables/useStorefrontMarket.ts`: 拆分语言、国家、市场和币种。
- Modify `app/pages/checkout.vue`, `app/pages/payment/*`: 改为 Hosted Checkout bridge 和 Shopify 订单结果处理。
- Modify `nuxt.config.ts`, `.env.*.example`: 删除 Tarbo endpoint，加入 Shopify server-only 配置。
- Delete during cleanup: `server/api/tarbo/`, `server/utils/tarbo-proxy.ts`、Tarbo API wrappers、Tarbo-only MSW contract handlers 和 Tarbo-only docs。

### Task 1: Shopify 商店与环境契约

**Progress:** 已完成 Shopify server-only 环境变量模板、Nuxt private runtime config 和默认币种读取；生产店铺、Headless channel、Stripe、国家市场和配送规则仍需在 Shopify 后台确认。

**Files:**
- Create: `docs/shopify-store-setup.md`
- Modify: `.env.development.example`, `.env.production.example`, `.env.example`
- Modify: `nuxt.config.ts`
- Test: `test/unit/config/shopify-runtime-config.test.ts`

**Interfaces:**
- Produces server-only runtime values for `shopDomain`, `storefrontPrivateToken`, `customerAccountClientId`, `customerAccountClientSecret`, `adminApiToken` and `defaultCurrency`.

- [ ] 确认 Shopify 生产店铺、development store、Headless channel、Stripe provider、默认币种、目标国家和配送规则。
- [ ] 在环境模板中区分 `NUXT_SHOPIFY_*` server-only 变量与可公开的站点配置。
- [ ] 将默认结算币种定义为 Shopify 店铺配置值，不从浏览器汇率推导。
- [ ] 写配置解析测试，验证缺少私密 token 时在服务端启动阶段给出明确错误。
- [ ] 运行 `pnpm test test/unit/config/shopify-runtime-config.test.ts`。

### Task 2: Shopify GraphQL 客户端与 Nuxt BFF

**Progress:** 已完成 Storefront GraphQL client、私有 token header、GraphQL/HTTP 错误归一化和首个目录 BFF route。Customer Account client、通用 request/error 文件和完整 HTTP/超时测试仍待补齐。

**Files:**
- Create: `services/shopify/storefront.client.ts`
- Create: `services/shopify/customer.client.ts`
- Create: `server/utils/shopify/request.ts`
- Create: `server/utils/shopify/errors.ts`
- Create: `server/api/shopify/graphql.post.ts`
- Test: `test/unit/services/shopify/storefront-client.test.ts`
- Test: `test/unit/server/shopify-request.test.ts`

**Interfaces:**
- `createStorefrontClient(): { query<T>(query: string, variables?: Record<string, unknown>): Promise<T> }`
- `createCustomerAccountClient(accessToken: string): { query<T>(query: string, variables?: Record<string, unknown>): Promise<T> }`
- `assertShopifyResponse<T>(payload: unknown): T`

- [ ] 先为成功响应、GraphQL errors、HTTP errors 和超时写测试。
- [ ] 实现 Storefront API 请求，固定 API version、`Content-Type` 和 Storefront token header。
- [ ] 实现服务端错误归一化，避免 Shopify 原始错误泄露给页面。
- [ ] 实现 Customer Account API endpoint discovery 和 OAuth token 请求所需的服务端辅助函数。
- [ ] 不把 Admin token 暴露给浏览器 BFF route。
- [ ] 运行 Shopify client 和 request 测试。

### Task 3: 市场、语言和币种模型

**Files:**
- Modify: `config/storefront-markets.ts`
- Modify: `composables/useStorefrontMarket.ts`, `composables/useCurrency.ts`
- Modify: `app/middleware/locale.global.ts`, `components/layout/MarketSwitcher.vue`
- Modify: `types/analytics.ts`, `types/checkout.ts`
- Test: `test/unit/config/storefront-markets.test.ts`
- Test: `test/unit/composables/useStorefrontMarket.test.ts`

**Interfaces:**
- `StorefrontMarketContext = { languageCode: string; countryCode: string; displayCurrency: string; settlementCurrency: string; handle?: string }`
- `getShopifyContext(context: StorefrontMarketContext): { country: string; language: string }`

- [ ] 将语言和市场拆分，支持同一语言对应多个国家市场。
- [ ] 为每次 Storefront API 查询生成 `@inContext(country, language)` 参数。
- [ ] 将默认结算币种和展示币种分开，禁止 `utils/price.ts` 作为最终金额计算来源。
- [ ] 验证 `/ja`、`/ko`、市场切换、浏览器语言检测和 localized cache key。
- [ ] 运行市场与语言测试。

### Task 4: 商品、Collection、搜索和内容 provider

**Progress:** 已完成商品/商品列表/集合/搜索的目录查询构造、Storefront product/variant/options/media 到稳定商品类型的适配，以及 `GET /api/shopify/catalog`。Home、PLP、PDP、Search 非 mock composable 已切换；Blog、Metaobject 内容、规格 facet 和 productRecommendations 仍待实现。

**Files:**
- Create: `services/shopify/queries/catalog.ts`
- Create: `services/shopify/queries/search.ts`
- Create: `services/shopify/queries/content.ts`
- Create: `services/adapters/shopify-product.adapter.ts`
- Create: `services/adapters/shopify-collection.adapter.ts`
- Create: `services/adapters/shopify-search.adapter.ts`
- Create: `services/adapters/shopify-content.adapter.ts`
- Modify: `composables/useHomePage.ts`, `useCollection.ts`, `useCollectionsIndex.ts`, `useProductDetail.ts`, `useSearchResults.ts`, `useSearchDiscovery.ts`
- Modify: `services/providers/blog-provider.ts`
- Test: `test/unit/adapters/shopify-product.adapter.test.ts`
- Test: `test/unit/adapters/shopify-search.adapter.test.ts`
- Test: `test/unit/services/shopify/catalog.test.ts`

**Interfaces:**
- `getShopifyProductByHandle(handle: string, context: StorefrontMarketContext): Promise<ProductDetail | null>`
- `getShopifyCollectionByHandle(handle: string, context: StorefrontMarketContext): Promise<CollectionResult>`
- `searchShopifyProducts(input: SearchInput, context: StorefrontMarketContext): Promise<SearchResult>`
- `getShopifyBlog(input: BlogInput, context: StorefrontMarketContext): Promise<BlogResult>`

- [ ] 按稳定前端模型先写 fixture adapter 测试，再实现 GraphQL query。
- [ ] 映射 Product、Variant、Options、Media、SEO、Metafields、Collections 和 recommendation。
- [x] 映射商品搜索结果；predictive search、Blog 和 Article 待后续 provider 接入。
- [ ] 为首页营销区建立 Metaobject 数据契约，保留缺失内容的安全空态。
- [x] 替换 Home、PLP、PDP、Search composable 中的 Tarbo service import，页面不直接感知 Shopify。
- [ ] 验证商品 404、分页、筛选、搜索、Blog 和 sitemap 数据。

### Task 5: Shopify Cart API

**Progress:** 已完成 Cart BFF、Cart ID 持久化、Shopify Cart line adapter，以及 PDP/Quick Add/Cart Drawer/Cart page 的非 mock 加购、恢复、改数量、删除和 Hosted Checkout 跳转。基础折扣 mutation 已提供但复杂促销和折扣 UI 仍未启用；delivery groups、buyer address 和最终 Checkout bridge 归入 Task 6。

**Files:**
- Create: `services/shopify/queries/cart.ts`
- Create: `services/shopify/mutations/cart.ts`
- Create: `services/adapters/shopify-cart.adapter.ts`
- Modify: `types/cart.ts`, `types/checkout.ts`
- Modify: `stores/cart.ts`, `composables/useCart.ts`, `composables/useProductPurchase.ts`
- Modify: `components/cart/*`, `components/product/ProductPurchasePanel.vue`
- Test: `test/unit/stores/cart.test.ts`
- Test: `test/unit/adapters/shopify-cart.adapter.test.ts`
- Test: `test/unit/services/shopify/cart.test.ts`

**Interfaces:**
- `getCart(cartId: string, context: StorefrontMarketContext): Promise<Cart>`
- `createCart(input: CartCreateInput, context: StorefrontMarketContext): Promise<Cart>`
- `addCartLines(cartId: string, lines: CartLineInput[]): Promise<Cart>`
- `updateCartLines(cartId: string, lines: CartLineUpdateInput[]): Promise<Cart>`
- `removeCartLines(cartId: string, lineIds: string[]): Promise<Cart>`
- `updateCartDiscountCodes(cartId: string, codes: string[]): Promise<Cart>`

- [x] 将 Pinia 持久化内容从商品数组改为 Shopify `cartId` 和 UI 状态。
- [x] 实现 Cart 查询、创建、加购、改数量、删除和基础折扣 mutation；买家身份更新待 Task 6。
- [ ] 使用 Shopify `cost`、`discountCodes` 和 `deliveryGroups` 作为摘要来源。
- [ ] 处理 expired cart、缺货、价格变化和 GraphQL userErrors。
- [x] 保留 Cart Drawer 和 `/cart` 的现有视觉结构。
- [ ] 运行 cart store、adapter 和 service 测试。

### Task 6: Hosted Checkout 与 Stripe

**Progress:** 已完成第一版 Checkout Bridge：非 mock `/checkout` 使用 Contact → Shipping → Review 三步，恢复 Cart 后同步 buyer identity 和一次性 delivery address，并跳转 Shopify `checkoutUrl`；完整 delivery groups、支付结果、Stripe 生产联调和最终结账形态仍待确认。

**Files:**
- Create: `services/shopify/checkout.ts`
- Modify: `composables/useCheckout.ts`
- Modify: `app/pages/checkout.vue`, `components/checkout/*`
- Modify: `server/api/checkout/create.post.ts`
- Modify: `app/pages/payment/success.vue`, `app/pages/payment/failed.vue`
- Delete: `server/api/payment/express.post.ts`, `server/api/payment/status.get.ts` after replacement tests pass
- Test: `test/unit/services/shopify/checkout.test.ts`
- Test: `test/unit/pages/checkout-shopify.test.ts`

**Interfaces:**
- `prepareShopifyCheckout(input: CheckoutInput, context: StorefrontMarketContext): Promise<{ checkoutUrl: string; cartId: string }>`
- `getCheckoutRedirect(cart: Cart): string`

- [ ] 先写空购物车、无 checkout URL、无配送选项和有效 checkout URL 测试。
- [x] 将 `/checkout` 改成买家信息与订单摘要确认页。
- [x] 把邮箱、国家和地址写入 Shopify Cart buyer identity/delivery address。
- [x] 从 Cart 读取 `checkoutUrl` 并跳转 Shopify Hosted Checkout。
- [ ] 移除 Nuxt 直接 Stripe/PayPal payment session 和伪造成功响应。
- [ ] 将支付成功页面改为 Shopify order status/customer account 结果入口。
- [ ] 验证默认币种结账、Stripe 成功、失败、取消和刷新行为。

### Task 7: Customer Account、地址和订单

**Files:**
- Create: `server/api/account/login.get.ts`, `server/api/account/callback.get.ts`, `server/api/account/logout.post.ts`
- Create: `services/shopify/queries/customer.ts`
- Create: `services/shopify/queries/orders.ts`
- Create: `services/adapters/shopify-customer.adapter.ts`
- Create: `services/adapters/shopify-order.adapter.ts`
- Modify: `stores/auth.ts`, `composables/useAuth.ts`, `composables/useAccount.ts`, `composables/useOrderDetail.ts`
- Modify: `services/api/auth.ts`, `services/api/member.ts`, `services/api/order.ts`
- Modify: `app/pages/login.vue`, `register.vue`, `forgot-password.vue`, `account/*`, `orders/*`
- Test: `test/unit/services/shopify/customer-account.test.ts`
- Test: `test/unit/adapters/shopify-order.adapter.test.ts`
- Test: `test/unit/composables/useAccount-shopify.test.ts`

**Interfaces:**
- `beginCustomerLogin(returnTo: string): string`
- `exchangeCustomerAuthorizationCode(code: string, redirectUri: string): Promise<CustomerSession>`
- `getCustomerProfile(accessToken: string): Promise<AccountProfile>`
- `getCustomerOrders(accessToken: string, cursor?: string): Promise<OrderListResult>`

- [ ] 先实现 OAuth state、callback、token refresh 和 HttpOnly cookie 测试。
- [ ] 用 Customer Account API 替换 Tarbo JWT 登录和 token verify。
- [ ] 映射 customer profile、addresses、orders、fulfillments、refunds 和 order status。
- [ ] 保留账户页面和订单组件的稳定 props，替换 composable 数据来源。
- [ ] 将游客订单查询改为 Shopify Order Status 入口，暂不开放不安全的 email+order 自建查询。
- [ ] 验证登录后购物车 buyer identity 关联。

### Task 8: Wishlist、Reviews、Newsletter 和 Webhooks

**Files:**
- Create: `services/providers/wishlist-provider.ts`
- Create: `services/providers/review-provider.ts`
- Create: `server/api/webhooks/shopify.post.ts`
- Modify: `composables/useAccount.ts`, `composables/useProductReviews.ts`, `composables/useNewsletterPopup.ts`
- Modify: `components/account/AccountSavedItems.vue`, `components/product/ProductReviews.vue`, `components/marketing/NewsletterPopup.vue`
- Test: `test/unit/providers/wishlist-provider.test.ts`
- Test: `test/unit/providers/review-provider.test.ts`
- Test: `test/unit/server/shopify-webhook.test.ts`

**Interfaces:**
- `WishlistProvider.list(customerId: string): Promise<ProductCard[]>`
- `WishlistProvider.toggle(customerId: string, productId: string): Promise<void>`
- `ReviewProvider.list(productId: string, page: number): Promise<ProductReviewPage>`
- `verifyShopifyWebhook(rawBody: string, signature: string): boolean`

- [ ] 明确使用 Shopify App、Customer Metafields 或外部 provider 的实际选择，并为页面提供稳定接口。
- [ ] 未接入 provider 时显示明确的 disabled/empty 状态，不伪造生产数据。
- [ ] Newsletter 写入 Shopify customer marketing consent 或已批准的订阅服务。
- [ ] Webhook 验证签名、记录事件 ID、幂等处理并返回正确 HTTP 状态。
- [ ] 不让这些非核心能力阻塞商品、Cart、Checkout 和 Account 上线。

### Task 9: 删除 Tarbo runtime 和旧契约

**Files:**
- Delete: `server/api/tarbo/[...path].ts`
- Delete: `server/utils/tarbo-proxy.ts`
- Delete: Tarbo-only files under `services/api/`, `services/adapters/` and `test/msw/`
- Modify: `nuxt.config.ts`, `.env.*.example`, `package.json`, `README.md`
- Delete or archive: Tarbo-specific docs after equivalent Shopify docs are present
- Test: `test/unit/no-tarbo-runtime.test.ts`

**Interfaces:**
- Produces a repository where no runtime import, environment variable or route depends on Tarbo.

- [ ] 先用 `rg -n "tarbo|Tarbo|api\.tarbo" app components composables services server stores types config nuxt.config.ts .env*.example` 建立清理清单。
- [ ] 确认每个 Tarbo service 的消费者已经迁移，再逐个删除 wrapper、adapter 和 MSW handler。
- [ ] 删除 Tarbo proxy route 和 Tarbo private API configuration。
- [ ] 将 API 文档、测试说明和 README 改为 Shopify provider 说明。
- [ ] 用 no-runtime test 阻止 Tarbo 路由、变量和 imports 回归。
- [ ] 运行完整 lint、typecheck、unit test 和 dev build。

### Task 10: 数据迁移、验收与生产切换

**Files:**
- Create: `docs/shopify-data-migration-runbook.md`
- Create: `docs/shopify-launch-checklist.md`
- Modify: `server/api/__sitemap__/urls.ts`
- Modify: `scripts/` migration validation scripts
- Test: `test/unit/server/sitemap-shopify.test.ts`

**Interfaces:**
- Produces a repeatable catalog import validation report and a launch checklist with pass/fail evidence.

- [ ] 先导入 10–20 个真实商品到 development store，核对 Product、Variant、Media、Inventory、Metafields 和 translations。
- [ ] 导入完整商品和 Collection，验证 slug、SEO URL、图片 CDN 和库存。
- [ ] 配置所有目标 Markets、默认币种、运费和税费。
- [ ] 依次完成游客加购、登录、地址、折扣码、Stripe 结账、订单、退款和账户查询。
- [ ] 运行生产构建，验证首页、PLP、PDP、Cart、Checkout bridge、Customer Account 和 sitemap。
- [ ] 先部署灰度版本，再切换 DNS/流量；保留旧部署版本作为部署级回滚点。
- [ ] 上线后监控 GraphQL errors、Checkout conversion、支付失败、Webhook failures、库存差异和 SSR errors。

## Quality Gates

每个垂直切片必须满足：

- 适配器测试覆盖正常响应、空响应、GraphQL userErrors 和关键字段缺失；
- 页面保留 loading、empty、error 和 404 状态；
- 价格、库存、折扣、物流和税费没有前端伪造最终结果；
- token、secret 和 Admin API 不进入客户端 bundle；
- `pnpm lint`、`pnpm typecheck`、`pnpm test`、`pnpm build:dev` 全部通过。

## Suggested Commit Sequence

1. `docs: define Shopify headless migration contract`
2. `chore: create Shopify runtime configuration`
3. `feat: add Shopify GraphQL clients and BFF`
4. `feat: migrate markets and catalog provider`
5. `feat: migrate Shopify cart`
6. `feat: use Shopify hosted checkout with Stripe`
7. `feat: migrate customer account and orders`
8. `feat: add Shopify content providers and webhooks`
9. `refactor: remove Tarbo runtime integration`
10. `docs: add Shopify data migration and launch runbooks`
