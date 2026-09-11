# Shopify 分类页规格筛选

## 恢复范围

恢复接入 Shopify 前的筛选分组、顺序、色块及 URL 参数：

| 分组 | 选项 | URL |
| --- | --- | --- |
| Color | Black / Sand / Navy | `spec_5=11,12,13` |
| Size | S / M / L | `spec_6=21,22,23` |
| Price | 最低价 / 最高价，支持小数和单边范围 | `price=12.5-80` |
| Availability | In stock only | `availability=in-stock` |

选项来自用户确认的历史筛选契约，不自动加入 Shopify 商品中的其他颜色、`One Size` 或导入时产生的 `(Variant N)` 尺码。同组多选为 OR，跨组和价格、可售状态为 AND。选项没有匹配商品时返回空结果，不更改商品本身的规格、库存或价格。

桌面侧栏和移动端抽屉继续共用现有组件。修改筛选或排序返回第一页；清空、刷新和浏览器前进/后退沿用 URL 状态。Featured 使用系列默认顺序，Best Selling 使用 `BEST_SELLING`，Date, New to Old 使用 `CREATED` 加 `reverse`。

## Shopify 配置前提

在目标店铺安装 Shopify 官方免费 **Search & Discovery**，在 Filters 中启用 **Availability、Price、Color、Size**；Color、Size 的来源选择商品选项。商品选项名称使用 `Color`、`Size`，历史值保持英文拼写。新增语言时，需确认商品选项翻译不会改变筛选输入匹配。

2026-09-09 已在开发店铺 `gv1j1n-cf.myshopify.com` 完成配置：店主安装 Search & Discovery 后，新增并保存商品选项来源的 Color、Size，保留 Availability 和 Price。商品已有 Black、Sand、Navy 及 S、M、L 数据，无需补造商品变体。初始 Storefront API 只返回 Availability 和 Price，未启用的 Color 条件曾被 Shopify 忽略；配置完成后，真实规格条件已生效。

开启后可直接查询 `collection.products.filters`，确认 `filter.v.option.color` 和 `filter.v.option.size` 存在，再核对真实组合筛选结果。API 对非空结果中的缺失规格筛选配置会报错，避免把未筛选的全部商品显示成已筛选结果。

## 数据链路

`useCollection` → `getShopifyCollectionByHandle` → `/api/shopify/catalog` → Storefront `collection.products(filters: [ProductFilter!])`。

- `services/adapters/shopify-spec.adapter.ts` 保存历史 ID、标签、色块映射，并转换 Shopify 的价格范围和可售状态计数。
- 请求使用独立的分类查询选项类型；服务端验证结构化筛选 JSON，拒绝负数、倒置价格、未知结构及错误排序参数。
- 分类查询使用 `ProductCollectionSortKeys`，不再复用根级 `products` 的 `query` 和 `ProductSortKeys`。
- 价格上限从当前市场的未筛选元数据取得，切换市场会重新加载；旧 mock 的 120 不作为 Shopify 定价上限。
- 总数从 Shopify Availability facet 的匹配计数取得：未筛选时合计可售与不可售；In stock only 时只取可售计数。不能取得完整总数时，分页请求报错，不使用当前页长度伪造总数。
- 每次取 12 件商品并跟随 `endCursor`；加载更多请求下一页，不再重复拉取前 N 件或在 250 件截断。深分页链接按游标恢复已展示页。
- 加载更多失败保留当前列表，可重试相同游标；筛选、分类或市场改变后，旧追加请求不会覆盖新结果。

Availability 对应 Shopify `availableForSale`，不等价于仓库库存大于零。当前测试商品采用 `CONTINUE` 库存策略，允许超卖的商品仍属于可售；本次不修改该策略。

## 验证

回归测试覆盖旧选项及色块、组合条件、输入校验、计数、小数价格、旧 URL、真实游标分页、超过 250 件的深链接、追加失败重试和原 mock 链路。

```sh
pnpm test
pnpm typecheck
pnpm build:dev
node scripts/shopify-collection-smoke.mjs --live
```

真实店铺验证应包括：Men 未筛选总数、Sand、M、Sand + M、Black OR Navy、价格、可售状态、三种排序、空结果、分页无重复，以及桌面/移动端操作和 URL 恢复。

只读 smoke 脚本默认连接 `http://localhost:3000` 的 `men` 系列，可用 `COLLECTION_SMOKE_BASE_URL`、`COLLECTION_SMOKE_HANDLE` 覆盖。脚本独立读取全部商品详情，比对颜色/尺码筛选结果与商品选项，并检查计数、分页及排序接口。

本次本地验证：134 个测试文件、638 项用例通过，类型检查、开发环境构建及改动文件 ESLint 通过。后台配置完成后的完整只读 smoke 已通过：

| Men 查询 | 实际商品数 |
| --- | ---: |
| 未筛选，遍历所有游标页 | 43 |
| Sand | 5 |
| M | 14 |
| Sand + M | 2 |
| Black OR Navy | 36 |
| Available | 43 |
| 不可能匹配的价格范围 | 0 |

结果已与独立读取的商品详情选项逐项比对，计数一致、分页无重复，三种排序正常。单独的价格 20–35 查询返回 6 件；Sand + M + 价格 10–40 + Available 返回 `everyday-knit-glove` 1 件，US/EN 和 JP/JA 两个上下文均通过。

九个分类页（women、men、beanie-scarf、sport、work、sale、winter-gloves、accessories、ski-gloves）均返回 HTTP 200 与 Color/Size 元数据，包括两个空系列。桌面页面确认六个历史选项出现，加载更多由 12 件变为 24 件并写入 `page=2`；点击 Sand + M 得到 2 件，刷新后保持，清空恢复 43 件，浏览器后退恢复原组合和 2 件结果。

参考：[Shopify 分类筛选](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/products-collections/filter-products)、[分类排序类型](https://shopify.dev/docs/api/storefront/latest/enums/ProductCollectionSortKeys)。
