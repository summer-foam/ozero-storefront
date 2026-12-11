# Best Sellers、New Arrivals 与 Only at OZERO 商品列表页

## 页面与入口

- `/best-sellers` 展示运营编排的热卖商品，集合不可用时按全店销量排序。
- `/only-at-ozero` 展示 `only-at-ozero` 智能集合，沿用 Shopify 集合排序。
- `/new-arrivals`：按创建时间从新到旧排列的新品页。
- 首页商品区块的 `Shop All` 链接进入对应语言的列表页。
- 日文、韩文市场继续由 Nuxt i18n 生成 `/ja/...`、`/ko/...` 本地化路径。

## 数据来源与排序

线上 Shopify 模式下，首页每个榜单加载 8 件商品，榜单页每页加载 12 件。

- Best Sellers 优先读取 `best-sellers` 集合，使用 `COLLECTION_DEFAULT` 保留后台手动顺序。集合不存在、未发布到网站使用的销售渠道、为空或初始请求失败时，自动回退到全店 `BEST_SELLING`。首页的回退请求也失败时，热卖区块以空列表继续加载页面。
- New Arrivals 使用 `CREATED_AT` 和 `reverse=true`，由 Shopify 服务端按创建时间倒序。
- Only at OZERO 首页展示集合前 8 件可见商品，集合为空、未发布或暂时不可用时隐藏区块。直达列表页时，集合缺失或为空会显示空态，请求故障会显示重试入口。

本地 Mock 模式继续使用首页的 `bestSellers` / `newArrivals` fixtures。新品只有在每一项都包含可解析的 `createDate` 时才执行倒序；任一日期缺失或无效时，整个列表保留 fixture 原始顺序，避免部分排序产生误导。

## 在 Shopify 后台维护 Best Sellers

1. 打开 Shopify 后台的 **Products → Collections**，创建 **Best Sellers** 集合或打开现有集合。在搜索引擎列表设置中确认 URL handle 为 `best-sellers`。
2. 将商品排序设为 **Manually**，添加所需商品并拖拽调整顺序，然后保存。首页展示排在最前面的 8 件可见商品。
3. 在 **Publishing** 中将集合发布到网站使用的 Storefront 销售渠道，例如 **Headless**。确认相关商品也发布到该渠道，并在目标市场可见。
4. 修改后检查首页和 `/best-sellers`。目录服务端缓存和页面共享缓存的有效期各为 5 分钟，HTML 共享缓存允许额外 60 秒的后台刷新窗口。多层缓存可能依次过期，因此实际展示更新时间取决于各层刷新时间。

## 在 Shopify 后台维护 Only at OZERO

在符合条件的商品上将 `custom.only_at_ozero` 设为 true。将智能集合和符合条件的商品发布到网站使用的 Storefront 销售渠道，并确认目标市场可见。元字段定义、智能集合和渠道发布的首次配置见 [Shopify CLI 操作手册](../scripts/shopify/only-at-ozero/README.md)。Mock 模式下展示现有热卖 fixture 的前 4 件商品。

## 页面复用

`RankedProductsPage` 复用 PLP 的以下组件与状态：

- `CollectionHeader`
- `CollectionGrid`
- `LoadMoreButton`
- `ErrorState` 与 `EmptyState`

榜单按 cursor 增量加载，并通过 `?page=N` 从首屏恢复已加载深度。Best Sellers 在初始加载时选定数据源，后续的 Load More 沿用同一数据源。恢复深分页时，如果集合查询中途失败，会从全店销量榜的第一页重新恢复。Load More 遇到请求失败会保留已加载商品，供用户重试同一游标。

榜单通过 Shopify 商品连接读取分页信息，Best Sellers 集合无需配置 availability 筛选器。总数未知时展示已加载数量，到达最后一页后展示最终数量。

## SEO 与缓存

- 两页均生成本地化 title、description、Open Graph 字段、canonical、上一页/下一页链接和 Breadcrumb JSON-LD。
- `?page=N` 使用自引用 canonical；其他查询参数不进入 canonical。
- 页面加入公开 HTML 缓存规则与静态 sitemap URL，更新频率标记为 daily。

## 主要文件

- `app/pages/best-sellers.vue`
- `app/pages/new-arrivals.vue`
- `app/pages/only-at-ozero.vue`
- `components/collection/RankedProductsPage.vue`
- `composables/useRankedProducts.ts`
- `utils/ranked-products.ts`

## 验证

相关单元测试覆盖：

- Shopify 人工排序、自动回退和新品排序参数。
- Mock 新品日期完整与不完整时的排序策略。
- cursor 追加、深分页恢复与最终总数。
- PLP 共享组件、分页 canonical 与首页跳转入口。
- 精确总数未知时的标题和 Load More 文案。

运行：

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build:dev
```
