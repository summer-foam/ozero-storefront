# Mock PDP 商品目录与去重策略

## 目标

开发环境中的公开商品卡曾只有 `thermal-pro-glove` 拥有完整详情。其他已知 slug 会复制该商品并替换 `keyName`，导致卡片标题、价格、图片与 PDP 不一致，也让 sitemap 暴露大量近似重复页面。

当前实现改为一份规范化 mock 商品目录：公开商品卡、PDP 精确查询和 sitemap 都从同一目录读取。目录覆盖首页、Best Sellers、New Arrivals、PLP、搜索结果、搜索推荐、账户收藏和购物车推荐，共 48 个唯一商品。

## 数据流

```text
商品卡 fixture
  ↓
services/mock/product.mock.ts
  ├─ 规范化 canonical slug
  ├─ 保留卡片标题 / 价格 / 主图，并统一 mock 首发币种为 USD
  ├─ 生成唯一 SKU、规格、描述、卖点和技术参数
  └─ 校验完整性
      ├─ listMockProducts(surface) → 各公开商品卡
      ├─ fetchRawProduct(slug) → PDP
      └─ listProductSlugs() → sitemap
```

页面和组件仍只消费 adapter 后的稳定 `ProductCard` / `ProductDetail` 类型；mock 原始字段不会进入页面层。

## 完整商品标准

商品只有同时满足以下条件才可由 PDP 返回并进入 sitemap：

- slug、标题、主图和币种非空；
- 价格大于 0；
- 有非空的独立描述；
- 至少有一张详情图；
- 至少有一个变体，并且每个变体都有 SKU。

目录从卡片记录保留标题、价格和主图，mock 首发统一使用 USD，避免与站点 Header/Trust 文案产生币种冲突。缺失的详情字段会按商品用途生成，包括商品描述、subtitle、分类、颜色、尺码、SKU、功能卖点、材质/养护、性能和版型参数。SKU 使用 `OZ-{SLUG}-{SOURCE}` 格式，因此跨商品唯一；PDP 购买区会显示当前规格的 SKU，Product JSON-LD 也使用默认变体 SKU。已有 mock review fixture 的商品会同步注入评分摘要，保证顶部评分、评论区和结构化数据一致。

## 重复 slug 处理

以下卡片实际描述同一个商品，统一到更明确的 canonical slug：

| 旧 slug | canonical slug |
|---|---|
| `touchscreen-gloves` | `touchscreen-running-gloves` |
| `ski-gloves` | `insulated-ski-gloves` |

卡片输出直接使用 canonical slug。旧 slug 不做详情别名，也不进入 sitemap；直接访问会由 PDP 的空结果分支返回真正的 HTTP 404。

旧占位详情 `thermal-pro-glove` 不再公开。当前目录只接受精确 slug，未知 slug 不再复制任何默认商品。

## Sitemap 行为

`server/api/__sitemap__/urls.ts` 继续调用 `listProductSlugs()`，但该函数现在只返回：

- 目录中存在的 canonical slug；
- 通过完整性校验的商品；
- 排序且去重后的稳定列表。

因此，占位商品、退役 slug、未知 slug 和不完整记录不会生成索引 URL。

## 回归测试

`test/unit/mocks/product.mock.test.ts` 覆盖：

- 每个公开 surface 的商品卡都有匹配 PDP；
- 标题、价格、图片、币种和 slug 与卡片一致；
- 每个商品都有描述、图片和 SKU；
- sitemap slug 唯一且全部完整；
- 全目录 SKU 和 PDP SEO 指纹不重复；
- 未知、退役和旧占位 slug 返回空结果，从而触发页面 404。

重点验证命令：

```bash
pnpm test test/unit/mocks/product.mock.test.ts test/unit/composables/useProductPurchase.test.ts
pnpm typecheck
pnpm test
pnpm build:dev
```

## Phase 2 切换点

接入真实后端时，用真实商品列表替换 `listMockProducts()` 的 surface 输出，用商品详情接口替换 `fetchRawProduct()`，并让 sitemap 从可公开且完整的后端商品列表生成。页面、组件、adapter 稳定类型和 404 分支无需改变。
