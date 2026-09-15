# Shopify PDP recommendations and Judge.me reviews

在 Shopify 模式（`NUXT_PUBLIC_USE_MOCK=false`）下，PDP 的推荐商品和评价分别从 Shopify Storefront API 与 Judge.me 读取。页面和组件只接收现有的稳定 `ProductCard`、`ProductReviewsPage` 类型，不读取任一第三方的原始字段。

## Configuration

```dotenv
NUXT_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN=your-private-storefront-token
NUXT_JUDGEME_SHOP_DOMAIN=your-original-store.myshopify.com
NUXT_JUDGEME_API_TOKEN=your-judge-me-private-api-token
```

`NUXT_JUDGEME_API_TOKEN` 是 Judge.me 的 **Private API Token**，只允许存在于服务器环境变量中，绝不能使用 `NUXT_PUBLIC_` 前缀、提交到 Git 或注入浏览器。可在 Judge.me Admin 的 **Settings → Integrations → View API tokens** 找到。

店铺域名必须与该 Token 所属的 Judge.me 店铺匹配。服务优先使用服务端变量 `NUXT_JUDGEME_SHOP_DOMAIN`；未设置或为空白时兼容回退到 `NUXT_SHOPIFY_STORE_DOMAIN`，发送请求前会去除协议和路径。Shopify 改名后，Judge.me 可能仍显示原始随机域名，应将 API tokens 页面显示的 Shop domain 填入此独立变量，不要为此修改 Shopify 域名。根据 [Judge.me 官方 API 文档](https://judge.me/help/en/articles/8409180-using-judge-me-api)，商品查询、评价列表及星级计数均在服务端请求的查询参数中携带 `shop_domain` 和 `api_token`，不使用 `X-Api-Token` 请求头。带凭据的上游 URL 不得记录到日志或转发给浏览器。

## 评价加载失败排查

| 本站状态 | 含义 | 处理方式 |
|---|---|---|
| 503 / `Judge.me reviews are not configured` | 店铺域名或 Token 未配置 | 补齐当前运行环境的配置 |
| 503 / `Judge.me reviews are not configured correctly` | Judge.me 返回 401/403，认证或访问权限被拒绝 | 核对 Judge.me 后台的店铺域名与对应 Private API Token、接口访问权限 |
| 502 / `Judge.me reviews are temporarily unavailable` | 其它上游错误、网络异常或响应解析失败 | 检查服务端网络与 Judge.me 服务状态，稍后重试 |

修改本地 `.env.development` 后重启 `pnpm dev`；部署环境需要更新服务端环境变量并重启/重新部署。重新请求 `/api/judge-me/reviews?productId=gid:%2F%2Fshopify%2FProduct%2F8797993369735&pageIndex=0&pageSize=6`，确认返回 200 且评价内容、分页和星级统计正常。

2026-09-14 确认的根因：Shopify 使用 `ozero-store.myshopify.com`，Judge.me API tokens 页面仍登记原域名 `gv1j1n-cf.myshopify.com`。沿用新 Shopify 域名会返回 401，并被旧路由转换为 502。配置 `NUXT_JUDGEME_SHOP_DOMAIN=gv1j1n-cf.myshopify.com` 后，同一商品的商品查询、评价列表和五档星级统计全部返回 200，当前已发布评价为 0 条。部署环境也需设置此变量。错误响应不会包含上游响应正文、Token 或带凭据的 URL，也不会把认证失败伪装成“暂无评价”。

## Data flow

```
PDP → useProductDetail → /api/shopify/recommendations → Storefront productRecommendations
PDP → useProductReviews → /api/judge-me/reviews → Judge.me Product + Reviews APIs
```

推荐查询接收 Shopify Product GID，并以当前 storefront market 的 country/language 执行 `productRecommendations`。PDP 的 “You may also like” 区块按返回顺序最多展示 4 件商品，桌面与移动端、Shopify 与 mock 模式均适用；不足 4 件时按实际数量展示。无推荐或请求失败时返回空数组，页面保留区块但不显示商品卡。

Judge.me 路由从 Shopify Product GID 中提取数字 external ID，先转换为 Judge.me internal product ID，再取：

- 当前页已发布评价；
- 1–5 星的已发布评价计数，用于评分均值与分布；
- 非隐藏评价图片。

评价正文在 adapter 中转换为纯文本，未发布、隐藏图片和服务端凭据均不会到达浏览器。Judge.me 故障或未配置时，PDP 的评价区按既有错误状态展示，并可重试；mock 模式则继续使用本地 Tarbo-shaped fixture。

两条 server route 均设置 `public, max-age=60, s-maxage=300`，以减少第三方请求。

## Verification

相关单测覆盖 Shopify recommendations 映射、Judge.me GID/内部 ID 转换、已发布评价与各星级统计、稳定评价类型适配，以及非 mock composable 不再调用 Tarbo reviews API。

评价回归测试额外覆盖 Judge.me 独立域名优先和空值回退、所有上游请求携带认证参数、Token 特殊字符编码、401/403 在商品/列表/计数阶段的分类、其它故障保留 502，以及错误响应不泄露上游凭据。运行：

```bash
pnpm test test/unit/config/judge-me-runtime.test.ts test/unit/services/judge-me/reviews.test.ts test/unit/server/judge-me-reviews.test.ts
pnpm test
pnpm build:dev
```

2026-09-14 实测：以商品 `8797993369735` 调用真实 Judge.me 服务，7 个上游请求均返回 200，评价列表及各星级计数均为空/零。构建后的本站 `/api/judge-me/reviews` 同样返回 200、`reviews: []`、`totalCount: 0`、`pageSize: 6`、`hasMore: false`，成功缓存头正常。独立域名配置、服务调用及路由的 13 个相关回归测试通过；全量 192 个测试文件、1092 个测试通过，`pnpm build:dev` 及修改文件的 ESLint 检查通过。
