> 历史文档：本页描述迁移前的 Tarbo 接入。当前分支已移除 Tarbo runtime 和本地旧账户 API；当前运行边界见 [Tarbo runtime 清理](tarbo-runtime-cleanup.md)。

# PDP API 接入

PDP 入口保持 `app/pages/product/[slug].vue` 的现有调用方式不变：页面仍通过 `useProductDetail().fetchBySlug(slug)` 获取稳定的 `ProductDetail`，组件不直接读取 Tarbo 原始字段。

## 接口

| 用途 | Tarbo 接口 | 代码入口 |
|---|---|---|
| 商品详情 | `GET /api/product/GetProductDetailDataSource?keyName={slug}` | `getProductDetail` |
| 商品评价分页 | `POST /api/Review/GetProductReview` | `getProductReviews` / `useProductReviews` |
| 商品视频分页 | `POST /api/product/GetProductVideo` | `getProductVideos` / `useProductDetail().fetchVideos` |

详情接口的请求参数使用 `keyName`；可选的 `utm_campaign`、`promotionId`、`eventId` 由调用方按营销场景追加。视频请求体使用 `{ productId, pageIndex, pageSize }`，评价请求体使用 `{ productId, page: { pageIndex, pageSize } }`。

## 字段映射

- `productSKUInfos` 映射为可购买的 `variants`，并从 `stockQuantity`、`sellingPrice`、`originalPrice` 和 `discount*` 归一化库存与价格。
- `productSKUSpecs` + `productSKUSpecValues` 映射颜色、尺码及 SKU 关联；规格值字典既支持后端返回 ID，也支持文档中示例的名称/色值。
- `detailInfo.specificationsDictionary` 映射为 `specGroups`；`detailInfo.description/detail/detailWAP` 提供详情描述，`fiveDescription` 在没有显式 feature 列表时作为 PDP Details 内容。
- SKU 的 `coverImage` 和 `images[].maxUrl` 映射为商品画廊图片，重复地址会被去重。
- `review` 映射为 `ProductDetail.rating`；完整评价列表继续由 `useProductReviews` 分页加载。
- `videoModels` 与 `videoVMs` 映射为统一的 `ProductVideo[]`；详情响应没有视频时，生产模式会按第一页调用 `GetProductVideo` 补齐，视频请求失败不会让有效 PDP 失败。

## Mock 与真实模式

`NUXT_PUBLIC_USE_MOCK=true` 时，商品详情和相关商品继续使用本地 fixture，视频分页返回空页，不会意外请求线上接口。关闭 mock 后，PDP 详情和详情响应中的推荐商品使用 Tarbo 数据；没有推荐商品时返回空列表，不回退到本地 mock。

## 验证

```bash
pnpm test
pnpm typecheck
```

Tarbo HTTP 契约测试位于 `test/unit/api/tarbo-client.msw.test.ts`，字段映射测试位于 `test/unit/adapters/product.adapter.test.ts` 和 `test/unit/adapters/video.adapter.test.ts`。
