# Shopify 转化与体验深度整合说明

日期：2026-11-26

本次迭代在“运营可控性整合”的基础上，进一步打通 Headless 店面与 Shopify 的 4 项转化与体验闭环：实时联想搜索（`predictiveSearch`）、动态运费报价与配送方式预选、结账后服务端可信订单回执、以及 Shopify 原生分析归因。

---

## 1. 实时联想搜索（`predictiveSearch`）

- **数据链路**：`SearchModal.vue` → `usePredictiveSearch` → `getShopifyPredictiveSearch` → `GET /api/shopify/predictive-search` → `services/shopify/predictive-search.ts` → `services/adapters/shopify-predictive-search.adapter.ts` → `SearchPredictiveResults.vue`
- **关键能力**：
  - 使用 Shopify Storefront API `predictiveSearch(limitScope: EACH, types: [QUERY, PRODUCT, COLLECTION], unavailableProducts: LAST)`，并按 `@inContext(country, language)` 跟随当前市场语言与币种。Blog V1 启用后，英文搜索才查询文章，并按 `NUXT_BLOG_HANDLE`（默认 `journal`）与发布时间过滤。
  - 防抖 200ms；拉丁字符 ≥ 2 字、CJK（中日韩）≥ 1 字即触发联想；自动 `AbortController` 取消过期请求，结合请求序号防乱序覆盖，客户端按 `country:language:query` 缓存 60 秒（最多 50 条）。
  - 安全防线：联想词高亮通过 `parsePredictiveHighlightSegments` 解析 `<mark>` 为结构化纯文本分段渲染，杜绝 `v-html` XSS；自动过滤 `VIP_PRIVATE_PRODUCT_HANDLES` 私密商品，不向普通搜索泄露。
  - 交互与无障碍：输入为空或未达阈值时保持原有 `SearchDiscovery`（热搜词 + 精选商品）；输入后切换至实时联想面板，支持 `ArrowUp` / `ArrowDown` / `Enter` / `Escape` 键盘导航及 `aria-activedescendant`。

---

## 2. 动态运费报价与配送方式预选

- **服务端策略联动**：新增 `server/utils/shopify/effective-shipping-policy.ts`，使 `POST /api/shopify/shipping` 与 `POST /api/shopify/shipping/select` 在静态环境变量为 `fixed` 时，也能自动读取已缓存 5 分钟的 Shopify Admin `deliveryProfiles` 策略；当后台配置了重量分段、多发货地或承运商实时算价时自动解锁动态报价（Admin 不可用时安全回退至静态配置）。
- **配送方式预选持久化**：
  - 新增 `POST /api/shopify/shipping/select`（复用 `guardPublicMutation` 限流与 `withShopifyCartLock` 购物车串行锁），调用 Shopify Storefront API `cartSelectedDeliveryOptionsUpdate` 将用户在购物车选中的配送方式回写至 Cart，进入 Shopify Checkout 时自动带出。
  - `services/adapters/shopify-shipping.adapter.ts` 读取每个配送组的 `selectedDeliveryOption.handle`：当所有配送组均有有效已选项时，汇总精确已选运费并关闭“起价（from）”标记。
- **多币种与会员地址预填**：
  - 动态报价与选配送路径解除 USD 硬编码，自动校验并沿用 Shopify Cart 的统一合法 ISO 币种（固定模式与免邮门槛继续严格校验政策币种）。
  - 已登录客户展开购物车运费估算器时，按需静默拉取 `/api/shopify/account/addresses` 中匹配当前市场的地址，提供一键填充并询价入口。

---

## 3. 结账后可信订单回执

- **核心链路**：
  - `POST /api/shopify/checkout/receipt`：接收 Checkout Kit `ec.complete` 返回的 `orderId` + `email`（经 `guardPublicMutation` 限流与格式校验），调用 `lookupGuestOrder` 通过 Shopify Admin API 核验订单真实存在与邮箱归属，额外拉取脱敏收货摘要（仅 `city` / `provinceCode` / `countryCode`，不含姓名、街道、电话、邮箱）。
  - 核验通过后签发 30 分钟有效期的 **HttpOnly + SameSite=Lax HMAC-SHA256 签名 Cookie**（`ozero_checkout_receipt`，HTTPS 下自动启用 `Secure`）。
  - 若刚完成付款的订单尚未在 Admin API 可见，返回 `{ status: 'pending', retryAfterMs: 2000 }`，由 `useCheckoutReceipt` 执行有界轮询（最多 4 次重试）。
  - `GET /api/shopify/checkout/receipt`：刷新 `/checkout/complete` 时通过服务端验签的 HttpOnly Cookie 自动恢复最新订单核验状态，无需重新输入信息，且不信任任何 URL 查询参数。
