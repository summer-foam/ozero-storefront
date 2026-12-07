# AppLovin Ads (Axon) Pixel 接入与运维指南

本文档说明 OZERO 海外独立站（Nuxt 4 + Shopify Headless）接入 **AppLovin Ads (Axon) Pixel** 的职责边界、GTM 配置明细、店面服务端/隐私适配以及验收清单。

## 1. 架构与职责边界

- **Event Key（公开前端标识）**：`ecc95b2b-1aac-4397-b938-d2da8a7003a1`，统一维护在 GTM 常量变量 `Const - AppLovin Event Key` 中，不新增 Nuxt 环境变量。
- **Shopify Headless 分工（遵循 AppLovin 官方规范）**：
  - **结账页与 `purchase` 事件**：由 Shopify 后台已安装的 **AppLovin Shopify App** 负责；GTM **不配置** `purchase` 标签，且不在结账页重复触发。
  - **店面侧漏斗事件**：由现有 GTM 容器（`GTM-NC2VH8NF`）基于店面 `dataLayer` 事件按需触发，覆盖 `page_view`、`view_item`、`add_to_cart`、`remove_from_cart`、`view_cart`、`begin_checkout`、`search`。
- **隐私同意门控**：
  - 复用 `Shopify Customer Privacy API` → `app/plugins/analytics.client.ts` → `services/analytics/google-transport.ts` 链路。
  - 仅在 `permissions.ready && permissions.marketing`（即 `ad_storage === 'granted'`）时推送 `ozero_ads_ready` 初始化 Pixel；所有 AppLovin 标签均启用 GTM **Require additional consent: `ad_storage`**。
  - 初始化调用 `axon("init", { historyObserver: false })`，禁用 `pixel.js` 自带 SPA 路由监听，防止绕过 Nuxt 私密路由脱敏（`/account`、`/orders`、`/login`、`/payment`、`/checkout`）或与 `ozero_page_view` 重复上报。
- **数据契约兼容性**：保持现有 GA4 `ecommerce.items` 数据层契约不变，在 GTM 侧通过自定义 JavaScript 变量将 `item_variant` 映射为 AppLovin 规范要求的 `item_variant_id`。

## 2. GTM 配置明细（`GTM-NC2VH8NF`）

当前线上版本：**版本 10（`Remove legacy AppLovin tags`）**（2026-12-07 发布；基于版本 9 `AppLovin Axon Pixel` 清理了 v5–v8 的 5 个旧版无同意门控 `AppLovin—*` 标签，版本 8 仍保留在 GTM 版本历史中作为回滚点）。容器现含 **27 个代码、18 个触发器、24 个自定义变量**。

### 2.1 新增触发器

| 名称 | 类型 | 匹配条件 |
|---|---|---|
| `CE - ozero_ads_ready` | 自定义事件 | 精确匹配 `ozero_ads_ready`（不启用正则） |

### 2.2 新增变量

| 名称 | 类型 | 说明 |
|---|---|---|
| `Const - AppLovin Event Key` | 常量 | `ecc95b2b-1aac-4397-b938-d2da8a7003a1` |
| `CJS - AppLovin Ecommerce Payload` | 自定义 JavaScript (ES5) | 读取 `{{DLV - items}}`、`{{DLV - currency}}`、`{{DLV - value}}`，将 `item_variant` 映射为 `item_variant_id`，保留 `item_id`、`item_name`、`item_brand`、`price`、`quantity` |
| `CJS - AppLovin Search Payload` | 自定义 JavaScript (ES5) | 读取 `{{DLV - search_term}}` 并输出 `{ search_term }` |

### 2.3 新增代码（全部为自定义 HTML，均要求额外同意 `ad_storage`）

| 代码名称 | 触发器 | 关键配置 |
|---|---|---|
| `AppLovin - Init` | `CE - ozero_ads_ready` | 触发选项 `Once per page`；仅加载最新官方文档脚本 `https://s.axon.ai/pixel.js`，调用 `axon("init", { historyObserver: false })` |
| `AppLovin - page_view` | `CE - ozero_page_view` | 检查 `typeof window.axon === "function"` 后调用 `window.axon("track", "page_view")` |
| `AppLovin - view_item` | `CE - ozero_view_item` | 使用 `{{CJS - AppLovin Ecommerce Payload}}`，非空 `items` 时上报 `view_item` |
| `AppLovin - add_to_cart` | `CE - ozero_add_to_cart` | 使用 `{{CJS - AppLovin Ecommerce Payload}}`，非空 `items` 时上报 `add_to_cart` |
| `AppLovin - remove_from_cart` | `CE - ozero_remove_from_cart` | 使用 `{{CJS - AppLovin Ecommerce Payload}}`，非空 `items` 时上报 `remove_from_cart` |
| `AppLovin - view_cart` | `CE - ozero_view_cart` | 使用 `{{CJS - AppLovin Ecommerce Payload}}`，非空 `items` 时上报 `view_cart` |
| `AppLovin - begin_checkout` | `CE - ozero_begin_checkout` | 额外校验 `items.length`、`currency` 与数值 `value` 后上报 `begin_checkout` |
| `AppLovin - search` | `CE - ozero_search` | 使用 `{{CJS - AppLovin Search Payload}}`，存在 `search_term` 时上报 `search` |

