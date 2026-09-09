# Shopify PDP recommendations and Judge.me reviews

在 Shopify 模式（`NUXT_PUBLIC_USE_MOCK=false`）下，PDP 的推荐商品和评价分别从 Shopify Storefront API 与 Judge.me 读取。页面和组件只接收现有的稳定 `ProductCard`、`ProductReviewsPage` 类型，不读取任一第三方的原始字段。

## Configuration

```dotenv
NUXT_SHOPIFY_STORE_DOMAIN=your-store.myshopify.com
NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN=your-private-storefront-token
NUXT_JUDGEME_API_TOKEN=your-judge-me-private-api-token
```

`NUXT_JUDGEME_API_TOKEN` 是 Judge.me 的 **Private API Token**，只允许存在于服务器环境变量中，绝不能使用 `NUXT_PUBLIC_` 前缀、提交到 Git 或注入浏览器。可在 Judge.me Admin 的 **Settings → Integrations → View API tokens** 找到。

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
