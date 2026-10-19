# Collection / PLP

Collection 包含分类入口页和单分类商品列表页：

- `/collections/all`：全部分类入口，展示顶级分类及子分类。
- `/collections/[slug]`：单分类 PLP，支持筛选、排序、Load More 和商品卡快速操作。
- `/collections`：继续由 `nuxt.config.ts` 的 `routeRules` 301 重定向到首页。

## 商品图片显示

分类 PLP、Best Sellers 和 New Arrivals 列表页显式开启 `CollectionGrid` 的 `containImages`，透传至 `ProductCard` 的 `containImage`。主图和悬停替换图均采用 `object-contain`，图片服务同步使用 `fit="contain"`，避免生成缩略图时提前裁切；取消图片悬停放大，保留淡入淡出切图及 3:4 卡片比例。不同比例的图片周围可能出现留白。其他复用商品卡的位置保持默认显示方式。

修改前的已提交版本保存在本地备份分支 `backup/plp-images-before-change-20261019`。

## 路由与职责

| 路由 | 文件 | 功能 |
|---|---|---|
| `/collections/all` | `app/pages/collections/all.vue` | 分类入口、loading/empty/error、canonical、BreadcrumbList |
| `/collections/[slug]` | `app/pages/collections/[slug].vue` | 分类头部、筛选排序、商品网格、Load More、分页 SEO |
| `/collections` | `nuxt.config.ts` | 301 到 `/` |

静态 `all.vue` 的路由优先级高于 `[slug].vue`，因此 `all` 不会再被当作普通分类 slug。

## 数据流

```text
app/pages/collections/[slug].vue
  → useCollection(slug)
  → getCategories / getSpecs / getCategoryProducts
  → category / spec / collection adapters
  → Category / SpecData / CollectionResult
  → CollectionHeader / Filters / Grid / ProductCard

app/pages/collections/all.vue
  → useCollectionsIndex()
  → getCategories()
  → mapCategory()（递归 children）
  → CollectionIndexGrid
```

页面和组件只读取稳定类型。Tarbo 的 `childeCategroys`、`adsVMs`、SKU 库存等原始字段只在 adapter/API 层处理。

## 分类元数据与 Banner

- `mapCategory()` 递归映射 `childeCategroys` 为 `Category.children`。
- `findCategoryBySlug()` 可定位任意层级分类，子分类 PLP 不再退回 humanised slug 标题。
- `config/storefront-collections.ts` 维护站内导航、首页和活动素材明确使用、但分类树不一定返回的营销集合。后端分类元数据始终优先；只有注册过的 slug 才允许使用营销集合兜底，因此任意未知 slug 仍返回 404。
- 兜底只补充稳定的前端 `Category` 元数据，请求商品时仍把原始 slug 作为 `keyName` 传给真实后端，不会把不同集合静默改写为另一个接口参数。
- `GetCategroysProduct.adsVMs[]` 的第一张有效图片已映射为 `CollectionResult.banner`；`CollectionHeader` 的视觉展示当前仍停用，启用前不要把数据映射误判为已渲染 Banner。
- 分类 `imageUrl` 保留给分类卡片，不与 PLP 横幅混用。

## URL 筛选契约

筛选、排序和页码均保存在 query 中；默认值省略。

| 参数 | 格式 | 示例 |
|---|---|---|
| `sort` | `featured` / `best-selling` / `newest` | `?sort=best-selling` |
| `page` | 大于等于 1 的整数 | `?page=3` |
| `price` | `min-max`，支持单边范围 | `?price=50-200`、`?price=50-`、`?price=-200` |
| `availability` | `in-stock` | `?availability=in-stock` |
| `spec_<id>` | 逗号分隔 value id | `?spec_5=11,12` |

`utils/collection-filters.ts` 是 URL 和请求 body 的唯一转换入口。非页码筛选变化会把 `page` 重置为 1。

### 排序映射

| 前端 key | 文案 | `sortBy` |
|---|---|---|
| `featured` | Featured | `2` |
| `best-selling` | Best Selling | `0` |
| `newest` | Date, New to Old | `1` |

Apifox 原始导出的 `SortBy` 定义仅列出 `[0, 1]`，且没有成员说明，因此该定义已经落后于线上实现。2026-09-01 已通过 Tarbo 线上分类页 `https://www.tarbo.com/category/bras` 的当前 bundle 与公开分类请求交叉验证：页面选项明确使用 Featured=`2`、Best Selling=`0`、Date, New to Old=`1`，默认值为 `2`。线上页面使用同源代理 `/api/category/getCategoryProduct` 和小写 `sortby`；本项目继续遵循现有共享后端 Apifox 契约 `/api/Categroy/GetCategroysProduct` 与 `sortBy` 字段，不要求后端改动。

旧链接中的 `?sort=price-asc` 或 `?sort=price-desc` 会安全回退到 Featured，不再向后端发送未验证的排序值。

### 排序控件可访问性

桌面工具栏与移动端筛选抽屉的排序选择器都使用 `Sort products` 作为可访问名称。可见的 `Sort by` / `Sort By` 文案保持不变，但辅助技术不再依赖未关联的相邻文本来识别组合框。

## 可用性筛选

`GetCategroysProduct` 没有库存筛选参数。为避免只过滤“已加载页面”造成错误总数，启用 `availability=in-stock` 时采用前端精确聚合：

1. 先获取第一页和后端 `pageCount`。
2. 以最多 4 个并发请求分批获取剩余页。
3. 使用 adapter 归一化后的 `ProductCard.available` 过滤全部结果。
4. 重新计算前端 `totalCount` 和 `pageCount`，再按当前 `page` 展示。