## 3. 本地代码与服务端配置适配

对照 AppLovin 官方 GTM 与校验文档，仓库已完成以下 3 项适配：

1. **归因点击参数保留（`services/analytics/privacy.ts`）**
   - `CLICK_KEYS` 新增 `aleid`、`alart`。
   - 当 `allowAttribution` 为真（用户允许 `marketing`）时保留 `aleid`、`alart`；当用户拒绝或撤回 `marketing` 时自动剥离（同步覆盖待发队列清洗逻辑）。
2. **CSP-Report-Only 域名白名单（`server/utils/security/headers.ts`）**
   - 仅在 `analyticsEnabled`（`isAnalyticsAllowed` 为真）时动态放行 AppLovin Axon Pixel 所需域名：
     - `script-src`：`https://s.axon.ai`
     - `connect-src`：`https://s.axon.ai`、`https://b.applovin.com`、`https://b.quantarelay.net`
     - `img-src`：`https://b.applovin.com`、`https://cm.g.doubleclick.net`
   - 当分析未启用时，不向 CSP 添加任何 AppLovin 域名。
3. **Enhanced User Identification 第一方 Cookie（`server/utils/analytics/applovin-cookie.ts`、`server/plugins/storefront-response.ts`）**
   - 当部署满足 `isAnalyticsAllowed` 且 HTTP 请求携带合法 `_axwrt` Cookie（匹配 `/^[a-zA-Z0-9._-]{1,256}$/`）时，通过 `appendResponseHeader` 追加下发 1 年有效期（`365 天` / `Max-Age=31536000`）的第一方非 `HttpOnly` Cookie：
     ```http
     Set-Cookie: axwrt=<value>; Expires=<UTC+365d>; Max-Age=31536000; Domain=.<rootDomain>; Path=/; SameSite=Lax; Secure
     ```
   - 域名规则：优先取 `runtimeConfig.public.shopifyPrivacy.storefrontRootDomain`（回退 `siteUrl`），自动去除 `www.` 前缀；`localhost`、IP 或请求域名与根域不匹配时不写 `Domain` 属性；HTTP 环境下省略 `Secure`。
   - 去重与防覆盖：通过 `WeakSet<H3Event>` 与已有 `Set-Cookie` 检查避免 Nitro `request` / `beforeResponse` 双钩子重复写入，且不覆盖其他响应 Cookie。

## 4. 验收检查清单

1. **同意门控验证**：在无痕窗口访问首页且拒绝 marketing Cookie 时，确认不加载 `https://s.axon.ai/pixel.js`，Network 中无 `b.applovin.com` / `b.quantarelay.net` 请求。
2. **点击归因参数验证**：携带 `?aleid=test_eid&alart=test_art` 访问落地页，确认地址栏与 `dataLayer` 的 `page_location` 完整保留两个参数；在页脚 Cookie Settings 撤回 marketing 后参数被剥离。
3. **事件流与 Axon Pixel Helper 校验**：安装 Chrome 扩展 [Axon Pixel Helper](https://chromewebstore.google.com/detail/axon-pixel-helper/cbnepobjhiakaeolafffknhlmmbhigbk)，依次完成首页 → PDP → 加购 → 查看购物车 → 移出购物车 → 发起结账 → 搜索，确认对应事件正常上报且 `items[].item_variant_id` 映射正确（注：生产环境电商事件受 `NUXT_PUBLIC_ANALYTICS_ITEM_CONTRACT_VERIFIED` 门控控制，需先确认该开关状态）。
4. **私密路由隔离**：跳转 `/login`、`/account`、`/orders/track` 时，确认不触发 `AppLovin - page_view`。
5. **第一方 Cookie 升级验证**：确认客户端生成 `_axwrt` 后，下一次同站页面请求的响应头包含单条 `Set-Cookie: axwrt=...; Path=/; SameSite=Lax`（生产 HTTPS 带 `Domain=.ozero.com; Secure`，不含 `HttpOnly`）。
6. **CSP 零告警**：打开 DevTools Console，确认无针对 `s.axon.ai`、`b.applovin.com`、`b.quantarelay.net`、`cm.g.doubleclick.net` 的 CSP Report-Only 告警。
