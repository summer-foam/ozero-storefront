# Shopify 分类页规格筛选

## 分类页筛选

颜色和尺码来自当前市场、当前分类未筛选时的 Shopify `collection.products.filters`。颜色排在尺码前，选项保留 Shopify 返回顺序，同一规范值只展示一次。计数为零的选项和没有有效选项的分组会隐藏。

| 分组 | 选项 | URL |
| --- | --- | --- |
| Color / Colour | 当前分类配置的颜色 | `spec_5=Yellow,Black%20Gray` |
| Size | 当前分类配置的尺码 | `spec_6=XL` |
| Price | 最低价 / 最高价，支持小数和单边范围 | `price=12.5-80` |
| Availability | In stock only | `availability=in-stock` |

URL 和筛选请求使用 Shopify `input.variantOption.value`，显示名称使用市场语言对应的 Shopify 标签。颜色优先使用 Shopify 色块图片，其次使用 Shopify 色值，再按规范颜色名匹配站内预设色值。无匹配色值时显示可点击的文字选项。旧链接继续可用，`spec_5` 的 `11/12/13` 分别对应 `Black/Sand/Navy`，`spec_6` 的 `21/22/23` 分别对应 `S/M/L`。例如 `?spec_5=11&spec_6=22` 会选中 Black 和 M，再次点击可取消。

同组多选为 OR，跨组和价格、可售状态为 AND。桌面侧栏和移动端抽屉打开时，带有效筛选的分组默认展开，空筛选时全部收起。修改筛选或排序返回第一页，清空、刷新和浏览器前进/后退均沿用 URL 状态。Featured 使用系列默认顺序，Best Selling 使用 `BEST_SELLING`，Date, New to Old 使用 `CREATED` 加 `reverse`。

## Shopify 配置前提

在目标店铺安装 Shopify 官方免费 **Search & Discovery**，在 Filters 中启用 **Availability、Price、Color、Size**，颜色和尺码的来源选择商品选项。颜色选项名称支持 `Color` 或 `Colour`，尺码选项使用 `Size`。新增语言时，确认 Shopify 返回的筛选输入继续使用相同的规范值。

2026-09-09 已在开发店铺 `gv1j1n-cf.myshopify.com` 完成配置：店主安装 Search & Discovery 后，新增并保存商品选项来源的 Color、Size，保留 Availability 和 Price。商品已有 Black、Sand、Navy 及 S、M、L 数据，无需补造商品变体。初始 Storefront API 只返回 Availability 和 Price，未启用的 Color 条件曾被 Shopify 忽略；配置完成后，真实规格条件已生效。

开启后可直接查询 `collection.products.filters`，确认 `filter.v.option.color` 或 `filter.v.option.colour` 及 `filter.v.option.size`，再核对真实组合筛选结果。API 对非空结果中的缺失规格筛选配置会报错，避免把未筛选的全部商品显示成已筛选结果。

## 数据链路

`useCollection` → `getShopifyCollectionByHandle` → `/api/shopify/catalog` → Storefront `collection.products(filters: [ProductFilter!])`。

- `services/adapters/shopify-spec.adapter.ts` 转换 Shopify 动态分组、历史 URL ID、价格范围和可售状态计数。
- 分类元数据与商品列表并行请求。当前链接启用了颜色筛选，且元数据确认选项名为 `Colour` 时，商品列表用实际选项名重新请求一次。Tarbo mock 沿用自身规格 ID。
- 请求使用独立的分类查询选项类型；服务端验证结构化筛选 JSON，拒绝负数、倒置价格、未知结构及错误排序参数。
- 分类查询使用 `ProductCollectionSortKeys`，不再复用根级 `products` 的 `query` 和 `ProductSortKeys`。
- 价格上限从当前市场的未筛选元数据取得，切换市场会重新加载；旧 mock 的 120 不作为 Shopify 定价上限。
- 总数从 Shopify Availability facet 的匹配计数取得：未筛选时合计可售与不可售；In stock only 时只取可售计数。不能取得完整总数时，分页请求报错，不使用当前页长度伪造总数。
- 每次取 12 件商品并跟随 `endCursor`；加载更多请求下一页，不再重复拉取前 N 件或在 250 件截断。深分页链接按游标恢复已展示页。
- 加载更多失败保留当前列表，可重试相同游标；筛选、分类或市场改变后，旧追加请求不会覆盖新结果。

Availability 对应 Shopify `availableForSale`，不等价于仓库库存大于零。当前测试商品采用 `CONTINUE` 库存策略，允许超卖的商品仍属于可售；本次不修改该策略。

## 验证

回归测试覆盖动态选项、色块及文字回退、旧 URL、`Colour` 请求修正、组合条件、输入校验、计数、小数价格、游标分页、超过 250 件的深链接、追加失败重试和 mock 链路。

```sh
pnpm test
pnpm typecheck
pnpm build:dev
node scripts/shopify-collection-smoke.mjs --live
```

真实店铺验证应覆盖当前分类实际返回的颜色、尺码、组合筛选、价格、可售状态、三种排序、空结果、分页去重，以及桌面和移动端操作与 URL 恢复。

只读 smoke 脚本默认连接 `http://localhost:3000` 的 `men` 系列，可用 `COLLECTION_SMOKE_BASE_URL`、`COLLECTION_SMOKE_HANDLE` 覆盖。验证时选择同时包含有效颜色和尺码选项的非空分类。脚本从返回的分组取值，独立读取全部商品详情，比对筛选结果与商品选项，并检查计数、分页及排序接口。

### 2026-09-09 初次接入验证记录

初次接入的本地验证共通过 134 个测试文件、638 项用例、类型检查、开发环境构建和改动文件 ESLint。后台配置完成后的只读 smoke 结果如下。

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