该策略以准确性优先，并只在用户启用库存筛选时产生额外请求。如果真实分类规模增大，应监控请求数量与响应时间；在后端不可修改的前提下，不应退回“不准确但更快”的当前页过滤。

## Load More

- 深链首次进入 `?page=N` 时加载 1…N 页，保证刷新和分享链接能恢复累积结果。
- 点击 Load More 时只请求下一页并追加，不重新请求前面页面。
- 商品按 id/slug 去重，防止后端分页重叠。
- `pending` 处理首屏/筛选变化，`loadingMore` 单独驱动按钮和追加 skeleton。
- 追加请求失败时保留已经加载的商品，在按钮区域显示内联错误，并将操作切换为 `TRY AGAIN`；重试成功后才更新页码 URL。
- 浏览器回到较小页码时，视图按 `page * 12` 截取已经缓存的结果。

## ProductCard

商品卡支持：

- 主图、`hoverImage` 淡入切换和 reduced-motion。
- 标题、现价、划线原价。
- 单 SKU 且有库存：`QUICK ADD`，直接写入 Pinia cart 并打开 Cart Drawer。
- 多 SKU 或需要选择规格：`CHOOSE OPTIONS`，进入 PDP。
- 无库存：非交互 `SOLD OUT`。

快速操作按钮与商品链接是兄弟节点，避免 button 嵌套 link。`ProductCard.quickAdd` 只由 adapter 在“商品总共只有一个有效 SKU 且该 SKU 可购买”时生成；多个 SKU 即使只剩一个有货也不会替用户自动选择。

## `/collections/all`

`useCollectionsIndex()` 通过分类 API 和 adapter 提供递归分类树。`CollectionIndexGrid` 展示：

- 顶级分类图片、标题、商品数和 PLP 链接。
- 子分类列表及各自商品数。
- 缺图 fallback、键盘 focus、响应式 2/4 列布局。

页面包含 loading skeleton、错误重试、空状态、canonical 和 `Home → Collections` BreadcrumbList。

## Mock 行为

默认 `NUXT_PUBLIC_USE_MOCK=true`。`applyMockCollectionQuery()` 会对 fixture 执行与请求一致的：

- 分类、价格和规格过滤；
- Featured、Best Selling、Date, New to Old 排序；
- 过滤后分页；
- Banner、SKU、库存和规格元数据保留。

Mock 环境中的营销集合使用同一注册表定义确定性聚合：`women` / `men` 聚合现有四类 fixture 商品，`beanie-scarf` / `sale` 是有效但当前为空的集合。真实后端环境不使用这些 Mock 聚合规则。`ski-gloves` 已从注册表移除，首页 Mock 横幅改为链接到 `winter-gloves`。

fixture 的分类归属、销量、创建时间和 SKU 数据用于本地演示，不代表真实商品数据。

## SEO

PLP 输出 title、description、BreadcrumbList、canonical、prev 和 next：

- 第一页 canonical：`/collections/{slug}`。
- 第 N 页 canonical：`/collections/{slug}?page=N`，保持分页自引用。
- filter/sort 参数从 canonical 中移除，但保留当前页码。
- 第 2 页的 prev 指向不带 `?page=1` 的第一页 URL。
- BreadcrumbList 的分类节点始终指向分类第一页。
- 分类元数据和商品分页会在页面输出 SEO 前完成解析；不存在的分类 slug 在 SSR 阶段抛出 Nuxt 404，在客户端导航时通过 `showError()` 进入同一全局错误页，避免 setup Promise 产生未捕获异常，也不再生成可索引的空 PLP。
- 当请求页码大于当前 `pageCount` 时，以 302 重定向到最后一个有效页；筛选和排序参数继续保留。空分类的最后有效页按第 1 页处理。
- `nuxt.config.ts` 从同一营销集合注册表生成静态 sitemap URL，保证 Header、Footer 和活动素材中的动态集合路由进入 sitemap；新增站内营销集合时只需更新一处注册表。

分页重定向使用 302 而不是永久重定向，因为分类总页数会随商品上下架和筛选结果变化。重定向完成后，canonical、prev 和 next 均依据规范化后的页码生成。

`/collections/all` 使用独立 canonical 和 BreadcrumbList。

## 仍需真实环境确认

1. `keyName` 是否在所有分类层级都接受分类 key，而不只是搜索关键词。
2. `minPrice/maxPrice=0` 是否稳定表示“无该侧边界”。

这些限制来自现有共享后端契约，前端不得依赖新增后端参数。

## 测试

重点测试文件：

- `test/unit/composables/useCollection.test.ts`
- `test/unit/composables/useCollectionsIndex.test.ts`
- `test/unit/api/category.test.ts`
- `test/unit/adapters/category.adapter.test.ts`
- `test/unit/adapters/collection.adapter.test.ts`
- `test/unit/adapters/product.adapter.test.ts`
- `test/unit/components/collection/CollectionIndexGrid.test.ts`
- `test/unit/components/collection/CollectionFilters.test.ts`
- `test/unit/components/collection/CollectionToolbar.test.ts`
- `test/unit/components/collection/LoadMoreButton.test.ts`
- `test/unit/components/product/ProductCard.test.ts`
- `test/unit/config/storefront-collections.test.ts`
- `test/unit/pages/collection-page.test.ts`
- `test/unit/utils/collection-filters.test.ts`

合并前执行：

```bash
pnpm test
pnpm typecheck
pnpm build:dev
```
