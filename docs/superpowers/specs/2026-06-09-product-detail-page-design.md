# 商品详情页(PDP)设计文档

**日期:** 2026-06-09
**状态:** 已确认,待实现
**参考:** `docs/ozero-homepage-visual-prompt.md`;PDP 形态参考 lululemon / Arc'teryx / Satisfy

---

## 1. 目标与范围

为 OZERO 海外 DTC 商城开发完整的商品详情页,替换现有 `app/pages/product/[slug].vue` 占位实现。视觉走"均衡风":图片主导的画廊 + 清晰的购买盒 + 适度编辑/技术段,全程遵循品牌规范(黑白灰为底、橙色 `#FFA300` 仅用于激活态/小标记、MiSans、扁平无重阴影、`container` + `py-16`)。

### 范围内

- 完整 PDP 视图(面包屑、画廊、购买盒、编辑段、功能图标行、规格手风琴、评价摘要、相关商品)
- 颜色 + 尺码变体选择,价格/可用性随变体联动
- **真正可用的本地加入购物车**:扩展 cart store、建实 CartDrawer、头部角标
- SEO:title/description/canonical/OG + Product 与 BreadcrumbList JSON-LD
- 纯层单元测试(adapter / util)

### 范围外(Phase 2)

- 真实评价后端(本期评价 = 星级摘要 + 2~3 条占位评论)
- 独立购物车页 / 结算业务逻辑 / 登录 / 库存实时校验
- **购物车 localStorage 持久化**(本期用内存态 Pinia;后期用插件补,不影响当前设计)

### 数据策略

mock 原始数据**经过 adapter** 映射,跑通 `page → composable → api/mock → adapter → 组件` 数据流。与现有首页/PLP 的占位风格一致,但显式走 adapter 层,后端接好后只替换数据源(`useProductDetail` 内的 mock 取数换成 `getProductDetail`)。

---

## 2. 页面结构

`app/pages/product/[slug].vue` 自上而下组合(白色头部,非 hero;`definePageMeta` 不设 `heroHeader`):

1. **面包屑** — `ui/Breadcrumb.vue`(通用)
2. **首屏两栏** — 桌面 ~60/40,移动单列
   - 左:`product/ProductGallery.vue`
   - 右:`product/ProductPurchasePanel.vue`(吸顶)
