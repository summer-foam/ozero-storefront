# Shopify 动态 USD 市场、统一服务端标签缓存与实时同步架构

本文档说明 OZERO 独立站的动态 Shopify Markets（仅限 USD 币种、国家与显示语言解耦）、Nitro 统一服务端标签缓存、Shopify Webhook 实时失效以及 Cloudflare CDN 边缘缓存自动刷新方案。

## 1. 架构总览

```text
Shopify Admin (商品 / 库存 / 合集 / Metaobjects / Markets / 菜单 / 商店设置)
   │
   ├──▶ Storefront GraphQL API (`localization` + Catalog + Metaobjects)
   │       └─▶ Nitro 统一标签缓存 (`server/utils/shopify/storefront-cache.ts`)
   │             ├─▶ 公开 BFF 接口 (`/api/shopify/markets`, `catalog`, `home-sections`, ...)
   │             └─▶ 前端水合 (`useStorefrontMarket` + `ozero_country` Cookie)
   │
   └──▶ Shopify Webhook (`/api/shopify/webhooks/storefront-sync`, HMAC-SHA256)
           ├─▶ 立即失效匹配的 Nitro 服务端缓存标签 (`invalidateStorefrontCacheTags`)
           └─▶ 突发聚合（默认 1500ms）后调用 Cloudflare Purge API
                 ├─ 自动通过 `NUXT_PUBLIC_SITE_URL` 发现并缓存 Zone ID
                 └─ 按精准 URL（≤30 条/批）或全站（`purge_everything`）刷新 CDN 边缘
```

## 2. 动态 USD 市场与国家/语言解耦（Option A）

### 2.1 动态 USD 市场来源
- **Storefront API 查询**：[`services/shopify/localization.ts`](../services/shopify/localization.ts) 通过 `localization { country, availableCountries { isoCode, name, currency { isoCode, symbol }, availableLanguages } }` 拉取商店已启用的市场。
- **严格 USD 过滤**：服务端仅保留 `currency.isoCode === 'USD'` 的国家/地区；非 USD 市场不会暴露给前端选择器。
- **缓存与降级**：[`server/utils/shopify/markets.ts`](../server/utils/shopify/markets.ts) 与 [`server/api/shopify/markets.get.ts`](../server/api/shopify/markets.get.ts) 将有效 Shopify 响应缓存于 Nitro `markets` 标签下（TTL 300s），并由 `markets/*`、`locales/*`、`shop/update` Webhook 实时失效。当 Shopify 未配置或上游不可达时，安全降级到 [`config/storefront-markets.ts`](../config/storefront-markets.ts) 中的静态 USD 市场（`US`、`JP`、`KR`），且绝不缓存降级或错误结果。

### 2.2 国家与界面语言解耦
- **界面语言（`locale`）**：继续由 `@nuxtjs/i18n` URL 前缀控制（`/` = `en`、`/ja` = `ja`、`/ko` = `ko`）。
- **收货国家（`countryCode`）**：由 [`composables/useStorefrontMarket.ts`](../composables/useStorefrontMarket.ts) 通过 SSR 安全的 `ozero_country` Cookie 独立持久化；首次访问未设置 Cookie 时，自动按当前语言推导默认国家（`en → US`、`ja → JP`、`ko → KR`）。
- **独立选择弹窗**：[`components/layout/MarketSelectionModal.vue`](../components/layout/MarketSelectionModal.vue) 与 [`composables/useMarketSwitch.ts`](../composables/useMarketSwitch.ts) 支持单独切换国家（不强制跳路由）、单独切换语言（保留已选 USD 国家）或同时切换；保留草稿取消重置、焦点恢复、结账中锁定以及购物车 `buyerIdentity` 同步与失败重试流程。
- **上下文校验与 USD 强校验**：
  - [`config/storefront-markets.ts`](../config/storefront-markets.ts) 的 `resolveStorefrontContext` 允许任意 `(已启用 USD 国家, 已启用界面语言)` 组合（例如 `JP + EN`、`CA + EN`、`US + JA`）。
  - 服务端入口（`catalog`、`content`、`cart`、`checkout`、`shipping`、`blog`、`support`、`wishlist`、`browsing-history`）在收到非静态国家码时通过 `resolveAllowedUsdCountriesForRequest` 核验 Shopify 实时 USD 市场列表，非法或非 USD 国家/语言一律返回 HTTP 400。
  - [`server/utils/shopify/checkout.ts`](../server/utils/shopify/checkout.ts) 与 [`composables/useCart.ts`](../composables/useCart.ts) 继续强制检查购物车及结账金额必须全部为 `USD`。

