# Shopify 测试商品目录

## 目的与范围

2026-09-07 将仓库内 canonical mock 商品目录导入 Shopify 测试店铺 `gv1j1n-cf.myshopify.com`，供 Shopify Headless 商品、库存、购物车与结账链路联调使用。

商品来源不是单一 fixture。导入以 `services/mock/product.mock.ts` 的 `listProductSlugs()`、`fetchRawProduct()` 为准，并通过 `services/adapters/product.adapter.ts` 的 `mapProductDetail()` 读取前端稳定模型。这样与 Home、PLP、PDP、Search 和 sitemap 使用的是同一份去重后的 canonical catalog。

## 导入规则

| Shopify 字段 | 本地来源或规则 |
| --- | --- |
| Title / handle | `ProductDetail.title` / `ProductDetail.slug` |
| Description | 商品描述、Features 和 Specifications 合并为 HTML |
| Vendor | `OZERO` |
| Product type | canonical category title，缺失时为 `Gloves` |
| Status | `ACTIVE` |
| Options | `Color`、`Size` |
| Variant SKU / price | canonical variant 的 `skuId` / `price` |
| Inventory | canonical variant 的 `maxQuantity`，写入“商店地点” |
| Inventory policy | 所有测试变体使用 `CONTINUE`，确保 0 库存测试数据仍可下单 |
| Media | 远程 mock 图片直接导入；`public/` 下的本地图片先 staged upload，再关联商品 |
| Tags | `ozero-local-mock`、`test-data`、分类 slug |

Shopify 不允许同一商品出现完全相同的 option combination。少量 mock SKU 的 Color/Size 组合重复时，后续重复项的 Size 会追加 `(Variant N)`；原 SKU、价格和库存保持不变。

## 发布目标

所有商品均发布到以下 Web 渠道：

- 在线商店（Online Store）
- Ozero Headless

POS 未包含在本次发布范围。

## 验证结果

导入后的 Admin GraphQL 全量核验结果：

- 商品：48 / 48 为 `ACTIVE`
- 变体：67 个；无缺失 SKU；无非正数价格
- 渠道：48 / 48 发布到 Online Store，48 / 48 发布到 Ozero Headless
- 媒体：48 / 48 至少有一张图片，所有媒体状态均为 `READY`
- 库存：保留 canonical mock 数量；`heated-touch-glove` 与 `thermal-liner-glove` 为 0 库存，但变体策略为 `CONTINUE`
- 导入错误、发布错误、本地图片上传错误：0

可在 Shopify Admin 使用标签 `ozero-local-mock` 筛选本批测试商品。

## 币种注意事项

canonical mock 将商品币种统一为 `USD`，但目标 Shopify 店铺在导入时的默认币种为 `CNY`。Admin API 的商品变体价格金额由店铺默认币种解释，因此本次保留了 mock 的数值金额，但 Shopify 中显示为 CNY（例如 mock `29 USD` 对应 Shopify `29.00 CNY`）。本次任务未修改店铺币种，也未扩展到 Shopify Markets 固定 USD 价；后续正式联调前需要单独确认币种与 Markets 定价策略。

## 产品系列

2026-09-07 按 `config/storefront-collections.ts` 的前端路由契约创建 9 个手动产品系列。系列标题、handle 和描述与项目配置一致，商品成员由导入时写入的 canonical 分类标签确定。

| Handle | 标题 | 分配规则 | 商品数 |
| --- | --- | --- | ---: |
| `women` | Women | `winter-gloves`、`sport`、`accessories`、`work` 的并集 | 43 |
| `men` | Men | `winter-gloves`、`sport`、`accessories`、`work` 的并集 | 43 |
| `beanie-scarf` | Beanie & Scarf | 项目规则当前为空 | 0 |
| `sport` | Sport & Training | `sport` | 8 |
| `work` | Work | `work` | 8 |
| `sale` | Sale | 项目规则当前为空 | 0 |
| `winter-gloves` | Winter Gloves | `winter-gloves` | 17 |
| `accessories` | Accessories | `accessories` | 10 |
| `ski-gloves` | Ski Gloves | `winter-gloves` | 17 |

所有系列均发布到在线商店（Online Store）和 Ozero Headless，未发布到 POS。逐系列核验时，非空系列的实际成员与对应标签集合完全相等，缺失和多余商品均为 0；两个空系列的实际商品数均为 0。

canonical 目录中另有 4 个 `gloves` 商品和 1 个 `liners` 商品。它们不属于 `ALL_MOCK_CATEGORY_KEYS`，因此未被自动加入 Women 或 Men；这与当前前端集合规则一致，避免扩大配置定义的商品范围。

## Storefront API 联调验证

2026-09-07 使用 `.env.development` 的私有 Storefront token 完成 Nuxt 服务端目录联调：

- 私有 token 仅由 Nuxt server route 使用，并通过 `Shopify-Storefront-Private-Token` 请求头发送；公开 token 使用的 `X-Shopify-Storefront-Access-Token` 不适用于该配置。
- Shopify 的 `ProductConnection` 必须通过 `nodes` 读取商品字段；根级 `products` 和 `collection.products` 查询均遵循此结构。
- `GET /api/shopify/catalog?operation=collection&handle=men&first=12&country=US&language=EN` 返回 HTTP 200、集合 `men` / `Men` 和 12 件商品。
- `GET /api/shopify/catalog?operation=products&first=2&country=US&language=EN` 返回 HTTP 200 和 2 件商品。

认证 header 与 GraphQL connection 结构均有单元测试覆盖，避免再次被统一的 502 catalog 错误掩盖。

## 运维边界

- 这是测试目录，不应直接作为生产商品主数据。
- 后续批量更新或清理时必须以 `ozero-local-mock` 标签和 handle 双重确认目标，避免影响人工创建的商品。
- 产品系列为手动系列；新增商品不会仅凭标签自动进入系列，需要按同一映射规则重新同步。
- 商品同步使用 Shopify Admin GraphQL [`productSet`](https://shopify.dev/docs/api/admin-graphql/latest/mutations/productSet)，本地文件使用 [`stagedUploadsCreate`](https://shopify.dev/docs/api/admin-graphql/latest/mutations/stagedUploadsCreate) 后再关联商品。
