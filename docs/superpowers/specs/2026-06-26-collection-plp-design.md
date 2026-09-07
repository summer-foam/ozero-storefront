# Collection / PLP 设计文档

> 日期:2026-06-26 · 状态:已确认设计,待实现
> 目标:实现商品列表页 `/collections/[slug]` 与集合索引页 `/collections`,替换现有占位页。

## 1. 背景与目标

当前 `app/pages/collections/[slug].vue` 与 `app/pages/collections/index.vue` 均为占位实现:
- `[slug].vue` 仅渲染 slug 文本 + 空的 `ProductGridSection`。
- `index.vue` 使用硬编码分类数组。

本次交付一个真实可用的 Collection/PLP 体验:

- 分类头部(标题、描述、Banner、商品总数)
- 商品网格(复用 `ProductCard`:图、标题、价格)
- 筛选 Filter(价格区间 + 规格/颜色,来自 `GetSpecs` facets)
- 排序 Sort(综合 / 价格升降 / 新品 / 销量)
- "Load More" 翻页(后端页码制,`?page=` 同步 URL)
- 面包屑导航
- 空状态(分类无商品 / facet 无匹配)
- 集合索引页 `/collections`(全部分类入口,接真实分类树)
- SEO:`BreadcrumbList` schema、canonical、分页 `rel prev/next`

## 2. 已定决策

| 议题 | 决策 |
|---|---|
| 数据来源 | **Mock 优先 + `NUXT_PUBLIC_USE_MOCK` 开关**:给 `getCategoryProducts`/`getSpecs` 加 mock 分支,UI 可独立开发、CI 稳定;`=false` 切真实后端。 |
| 翻页方式 | **"Load More" 按钮** + `?page=` 同步 URL(支持 `rel prev/next` 与 SEO)。 |
| 筛选范围 | **仅做后端支持的筛选**:价格区间(`minPrice`/`maxPrice`)+ 规格/颜色(`specList`,来自 `GetSpecs`)。**不做"可用性/库存"**(后端无此参数)。 |

### 延后项(留 TODO 占位)

- **卡片快速加购/悬浮加购**:`ProductCard` 当前无加购能力,卡片保持图/标题/价格现状,快速加购留 TODO 到后续。
- **`sortBy` 整数枚举值**:定义稳定 `SORT_OPTIONS` 键,整数映射加 `TODO` 待线上核实后再切 `USE_MOCK=false`。

## 3. 架构与数据流

遵循项目既定分层:`app/pages → composable → services/api → services/adapters → types → components`。

```
/collections/[slug]  ──读取──> route.params.slug + route.query (sort, page, price, spec_<id>)
        │
        ├─ useCollection(slug)  ← 新建 composable,统一编排
        │     ├─ getCategories()      → 按 slug 找分类元信息(标题/描述/商品数/banner/seo)
        │     ├─ getSpecs()           → 筛选 facets(specVMs + maxPrice)   【新 api + mock】
        │     └─ getCategoryProducts(body) → 分页商品 【新 mock 分支】
        │
        └─ adapters → 稳定 types → 组件
```

- **URL 即状态源**:sort/page/price/spec 全部存 `route.query`。`useRouter().push` 更新 query,composable 监听并重新拉取。可分享、SEO 友好、后退可用。
- **Load More 累加**:维护已加载页数组,"加载更多" 令 `page` 自增并追加 `redisProductModels`;`totalCount`/`pageCount` 控制按钮显隐。
- **URL 编码约定**:
  - `sort=<key>`(如 `price-asc`),由 `SORT_OPTIONS` 映射成后端 `sortBy` 整数。
  - `price=<min>-<max>`(如 `price=10-80`)。
  - 规格:每个规格一个 query 键 `spec_<specId>=<valueId>,<valueId>`(逗号分隔多选)。
  - `page=<n>`,缺省为 1。

## 4. 数据层新增/改动