## 3. Nitro 统一标签缓存

[`server/utils/shopify/storefront-cache.ts`](../server/utils/shopify/storefront-cache.ts) 基于 Nitro `useStorage('cache')`（并在无 Nitro 运行时的单测环境中自动回退到内存 `unstorage`）提供统一标签缓存：
- **确定性缓存键**：`buildStorefrontCacheKey` 规范化 `domain`、`endpoint`、`country`、`language` 及排序哈希后的参数。
- **语义标签索引**：支持 `markets`、`catalog`、`product:{handle}`、`product-id:{id}`、`collections`、`collection:{handle}`、`home`、`chrome`、`menus`、`content`、`metaobjects`、`support`、`search`、`size-guide`、`shipping`、`sitemap`。
- **防击穿与并发竞争保护**：
  - 同一缓存键的并发请求共享同一个 `inFlight` Promise（同步登记，消除同 tick 击穿）。
  - 记录单调递增的标签失效序列号；若加载过程中收到对应标签的 Webhook 失效，本次旧结果不会回写覆盖缓存。
  - 上游异常或 `shouldCache === false` 绝不写入缓存。
- **已接入的读端点/工具**：`markets.get.ts`、`catalog.get.ts`、`home-sections.get.ts`、`site-chrome.get.ts`、`content.get.ts`、`featured-collections.get.ts`、`recommendations.get.ts`、`predictive-search.get.ts`、`search-terms.get.ts`、`support.get.ts`、`size-guide.get.ts`、`shipping-policy.ts`、`sitemap.ts`。`metaobjects`、`chrome` 或 `content` 失效时同步清理 [`newsletter-promotion.ts`](../server/utils/shopify/newsletter-promotion.ts) 内存缓存。Blog V1 内容端点使用 `no-store`。

## 4. Shopify Webhook 实时同步与 App 配置

- **接收路由**：[`server/api/shopify/webhooks/storefront-sync.post.ts`](../server/api/shopify/webhooks/storefront-sync.post.ts)
- **处理核心**：[`server/utils/shopify/sync.ts`](../server/utils/shopify/sync.ts)、[`server/utils/shopify/webhook-shop.ts`](../server/utils/shopify/webhook-shop.ts)
  - 校验 2MB 原始请求体、`X-Shopify-Shop-Domain`（支持 `NUXT_SHOPIFY_WEBHOOK_SHOP_DOMAIN` 规范域名，并自动兼容已配置的 `NUXT_SEVENTEEN_TRACK_SYNC_WEBHOOK_SHOP_DOMAIN` 与 `NUXT_SHOPIFY_STORE_DOMAIN` 白名单，同时覆盖 `storefront-sync` / `account-orders` / `restock` / `tracking`）、`X-Shopify-Event-Id` / `X-Shopify-Webhook-Id`，并使用 `timingSafeEqual` 验证 `X-Shopify-Hmac-Sha256`（密钥 `NUXT_SHOPIFY_ADMIN_CLIENT_SECRET`）。
  - 保留大整数 ID 字符串精度并校验 `handle`/`id`。
  - 有界 `eventId` 去重（24 小时 / 上限 10,000 条），幂等处理 Shopify 重试投递。
  - 订阅并映射主题：`products/{create,update,delete}`、`inventory_levels/update`、`collections/{create,update,delete}`、`metaobjects/{create,update,delete}`、`markets/{create,update,delete}`、`shop/update`、`locales/{create,update}`（并在运行时兼容处理 `menus/update`、`pages/*`、`articles/*`）。
  - `articles/*` 失效 Nitro `search` 标签，并按市场 URL 刷新 Cloudflare 首页、`/blog`、`/sitemap.xml` 及带有效 handle 的文章页。Nuxt Sitemap 的独立 XML 缓存仍按模块配置过期。
