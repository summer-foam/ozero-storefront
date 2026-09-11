# Shopify 首页精选集合

首页 “Shop by Category” 区块通过 Shopify Storefront API 读取 `home_featured_collection` Metaobject。每条 Active 记录引用一个现有 Collection，运营人员可以调整集合成员、标题、图片和展示顺序，无需修改 Nuxt 页面代码。

## 店铺配置

2026-09-07 已使用 Shopify CLI 在 `gv1j1n-cf.myshopify.com` 创建以下商家自有 Metaobject 定义：

- Name：`Homepage featured collection`
- Type：`home_featured_collection`
- Storefront access：`PUBLIC_READ`
- Publishable capability：启用

定义包含两个字段：

| Name | Key | Shopify 类型 | 必填 | 用途 |
|---|---|---|---|---|
| Collection | `collection` | Collection reference | 是 | 首页分类卡引用的产品系列 |
| Sort order | `sort_order` | Integer | 否 | 数字越小越靠前；未填写或无效值排在最后 |

已创建并激活四条初始记录：

| Handle | Collection | Sort order |
|---|---|---:|
| `winter-gloves` | Winter Gloves | 1 |
| `sport` | Sport & Training | 2 |
| `work` | Work | 3 |
| `accessories` | Accessories | 4 |

Shopify CLI 的 Admin API 回读确认四条记录均为 `ACTIVE`，且引用分别解析到对应 Collection。

## 读取流程

```text
Shopify home_featured_collection Metaobjects
  → Storefront GraphQL
  → GET /api/shopify/featured-collections
  → shopify-home-featured-collection adapter
  → useHomePage()
  → CategoryTiles
```

服务端查询只选择 Collection 的 `id`、`handle`、`title`、`description` 和 `image`。Adapter 负责过滤损坏引用、按 `sort_order` 稳定排序、去重并映射为前端 `Category` 类型，页面和组件不会访问 Shopify 原始字段。

接口使用与首页 Banner 相同的私有 Storefront Token。对应 Headless/Custom App 需要：

- `unauthenticated_read_metaobjects`
- `unauthenticated_read_product_listings`

服务端响应缓存 60 秒，共享缓存 5 分钟；后台调整后最多可能需要约 5 分钟才反映到页面。

## 回退行为

以下情况会先回退到迁移前的 Shopify 全部集合列表：首页其他区块保持可用：

- `home_featured_collection` 定义不存在；
- 没有 Active 记录；
- 所有记录的 Collection 引用均无效；
- Storefront 内容接口暂时失败。

如果 Shopify 集合目录也失败或返回空列表，则继续回退到原有本地 Category fixture。

非 mock 模式下，Best Sellers 或 New Arrivals 的 Shopify 查询失败或返回空列表时，对应商品列表保持为空，不再展示本地示例商品；`products` 与 Best Sellers 保持一致。两个商品区块独立处理失败，成功的区块继续展示真实商品，其他首页区块正常加载，单个商品接口失败不会让整个首页进入错误态。

`NUXT_PUBLIC_USE_MOCK=true` 时仍直接使用原有本地 Home/Category/Product fixtures，不请求 Shopify 精选集合。

## 商品回退回归验证

2026-09-11 移除非 mock 模式的商品 fixtures 回退，保留上述分类回退。测试覆盖商品接口同时失败、同时为空、单个区块失败或为空、真实商品正常返回，以及 mock 模式原有数据映射。

```bash
pnpm test test/unit/composables/useHomePage.shopify.test.ts test/unit/composables/useHomePage.test.ts
pnpm build:dev
```

验证结果：上述两个测试文件共 16 个用例通过，`pnpm build:dev` 构建通过。

## 后续维护

- 调整顺序：修改记录的 `sort_order`。
- 替换卡片：修改记录的 `collection` 引用。
- 暂时隐藏卡片：将记录状态改为 Draft。
- 新增卡片：创建一条记录，设置 Collection reference、排序值并发布为 Active。
- Collection 的标题和图片来自被引用对象。四张生成产品图已上传并设置为 Shopify Collection 图片，首页优先使用后台图片，本地素材仅在后台缺图时备用。发布记录与维护方式见 [首页分类产品配图](home-category-images.md)。

Shopify 参考：[Metaobjects](https://shopify.dev/docs/apps/build/metaobjects)、[Storefront API Metaobjects query](https://shopify.dev/docs/api/storefront/2026-07/queries/metaobjects)、[Collection reference union](https://shopify.dev/docs/api/storefront/2026-07/unions/MetafieldReference)。