| 文件 | 改动 |
|---|---|
| `services/api/category.ts` | `getCategoryProducts` 增加 `useMock` 短路分支,返回 `collection-products.fixture.json`。 |
| `services/api/spec.ts`(新) | `getSpecs()`,带 `useMock` 分支返回 `specs.fixture.json`。 |
| `services/mocks/collection-products.fixture.json`(新) | 模拟 `GetCategroysProduct` 响应信封(`redisProductModels`/`pageCount`/`totalCount` 等)。 |
| `services/mocks/specs.fixture.json`(新) | 模拟 `GetSpecs` 响应(`specVMs`/`maxPrice`)。 |
| `services/adapters/spec.adapter.ts`(新) | `RawSpec`(specVM)→ 稳定 `FilterFacet`;导出 `maxPrice`。 |
| `services/adapters/collection.adapter.ts`(新) | 解包 `GetCategroysProduct` → `{ products: ProductCard[], totalCount, pageCount }`,复用 `product.adapter` 卡片映射。 |
| `services/adapters/category.adapter.ts` | 已能映射 `Category`;如需 `description`/`banner`/`seo` 字段,扩展 `mapCategory` 与 `Category` 类型(向后兼容,字段可选)。 |
| `types/collection.ts`(新) | `CollectionResult`、`CollectionFilters`、`SortKey`、`SORT_OPTIONS`。 |
| `types/spec.ts`(新) | `FilterFacet`、`FilterFacetValue`。 |
| `composables/useCollection.ts`(新) | 编排取数 + Load More 累加 + URL query ↔ filters 互转。 |

### sortBy 映射(待核实)

```ts
// TODO(backend): 核实 GetCategroysProduct 的 sortBy 整数枚举后再切 USE_MOCK=false
export const SORT_OPTIONS = {
  'featured':      0, // 综合
  'price-asc':     1, // 价格升
  'price-desc':    2, // 价格降
  'newest':        3, // 新品
  'best-selling':  4, // 销量
} as const
```

## 5. 组件(新建于 `components/collection/`)

| 组件 | 职责 |
|---|---|
| `CollectionHeader.vue` | 面包屑 + 标题 + 描述 + 可选 banner + 商品总数 |
| `CollectionToolbar.vue` | 结果计数、排序 `<USelect>`、移动端"筛选"触发器 |
| `CollectionFilters.vue` | 价格区间 + 规格/颜色 facets;桌面侧边栏,移动端 `USlideover` 滑出层 |
| `CollectionGrid.vue` | 商品网格(复用 `ProductCard`)+ `ProductCardSkeleton` 加载态 |
| `LoadMoreButton.vue` | 计数感知的"加载更多" + 加载 spinner |

原样复用:`ProductCard`、`Breadcrumb`、`EmptyState`、`ErrorState`、`ProductGridSkeleton`。
样式沿用既定 token:`tracking-[0.1em]` 标签、`tracking-[0.15em]` CTA、`container`、区块交替节奏(参 `docs/home-typography-layout-checklist.md`)。

## 6. 页面装配

### `/collections/[slug]`
```
CollectionHeader (面包屑 + 标题 + 描述 + banner + 总数)
└ container
  ├─ CollectionToolbar (计数 / 排序 / 移动筛选触发)
  └─ grid: [ CollectionFilters 侧栏 | CollectionGrid + LoadMoreButton ]
       空态 → EmptyState;错误 → ErrorState(重试);加载 → 骨架
```

### `/collections`
硬编码数组 → `getCategories()` → `CategoryTiles`,带加载骨架 + 空状态,保留 SEO。

## 7. SEO

- `useSeoMeta`:title/description 取分类 `seoTitle`/`seoDescription`(回退标题);canonical 指向**干净** `/collections/[slug]`(不含筛选/页码)。
- `BreadcrumbList` JSON-LD:Home → Collections → 分类。
- `useHead` 输出 `rel="prev"`/`rel="next"`,由 `?page=` 驱动。

## 8. 各状态

- 加载:骨架网格(`ProductCardSkeleton` × n)。
- 空:无商品 / facet 无匹配 → `EmptyState`。
- 错误:`ErrorState` + 重试。
- 筛选/排序变更刷新时禁用交互,避免竞态。

## 9. 测试

按 `docs/testing-roadmap.md`,单测覆盖纯函数层:
- `spec.adapter` / `collection.adapter` 映射(含空值/缺省)。
- URL query ↔ `CollectionFilters` 编解码工具(`SORT_OPTIONS`、price、spec 多选)。

## 10. 验收清单(对应需求)

- [ ] 分类头部(标题、描述、Banner、商品总数)
- [ ] 商品网格(ProductCard)
- [ ] 筛选(价格区间、规格/颜色)
- [ ] 排序(综合/价格升降/新品/销量)
- [ ] Load More 翻页(含 loading)
- [ ] 面包屑导航
- [ ] 空状态
- [ ] 集合索引页 `/collections`
- [ ] SEO:BreadcrumbList schema、canonical、分页 rel