- **App TOML 更新**：[`shopify/newsletter/shopify.app.toml`](../shopify/newsletter/shopify.app.toml) 已补充 `read_markets,read_locales` 权限作用域，并将 `storefront-sync`（含 12 条 `filter = "type:<metaobject_type>"` 订阅）、`account-orders`、`restock` 全部统一为绝对 HTTPS 回调地址（`https://ozero.com/api/shopify/webhooks/...`，避免因 `application_url` 带 `/shopify/account-requests` 子路径而导致相对 URI 拼接 404）。部署到 Shopify 时需执行 `shopify app config validate` 与 `shopify app deploy`。

## 5. Cloudflare CDN 边缘缓存自动刷新

[`server/utils/cloudflare/purge.ts`](../server/utils/cloudflare/purge.ts) 负责在 Webhook 触发时异步批量刷新 Cloudflare 边缘缓存：

### 5.1 环境变量（仅服务端，`runtimeConfig.cloudflare`）

| 变量名 | 必填 | 默认值 | 说明 |
|---|---|---|---|
| `NUXT_CLOUDFLARE_API_TOKEN` | 否（生产建议配置） | 空 | 具有 Zone `Cache Purge`（及自动发现所需 `Zone:Read`）权限的 Cloudflare API Token，严禁放入 `NUXT_PUBLIC_*`。 |
| `NUXT_CLOUDFLARE_ZONE_ID` | 否 | 空 | 可选显式 Zone ID；留空时自动从 `NUXT_PUBLIC_SITE_URL` 主机名逐级向上匹配（如 `shop.ozero.com` → `ozero.com`）并缓存 1 小时。 |
| `NUXT_CLOUDFLARE_PURGE_ENABLED` | 否 | `true` | 设为 `false` 可在不移除 Token 的情况下一键关闭边缘刷新。 |

### 5.2 刷新策略与降级隔离
- **突发合并（Coalescing）**：同一窗口（默认 1500ms）内的多次库存/商品/内容更新会合并为一次 Cloudflare API 调用；若窗口内包含全站结构变更（`metaobjects/*`、`markets/*`、`shop/update`、`locales/*`、`menus/update`），直接合并为单次 `purge_everything: true`。
- **分片上限**：按精准 URL 刷新时自动去重并过滤同源 URL，每批最多 30 个 URL（符合 Cloudflare API 限制）。
- **安全与故障隔离**：Token 缺失、`purgeEnabled=false` 或 `siteUrl` 为 `localhost`/内网地址时自动跳过；日志与异常均对 Token 脱敏；即使 Cloudflare API 暂不可用，也不影响本地 Nitro 缓存失效及向 Shopify 返回 HTTP 200（避免无意义重试风暴）。

## 6. 回滚与降级

- **关闭 Cloudflare 边缘刷新**：设置 `NUXT_CLOUDFLARE_PURGE_ENABLED=false` 或清空 `NUXT_CLOUDFLARE_API_TOKEN`，Webhook 仍可立即失效 Nitro 服务端缓存，CDN 边缘按 `s-maxage=300` 自动过期。
- **Shopify Markets 不可用**：`/api/shopify/markets` 自动降级返回静态 `US`/`JP`/`KR`（USD），不阻断 SSR 与购买链路。
- **Webhook 停用**：在 Shopify App 配置中移除对应订阅或等待单测/静态校验后回滚版本，服务端缓存仍受 `ttlSeconds`（60–300s）兜底。