- **页面呈现**：`/checkout/complete` 在保留既有客户端安全提示与隐私边界的前提下，核验通过后展示「Shopify 已核验」徽章、真实财务状态（Paid / Authorized / Pending 等）、脱敏配送目的地，并复用 `GuestOrderDetail` 呈现商品明细、金额拆分与物流追踪，同时保留刷新状态按钮。标准整页跳转结账降级路径保持现状（停留在 Shopify 原生感谢页）。

---

## 4. Shopify 原生分析归因（`@shopify/hydrogen-react`）

- **零 React 打包开销**：仅按需导入 `@shopify/hydrogen-react` 的纯 JS 子路径模块（`/analytics`、`/analytics-constants`、`/cookies-utils`、`/tracking-utils`），不引入 React 运行时到 Nuxt 客户端包。
- **自动发现 `shopId`**：`SITE_CHROME_QUERY` 新增 `shop { id primaryDomain { host } }`，零额外请求即可获取真实 `gid://shopify/Shop/...` 并共享给分析插件；同时支持通过环境变量显式覆盖：

| 环境变量 | 默认值 | 说明 |
| --- | --- | --- |
| `NUXT_PUBLIC_SHOPIFY_ANALYTICS_ENABLED` | `true` | 非 mock 模式下启用 Shopify 原生分析上报（设为 `false` 可关闭） |
| `NUXT_PUBLIC_SHOPIFY_ANALYTICS_SHOP_ID` | 空 | 可选显式覆盖店铺 GID（留空时由 `/api/shopify/site-chrome` 自动获取） |
| `NUXT_PUBLIC_SHOPIFY_ANALYTICS_STOREFRONT_ID` | `0` | 可选 Headless/Hydrogen Storefront 实例 ID |
| `NUXT_PUBLIC_SHOPIFY_ANALYTICS_SHOP_DOMAIN` | 空 | 可选同顶级域上报域名（留空默认上报至官方 `monorail-edge.shopifysvc.com`） |

- **事件与隐私控制**：
  - `services/adapters/shopify-analytics.adapter.ts` 与 `services/analytics/shopify-analytics.sink.ts` 将全站规范事件（`page_view`、`view_item`、`view_item_list`、`search`、`add_to_cart`）转换为 Shopify 原生 `PAGE_VIEW` / `PRODUCT_VIEW` / `COLLECTION_VIEW` / `SEARCH_VIEW` / `ADD_TO_CART` 并通过 `sendShopifyAnalytics` 上报。
  - Shopify 原生分析由 `shopify-privacy.client.ts`（Shopify Customer Privacy API）控制写入和上报权限。只有获得 `analytics` 授权才会创建或续期归因 Cookie，私密页面也会阻止事件上报。即使未配置 GTM，Shopify 原生分析仍可独立工作。两者同开时共享 `analytics` registry，避免重复触发。
- **全链路归因贯通**：
  - 授权后由 `services/analytics/shopify-cookies.client.ts` 维护同根域 `_shopify_y`（1 年）与 `_shopify_s`（30 分钟滚动）Cookie，同根域 Checkout 自动共享。撤回分析授权后，本站同时清理这两个 Cookie 的 host-only 和共享根域版本。
  - 购物车与结账请求自动携带 `X-Shopify-UniqueToken` 与 `X-Shopify-VisitToken` 请求头，经 `server/utils/shopify/attribution-headers.ts` 严格校验后透传至 Shopify Storefront API，确保 Headless 浏览、加购、结账与成交订单在 Shopify Analytics 中连贯归因，且不篡改 `checkoutUrl`。

---

## 验收与质量检查记录

- 新增单元测试：
  - `test/unit/adapters/shopify-predictive-search.adapter.test.ts`
  - `test/unit/composables/usePredictiveSearch.test.ts`
  - `test/unit/services/shopify/shipping-selection.test.ts`
  - `test/unit/server/shopify-checkout-receipt.test.ts`
  - `test/unit/composables/useCheckoutReceipt.test.ts`
  - `test/unit/analytics/shopify-analytics.test.ts`
- 执行 `pnpm typecheck`、变更文件 `pnpm eslint`、全量单元测试 `pnpm test --maxWorkers=4` 及生产构建 `pnpm build:dev` 验证通过。