3. **编辑段** — 复用现有 `sections/EditorialBanner.vue`,传商品故事文案
4. **功能图标行** — `product/ProductFeatureRow.vue`(4 项,Arc'teryx 式)
5. **规格手风琴** — `product/ProductSpecs.vue`(`UAccordion`:材料&保养 / 技术规格 / 版型)
6. **评价摘要** — `product/ProductReviews.vue`(星级 + 占位评论)
7. **相关商品** — 泛化后的 `sections/ProductGridSection.vue`(`:products`),复用 `ProductCard`

### 响应式

| 区块 | 桌面 | 平板 | 移动 |
|---|---|---|---|
| 画廊 | 2 列滚动栅格 | 2 列 | 滑动轮播 + 圆点 |
| 首屏布局 | 60/40 两栏 | 两栏 | 单列(图在上) |
| 功能图标行 | 4 列 | 2 列 | 2 列 |
| 相关商品 | 4 列 | 2 列 | 2 列 |

---

## 3. 组件清单

### 新增 `components/product/`

| 组件 | 职责 | 主要 props |
|---|---|---|
| `ProductGallery.vue` | 桌面多图滚动栅格 / 移动滑动轮播 | `images: string[]`, `alt: string` |
| `ProductPurchasePanel.vue` | 吸顶购买盒,管理选中颜色/尺码/数量,触发加购 | `product: ProductDetail` |
| `ColorSelector.vue` | 颜色色块单选 | `colors`, `modelValue` |
| `SizeSelector.vue` | 尺码 pill 单选 + 尺码指南链接 | `sizes`, `modelValue` |
| `QuantityStepper.vue` | 数量加减 | `modelValue`, `min`, `max` |
| `ProductFeatureRow.vue` | 功能图标 + 标题 + 短描述网格 | `features: ProductFeature[]` |
| `ProductSpecs.vue` | 规格手风琴 | `groups: ProductSpecGroup[]` |
| `ProductReviews.vue` | 星级摘要 + 占位评论 | `rating?`, `reviews?` |

### 新增 `components/ui/`

- `Breadcrumb.vue` — 通用面包屑,`items: { label, to? }[]`

### 复用 / 修改现有

- `sections/EditorialBanner.vue` — 直接复用(已具 eyebrow/title/body/cta/image props)
- `sections/ProductGridSection.vue` — **泛化**:新增可选 `products?: ProductCard[]`,有则渲染传入数据,无则回退现有占位(向后兼容,首页不受影响)
- `product/ProductCard.vue` — 直接复用

### 交互态(遵循 visual-prompt)

- 图片 hover `scale(1.03–1.05)`,`duration-300/500`
- 选中颜色/尺码、激活态用 `#FFA300`
- 未选尺码时 ADD TO BAG 禁用,用 `#E2E2E2`
- 加购按钮黑底白字(橙色仅作小标记/激活)

---

## 4. 数据层

### 4.1 `types/product.ts` 扩展

保留现有 `ProductCard`、`ProductDetail`,为 `ProductDetail` 增加字段,并新增小接口:

```ts
export interface ProductColor { id: string; name: string; swatch?: string; image?: string }
export interface ProductSize { id: string; label: string }
export interface ProductVariant { skuId: string; colorId: string; sizeId: string; price: number; available: boolean }
export interface ProductFeature { icon: string; title: string; description: string }
export interface ProductSpec { label: string; value: string }
export interface ProductSpecGroup { title: string; items: ProductSpec[] }
export interface ProductRating { average: number; count: number }

export interface ProductDetail extends ProductCard {
  description: string          // 已有
  subtitle: string
  images: string[]
  colors: ProductColor[]
  sizes: ProductSize[]
  variants: ProductVariant[]
  features: ProductFeature[]
  specGroups: ProductSpecGroup[]
  rating?: ProductRating
}
```

### 4.2 `services/adapters/product.adapter.ts`

`mapProductDetail` 扩展映射新字段,沿用 `raw?.x ?? fallback` 风格与安全默认(数组缺省 `[]`,对象缺省 `undefined`)。保持现有测试通过,新增覆盖新字段与默认值的用例。

### 4.3 `services/mock/product.mock.ts`(新)

1~2 个 **raw 形态**(后端字段命名)的手套商品 fixture,按 slug 取(带默认回退),供 composable 使用。图片用 Unsplash,延续项目占位风格。

### 4.4 `composables/useProductDetail.ts`(新)

- `fetchBySlug(slug)`:取 mock fixture → `mapProductDetail` → 返回 `ProductDetail`
- 相关商品:返回占位 `ProductCard[]`
- 页面侧用 `useAsyncData('product-' + slug, ...)` 包裹,SSR 友好
- **后端切换点**:此处把 mock 取数替换为 `services/api/product.ts` 的 `getProductDetail`

### 数据流

```
product/[slug].vue
  → useAsyncData → useProductDetail.fetchBySlug(slug)
    → product.mock 取 raw → mapProductDetail(raw) → ProductDetail
  → 组件接收 typed props(绝不直接访问后端字段)
```

---

## 5. 购物车接入(最小可用,内存态)

| 文件 | 改动 |
|---|---|
| `stores/cart.ts` | 新增 `addItem(item)`:按 skuId(`productId+colorId+sizeId`)合并累加数量,并 `open()` |
| `components/cart/CartDrawer.vue` | 建实:条目列表(标题/变体/数量/价格)、小计、空态、"前往结算"链接(`/cart` 或 `/checkout`) |
| `app/layouts/default.vue` | 挂载 `<CartDrawer />`,绑定 store `isOpen` |
| `components/layout/AppHeader.vue` | 购物袋按钮 → `cartStore.open()`;`count > 0` 时显示橙色角标 |

- `CartItem`(`types/cart.ts`)已有 `id/productId/skuId/title/quantity/price`。**决定不改 `CartItem` 类型**:加购时把变体拼进 `title`(形如 `Thermal Pro Glove — Black / M`),抽屉直接展示,保持类型稳定。
- 购买盒:选中颜色 + 尺码后方可加购;缺尺码则按钮禁用。

---

## 6. 纯工具 + SEO/Schema

### 6.1 `utils/price.ts`

新增 `formatPriceLabel(amount, currency)` → 品牌格式 `HKD 380`(`${currency} ${amount}`)。**不改**现有 `formatPrice`。组件统一用 `formatPriceLabel` 渲染价格,与 `ProductCard` 现有 `{{ currency }} {{ price }}` 风格一致。

### 6.2 `utils/variant.ts`(新,纯函数)

- `findVariant(variants, colorId, sizeId): ProductVariant | undefined`
- `resolvePrice(product, colorId, sizeId): number`(命中变体取变体价,否则基础价)
- `isVariantAvailable(variants, colorId, sizeId): boolean`

### 6.3 `utils/schema.ts`

新增 `buildProductSchema({ name, image, description, price, currency, availability, url })` 与 `buildBreadcrumbSchema(items)`,基于现有 `compactObject` 过滤空值,返回 JSON-LD 对象。

### 6.4 页面 SEO

- `useSeoMeta`:`title`(经 `buildPageTitle`)、`description`、按商品覆盖 `ogImage`(商品主图绝对 URL)
- `useHead`:注入 Product + BreadcrumbList 两段 `application/ld+json`
- canonical / og:url 由 `@nuxtjs/seo` 依据 title/description + `site` 配置自动推断

---

## 7. 测试(`pnpm test` 纯层)

| 文件 | 覆盖 |
|---|---|
| `test/unit/adapters/product.adapter.test.ts` | 扩展:新字段映射 + 缺省默认值 |
| `test/unit/utils/variant.test.ts`(新) | `findVariant` / `resolvePrice` / `isVariantAvailable` 命中与缺省 |
| `test/unit/utils/price.test.ts` | 新增 `formatPriceLabel` 用例 |
| `test/unit/utils/schema.test.ts` | 新增 `buildProductSchema` / `buildBreadcrumbSchema` 用例 |

构建级闸门仍为 `pnpm build:dev`。

---

## 8. 文件影响清单

**新增(12):**
`components/product/{ProductGallery,ProductPurchasePanel,ColorSelector,SizeSelector,QuantityStepper,ProductFeatureRow,ProductSpecs,ProductReviews}.vue`、`components/ui/Breadcrumb.vue`、`composables/useProductDetail.ts`、`services/mock/product.mock.ts`、`utils/variant.ts`

**修改(~9):**
`app/pages/product/[slug].vue`、`types/product.ts`、`services/adapters/product.adapter.ts`、`stores/cart.ts`、`components/cart/CartDrawer.vue`、`components/layout/AppHeader.vue`、`app/layouts/default.vue`、`components/sections/ProductGridSection.vue`、`utils/{price,schema}.ts`

**测试:** 上述第 7 节。

---

## 9. 约束与原则(对齐 CLAUDE.md)

- 页面/组件**不直接访问后端字段**,一律经 adapter
- **组件不调 API**;数据由 composable 自上而下传入(购物车为全局 store,组件可读写 store)
- 全局状态仅放 store,页面/组件局部状态(选中变体、数量)留在本地
- 图片用 `<NuxtImg>`;样式优先 `@nuxt/ui` → 项目组件 → 全局 CSS
- 命名:`PascalCase` 组件、`useXxx.ts` composable、`xxx.adapter.ts` adapter
- **代码内标注 `TODO` 注释**,至少覆盖:mock 取数处、adapter 中后端字段待确认处、后端切换点(`useProductDetail`)、Phase 2 项(评价后端、购物车 localStorage 持久化)。便于后续接后端时快速定位。
