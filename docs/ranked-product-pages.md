# Best Sellers 与 New Arrivals 商品榜单页

## 页面与入口

- `/best-sellers`：按销量排序的热卖商品页。
- `/new-arrivals`：按创建时间从新到旧排列的新品页。
- 首页 Best Sellers 与 New Arrivals 模块均显示 `View All` / 对应语言文案，并分别进入上述页面。
- 日文、韩文市场继续由 Nuxt i18n 生成 `/ja/...`、`/ko/...` 本地化路径。

## 数据来源与排序

线上 Shopify 模式通过 `getShopifyProducts()` 获取商品，每页 12 件：

- Best Sellers 使用 `BEST_SELLING`，保留 Shopify 返回的权威销售排序。
- New Arrivals 使用 `CREATED_AT` 且 `reverse=true`，由 Shopify 服务端按创建时间倒序。

本地 Mock 模式继续使用首页的 `bestSellers` / `newArrivals` fixtures。新品只有在每一项都包含可解析的 `createDate` 时才执行倒序；任一日期缺失或无效时，整个列表保留 fixture 原始顺序，避免部分排序产生误导。

## 页面复用

`RankedProductsPage` 复用 PLP 的以下组件与状态：

- `CollectionHeader`
- `CollectionGrid`
- `LoadMoreButton`
- `ErrorState` 与 `EmptyState`

榜单页使用 Shopify 全商品排序接口，而该接口不提供 Collection facets 或精确总数，因此不显示没有可靠数据支撑的分类筛选。商品仍使用 cursor 增量加载，并通过 `?page=N` 恢复已加载深度。总数未知时只展示已加载数量；到达最后一页后展示精确的最终数量。

## SEO 与缓存

- 两页均生成本地化 title、description、Open Graph 字段、canonical、上一页/下一页链接和 Breadcrumb JSON-LD。
- `?page=N` 使用自引用 canonical；其他查询参数不进入 canonical。
- 页面加入公开 HTML 缓存规则与静态 sitemap URL，更新频率标记为 daily。

## 主要文件

- `app/pages/best-sellers.vue`
- `app/pages/new-arrivals.vue`
- `components/collection/RankedProductsPage.vue`
- `composables/useRankedProducts.ts`
- `utils/ranked-products.ts`

## 验证

相关单元测试覆盖：

- Shopify 两种排序参数。
- Mock 新品日期完整与不完整时的排序策略。
- cursor 追加、深分页恢复与最终总数。
- PLP 共享组件、分页 canonical 与首页跳转入口。
- 精确总数未知时的标题和 Load More 文案。

运行：

```bash
pnpm test
pnpm typecheck
pnpm build:dev
```
