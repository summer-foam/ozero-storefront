# 商品详情页(PDP)实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 用真实可用的本地加入购物车 + 颜色/尺码变体 + SEO 的完整商品详情页,替换 `app/pages/product/[slug].vue` 占位实现。

**Architecture:** mock 原始数据经 adapter 映射为稳定 `ProductDetail`,经 `useProductDetail` composable + `useAsyncData` 传入页面;页面组合画廊、吸顶购买盒、编辑段、功能行、规格手风琴、评价、相关商品;购买盒写入扩展后的 Pinia cart store,头部角标 + CartDrawer 展示。纯层(adapter/util)用 vitest TDD,UI 用 `pnpm build:dev` 验证。

**Tech Stack:** Nuxt 4、Vue 3 `<script setup>`、Pinia、@nuxt/ui、@nuxt/image、@nuxtjs/seo、Tailwind、vitest。

**对应设计:** `docs/superpowers/specs/2026-06-09-product-detail-page-design.md`

**约定提醒:**
- 在 mock 取数处、adapter 后端字段待确认处、`useProductDetail` 后端切换点、Phase 2 项,均留 `// TODO:` 注释。
- 价格统一用 `formatPriceLabel`(`HKD 380` 风格)。
- 组件不直接访问后端字段(经 adapter);组件可读写全局 cart store;局部状态留本地。
- 每次 `git commit` 前 `.claude` 的 PreToolUse 钩子会跑 `pnpm test`,须保持绿色。
- Windows / PowerShell 环境;命令用 `pnpm`。

---

## File Structure

**新增:**
- `utils/variant.ts` — 变体纯函数(查找/价格/可用性)
- `services/mock/product.mock.ts` — raw 形态商品 fixture + 取数函数
- `composables/useProductDetail.ts` — slug→ProductDetail + 相关商品
- `components/product/QuantityStepper.vue` — 数量加减
- `components/product/ColorSelector.vue` — 颜色单选
- `components/product/SizeSelector.vue` — 尺码单选 + 尺码指南
- `components/product/ProductGallery.vue` — 画廊
- `components/product/ProductPurchasePanel.vue` — 吸顶购买盒(组合上面三件 + 加购)
- `components/product/ProductFeatureRow.vue` — 功能图标行
- `components/product/ProductSpecs.vue` — 规格手风琴
- `components/product/ProductReviews.vue` — 评价摘要
- `components/ui/Breadcrumb.vue` — 通用面包屑
- `test/unit/utils/variant.test.ts`

**修改:**
- `types/product.ts` — 扩展 `ProductDetail` + 新增小接口
- `services/adapters/product.adapter.ts` — `mapProductDetail` 扩展
- `utils/price.ts` — 新增 `formatPriceLabel`
- `utils/schema.ts` — 新增 `buildProductSchema` / `buildBreadcrumbSchema`
- `stores/cart.ts` — 新增 `addItem`
- `components/cart/CartDrawer.vue` — 建实
- `components/layout/AppHeader.vue` — 角标 + 打开抽屉
- `app/layouts/default.vue` — 挂载 CartDrawer
- `components/sections/ProductGridSection.vue` — 接收 `:products`
- `app/pages/product/[slug].vue` — 完整页面
- `test/unit/adapters/product.adapter.test.ts`、`test/unit/utils/price.test.ts`、`test/unit/utils/schema.test.ts` — 扩展

---

## Task 1: 扩展商品类型

**Files:**
- Modify: `types/product.ts`

- [ ] **Step 1: 替换文件内容**

```ts
export interface ProductCard {
  id: string
  slug: string
  title: string
  image: string
  price: number
  currency: string
}

export interface ProductColor {
  id: string
  name: string
  swatch?: string
  image?: string
}

export interface ProductSize {
  id: string
  label: string
}

export interface ProductVariant {
  skuId: string
  colorId: string
  sizeId: string
  price: number
  available: boolean
}

export interface ProductFeature {
  icon: string
  title: string
  description: string
}

export interface ProductSpec {
  label: string
  value: string
}

export interface ProductSpecGroup {
  title: string
  items: ProductSpec[]
}

export interface ProductRating {
  average: number
  count: number
}

export interface ProductDetail extends ProductCard {
  description: string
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

- [ ] **Step 2: 提交**(类型在后续任务被构建验证)

```bash
git add types/product.ts
git commit -m "feat(pdp): extend ProductDetail with variants, features, specs"
```

---

## Task 2: 变体纯函数 + 测试(TDD)

**Files:**
- Create: `utils/variant.ts`
- Test: `test/unit/utils/variant.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { describe, it, expect } from 'vitest'
import { findVariant, resolvePrice, isVariantAvailable } from '../../../utils/variant'
import type { ProductDetail, ProductVariant } from '../../../types/product'

const variants: ProductVariant[] = [
  { skuId: 'sku-bk-m', colorId: 'black', sizeId: 'm', price: 380, available: true },
  { skuId: 'sku-bk-l', colorId: 'black', sizeId: 'l', price: 400, available: false },
]

const product = { price: 350, variants } as ProductDetail

describe('findVariant', () => {
  it('returns the matching variant', () => {
    expect(findVariant(variants, 'black', 'm')?.skuId).toBe('sku-bk-m')
  })
  it('returns undefined when no match', () => {
    expect(findVariant(variants, 'grey', 'm')).toBeUndefined()
  })
})

describe('resolvePrice', () => {
  it('uses the variant price when matched', () => {
    expect(resolvePrice(product, 'black', 'l')).toBe(400)
  })
  it('falls back to base price when unmatched', () => {
    expect(resolvePrice(product, 'grey', 's')).toBe(350)
  })
})

describe('isVariantAvailable', () => {
  it('is true for an available variant', () => {
    expect(isVariantAvailable(variants, 'black', 'm')).toBe(true)
  })
  it('is false for an unavailable variant', () => {
    expect(isVariantAvailable(variants, 'black', 'l')).toBe(false)
  })
  it('is false when no variant matches', () => {
    expect(isVariantAvailable(variants, 'grey', 'm')).toBe(false)
  })
})
```

- [ ] **Step 2: 运行,确认失败**

Run: `pnpm test -- variant`
Expected: FAIL（找不到 `utils/variant`）

- [ ] **Step 3: 实现**

```ts
import type { ProductDetail, ProductVariant } from '~~/types/product'

export function findVariant(
  variants: ProductVariant[],
  colorId: string,
  sizeId: string
): ProductVariant | undefined {
  return variants.find(v => v.colorId === colorId && v.sizeId === sizeId)
}

export function resolvePrice(product: ProductDetail, colorId: string, sizeId: string): number {
  return findVariant(product.variants, colorId, sizeId)?.price ?? product.price
}

export function isVariantAvailable(
  variants: ProductVariant[],
  colorId: string,
  sizeId: string
): boolean {
  return findVariant(variants, colorId, sizeId)?.available ?? false
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `pnpm test -- variant`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add utils/variant.ts test/unit/utils/variant.test.ts
git commit -m "feat(pdp): add variant resolution utils"
```

---

## Task 3: 品牌价格格式化(TDD)

**Files:**
- Modify: `utils/price.ts`
- Test: `test/unit/utils/price.test.ts`

- [ ] **Step 1: 追加失败测试**(在 `test/unit/utils/price.test.ts` 末尾新增,保留现有用例)

```ts
import { formatPriceLabel } from '../../../utils/price'

describe('formatPriceLabel', () => {
  it('renders brand format "CURRENCY amount"', () => {
    expect(formatPriceLabel(380, 'HKD')).toBe('HKD 380')
  })
  it('defaults currency to USD', () => {
    expect(formatPriceLabel(49)).toBe('USD 49')
  })
})
```

> 注:若文件顶部已 `import { describe, it, expect } from 'vitest'`,勿重复导入。

- [ ] **Step 2: 运行,确认失败**

Run: `pnpm test -- price`
Expected: FAIL（`formatPriceLabel` 未导出）

- [ ] **Step 3: 在 `utils/price.ts` 追加实现**(不动现有 `formatPrice`)

```ts
export function formatPriceLabel(amount: number, currency = 'USD') {
  return `${currency} ${amount}`
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `pnpm test -- price`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add utils/price.ts test/unit/utils/price.test.ts
git commit -m "feat(pdp): add brand price label formatter"
```

---

## Task 4: JSON-LD schema 构建器(TDD)

**Files:**
- Modify: `utils/schema.ts`
- Test: `test/unit/utils/schema.test.ts`

- [ ] **Step 1: 追加失败测试**(保留现有 `compactObject` 用例)

```ts
import { buildProductSchema, buildBreadcrumbSchema } from '../../../utils/schema'

describe('buildProductSchema', () => {
  it('builds a Product schema and drops empty fields', () => {
    const schema = buildProductSchema({
      name: 'Thermal Pro Glove',
      image: 'https://cdn/g.jpg',
      description: 'Warm glove',
      price: 380,
      currency: 'HKD',
      availability: 'https://schema.org/InStock',
      url: 'https://ozero.com/product/thermal-pro',
    })
    expect(schema['@type']).toBe('Product')
    expect(schema.name).toBe('Thermal Pro Glove')
    expect((schema.offers as any).priceCurrency).toBe('HKD')
    expect((schema.offers as any).price).toBe(380)
  })
})

describe('buildBreadcrumbSchema', () => {
  it('builds an ordered BreadcrumbList', () => {
    const schema = buildBreadcrumbSchema([
      { name: 'Home', url: 'https://ozero.com/' },
      { name: 'Gloves', url: 'https://ozero.com/collections/gloves' },
      { name: 'Thermal Pro Glove' },
    ])
    expect(schema['@type']).toBe('BreadcrumbList')
    expect(schema.itemListElement).toHaveLength(3)
    expect(schema.itemListElement[2]).toMatchObject({ position: 3, name: 'Thermal Pro Glove' })
  })
})
```

- [ ] **Step 2: 运行,确认失败**

Run: `pnpm test -- schema`
Expected: FAIL（构建器未导出）

- [ ] **Step 3: 在 `utils/schema.ts` 追加实现**(保留现有 `compactObject`)

```ts
interface ProductSchemaInput {
  name: string
  image: string
  description: string
  price: number
  currency: string
  availability: string
  url: string
}

export function buildProductSchema(input: ProductSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    ...compactObject({
      name: input.name,
      image: input.image || undefined,
      description: input.description || undefined,
    }),
    offers: compactObject({
      '@type': 'Offer',
      price: input.price,
      priceCurrency: input.currency,
      availability: input.availability,
      url: input.url || undefined,
    }),
  }
}

interface BreadcrumbItem {
  name: string
  url?: string
}

export function buildBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => compactObject({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}
```

- [ ] **Step 4: 运行,确认通过**

Run: `pnpm test -- schema`
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add utils/schema.ts test/unit/utils/schema.test.ts
git commit -m "feat(pdp): add product and breadcrumb JSON-LD builders"
```

---

## Task 5: 扩展商品 adapter(TDD)

**Files:**
- Modify: `services/adapters/product.adapter.ts`
- Test: `test/unit/adapters/product.adapter.test.ts`

- [ ] **Step 1: 在测试文件的 `describe('mapProductDetail', ...)` 内追加失败用例**

```ts
  it('maps extended detail fields from backend shape', () => {
    const raw = {
      id: 9,
      productName: 'Thermal Pro Glove',
      subTitle: 'Insulated everyday glove',
      galleryImages: ['a.jpg', 'b.jpg'],
      colorOptions: [{ id: 'black', name: 'Black', swatchColor: '#000', image: 'bk.jpg' }],
      sizeOptions: [{ id: 'm', label: 'M' }],
      skuList: [{ skuId: 's1', colorId: 'black', sizeId: 'm', price: 380, stock: 3 }],
      featureList: [{ icon: 'i-lucide-thermometer', title: 'Warm', desc: 'Stays warm' }],
      specGroups: [{ title: 'Materials', specs: [{ label: 'Shell', value: 'Nylon' }] }],
      rating: { average: 4.8, count: 126 },
    }
    const detail = mapProductDetail(raw)
    expect(detail.subtitle).toBe('Insulated everyday glove')
    expect(detail.images).toEqual(['a.jpg', 'b.jpg'])
    expect(detail.colors[0]).toEqual({ id: 'black', name: 'Black', swatch: '#000', image: 'bk.jpg' })
    expect(detail.sizes[0]).toEqual({ id: 'm', label: 'M' })
    expect(detail.variants[0]).toEqual({ skuId: 's1', colorId: 'black', sizeId: 'm', price: 380, available: true })
    expect(detail.features[0]).toEqual({ icon: 'i-lucide-thermometer', title: 'Warm', description: 'Stays warm' })
    expect(detail.specGroups[0]).toEqual({ title: 'Materials', items: [{ label: 'Shell', value: 'Nylon' }] })
    expect(detail.rating).toEqual({ average: 4.8, count: 126 })
  })

  it('defaults extended fields to safe empties', () => {
    const detail = mapProductDetail({ id: 1 })
    expect(detail.subtitle).toBe('')
    expect(detail.images).toEqual([])
    expect(detail.colors).toEqual([])
    expect(detail.sizes).toEqual([])
    expect(detail.variants).toEqual([])
    expect(detail.features).toEqual([])
    expect(detail.specGroups).toEqual([])
    expect(detail.rating).toBeUndefined()
  })
```

- [ ] **Step 2: 运行,确认失败**

Run: `pnpm test -- product.adapter`
Expected: FAIL（新字段未映射）

- [ ] **Step 3: 替换 `mapProductDetail`**(保留 `mapProductCard` 不变)

```ts
import type {
  ProductCard,
  ProductColor,
  ProductDetail,
  ProductFeature,
  ProductSize,
  ProductSpecGroup,
  ProductVariant,
} from '~~/types/product'

export function mapProductDetail(raw: any): ProductDetail {
  // TODO(backend): 确认后端实际字段名,这里按 raw?.x ?? 别名 兜底
  const colors: ProductColor[] = (raw?.colorOptions ?? raw?.colors ?? []).map((c: any) => ({
    id: String(c?.id ?? ''),
    name: String(c?.name ?? ''),
    swatch: c?.swatchColor ?? c?.swatch ?? undefined,
    image: c?.image ?? undefined,
  }))

  const sizes: ProductSize[] = (raw?.sizeOptions ?? raw?.sizes ?? []).map((s: any) => ({
    id: String(s?.id ?? ''),
    label: String(s?.label ?? ''),
  }))

  const variants: ProductVariant[] = (raw?.skuList ?? raw?.variants ?? []).map((v: any) => ({
    skuId: String(v?.skuId ?? v?.id ?? ''),
    colorId: String(v?.colorId ?? ''),
    sizeId: String(v?.sizeId ?? ''),
    price: Number(v?.price ?? raw?.sellingPrice ?? raw?.price ?? 0),
    available: v?.available ?? Number(v?.stock ?? 0) > 0,
  }))

  const features: ProductFeature[] = (raw?.featureList ?? raw?.features ?? []).map((f: any) => ({
    icon: String(f?.icon ?? ''),
    title: String(f?.title ?? ''),
    description: String(f?.desc ?? f?.description ?? ''),
  }))

  const specGroups: ProductSpecGroup[] = (raw?.specGroups ?? []).map((g: any) => ({
    title: String(g?.title ?? ''),
    items: (g?.specs ?? g?.items ?? []).map((i: any) => ({
      label: String(i?.label ?? ''),
      value: String(i?.value ?? ''),
    })),
  }))

  const rating = raw?.rating
    ? { average: Number(raw.rating.average ?? 0), count: Number(raw.rating.count ?? 0) }
    : undefined

  const images: string[] = raw?.galleryImages ?? raw?.images
    ?? (raw?.coverImage ? [String(raw.coverImage)] : [])

  return {
    ...mapProductCard(raw),
    description: String(raw?.description ?? raw?.detailInfo ?? ''),
    subtitle: String(raw?.subTitle ?? raw?.subtitle ?? ''),
    images,
    colors,
    sizes,
    variants,
    features,
    specGroups,
    rating,
  }
}
```

- [ ] **Step 4: 运行,确认全部通过**

Run: `pnpm test -- product.adapter`
Expected: PASS（含原有用例)

- [ ] **Step 5: 提交**

```bash
git add services/adapters/product.adapter.ts test/unit/adapters/product.adapter.test.ts
git commit -m "feat(pdp): map extended product detail fields in adapter"
```

---

## Task 6: mock 商品数据

**Files:**
- Create: `services/mock/product.mock.ts`

- [ ] **Step 1: 创建文件**(raw 形态,后端字段命名;经 adapter 映射)

```ts
// TODO(backend): 占位 mock。后端接通后删除本文件,改由 services/api/product.ts 取数。
const IMG = (id: string) => `https://images.unsplash.com/${id}?w=900&q=80&fit=crop&auto=format`

const RAW_PRODUCTS: Record<string, any> = {
  'thermal-pro-glove': {
    id: 101,
    keyName: 'thermal-pro-glove',
    productName: 'Thermal Pro Glove',
    subTitle: '恒温防风 · 触屏指尖 · 日常通勤之选',
    coverImage: IMG('photo-1675652807734-fdfbfea4fc4e'),
    galleryImages: [
      IMG('photo-1675652807734-fdfbfea4fc4e'),
      IMG('photo-1517212822456-e33c70f5b6c3'),
      IMG('photo-1516659654920-14d41d924383'),
      IMG('photo-1544817286-df012b241a01'),
    ],
    sellingPrice: 380,
    currencyName: 'HKD',
    description: '采用恒温绝缘内里与防风外壳,指尖导电纱线支持触屏操作,掌心硅胶纹理提供稳定抓握。专为冬季通勤与户外活动设计。',
    colorOptions: [
      { id: 'black', name: 'Black', swatchColor: '#1a1a1a', image: IMG('photo-1675652807734-fdfbfea4fc4e') },
      { id: 'grey', name: 'Storm Grey', swatchColor: '#9a9a9a', image: IMG('photo-1516659654920-14d41d924383') },
      { id: 'orange', name: 'Signal Orange', swatchColor: '#FFA300', image: IMG('photo-1544817286-df012b241a01') },
    ],
    sizeOptions: [
      { id: 's', label: 'S' },
      { id: 'm', label: 'M' },
      { id: 'l', label: 'L' },
      { id: 'xl', label: 'XL' },
    ],
    skuList: [
      { skuId: 'tp-black-s', colorId: 'black', sizeId: 's', price: 380, stock: 5 },
      { skuId: 'tp-black-m', colorId: 'black', sizeId: 'm', price: 380, stock: 8 },
      { skuId: 'tp-black-l', colorId: 'black', sizeId: 'l', price: 380, stock: 0 },
      { skuId: 'tp-black-xl', colorId: 'black', sizeId: 'xl', price: 400, stock: 3 },
      { skuId: 'tp-grey-s', colorId: 'grey', sizeId: 's', price: 380, stock: 4 },
      { skuId: 'tp-grey-m', colorId: 'grey', sizeId: 'm', price: 380, stock: 6 },
      { skuId: 'tp-grey-l', colorId: 'grey', sizeId: 'l', price: 380, stock: 2 },
      { skuId: 'tp-grey-xl', colorId: 'grey', sizeId: 'xl', price: 400, stock: 0 },
      { skuId: 'tp-orange-s', colorId: 'orange', sizeId: 's', price: 420, stock: 3 },
      { skuId: 'tp-orange-m', colorId: 'orange', sizeId: 'm', price: 420, stock: 5 },
      { skuId: 'tp-orange-l', colorId: 'orange', sizeId: 'l', price: 420, stock: 1 },
      { skuId: 'tp-orange-xl', colorId: 'orange', sizeId: 'xl', price: 440, stock: 0 },
    ],
    featureList: [
      { icon: 'i-lucide-thermometer', title: '恒温保暖', desc: '绝缘内里锁住手部温度' },
      { icon: 'i-lucide-grip', title: '硅胶防滑', desc: '掌心纹理稳定抓握' },
      { icon: 'i-lucide-smartphone', title: '触屏指尖', desc: '导电纱线无需脱手操作' },
      { icon: 'i-lucide-wind', title: '防风泼水', desc: '外壳抵御风与小雨' },
    ],
    specGroups: [
      {
        title: '材料 & 保养',
        specs: [
          { label: '外壳', value: '防风尼龙' },
          { label: '内里', value: '恒温绝缘绒' },
          { label: '保养', value: '30°C 手洗,阴干' },
        ],
      },
      {
        title: '技术规格',
        specs: [
          { label: '保暖等级', value: 'Level 3 / 5' },
          { label: '触屏', value: '拇指 + 食指' },
          { label: '防水', value: 'DWR 拒水涂层' },
        ],
      },
      {
        title: '版型说明',
        specs: [
          { label: '版型', value: '贴合修身' },
          { label: '建议', value: '介于两码间选大码' },
        ],
      },
    ],
    rating: { average: 4.8, count: 126 },
  },
}

const DEFAULT_SLUG = 'thermal-pro-glove'

// TODO(backend): 替换为真实接口取数。当前返回 raw 形态,交给 adapter 映射。
export function fetchRawProduct(slug: string): any {
  return RAW_PRODUCTS[slug] ?? { ...RAW_PRODUCTS[DEFAULT_SLUG], keyName: slug }
}

// TODO(backend): 相关商品占位,Phase 2 改 GetBestSellersProducts。
export function fetchRawRelatedProducts(): any[] {
  return [
    { id: 201, keyName: 'touchscreen-running-gloves', productName: 'Touchscreen Running Gloves', coverImage: IMG('photo-1517212822456-e33c70f5b6c3'), sellingPrice: 320, currencyName: 'HKD' },
    { id: 202, keyName: 'insulated-ski-gloves', productName: 'Insulated Ski Gloves', coverImage: IMG('photo-1739606944845-2f668669bf83'), sellingPrice: 580, currencyName: 'HKD' },
    { id: 203, keyName: 'liner-gloves', productName: 'Liner Gloves', coverImage: IMG('photo-1516659654920-14d41d924383'), sellingPrice: 220, currencyName: 'HKD' },
    { id: 204, keyName: 'work-grip-gloves', productName: 'Work Grip Gloves', coverImage: IMG('photo-1544817286-df012b241a01'), sellingPrice: 280, currencyName: 'HKD' },
  ]
}
```

- [ ] **Step 2: 提交**

```bash
git add services/mock/product.mock.ts
git commit -m "feat(pdp): add mock product fixtures"
```

---

## Task 7: useProductDetail composable

**Files:**
- Create: `composables/useProductDetail.ts`

- [ ] **Step 1: 创建文件**

```ts
import { fetchRawProduct, fetchRawRelatedProducts } from '~~/services/mock/product.mock'
import { mapProductCard, mapProductDetail } from '~~/services/adapters/product.adapter'
import type { ProductCard, ProductDetail } from '~~/types/product'

export function useProductDetail() {
  // TODO(backend): 后端切换点 —— 把 fetchRawProduct 换成 services/api/product.ts 的 getProductDetail
  async function fetchBySlug(slug: string): Promise<ProductDetail> {
    const raw = fetchRawProduct(slug)
    return mapProductDetail(raw)
  }

  async function fetchRelated(): Promise<ProductCard[]> {
    return fetchRawRelatedProducts().map(mapProductCard)
  }

  return { fetchBySlug, fetchRelated }
}
```

- [ ] **Step 2: 提交**

```bash
git add composables/useProductDetail.ts
git commit -m "feat(pdp): add useProductDetail composable"
```

---

## Task 8: cart store 增加 addItem

**Files:**
- Modify: `stores/cart.ts`

- [ ] **Step 1: 替换文件内容**(在现有基础上加 `addItem`,按 skuId 合并)

```ts
import type { CartItem } from '~~/types/cart'

export const useCartStore = defineStore('cart', () => {
  const items = ref<CartItem[]>([])
  const isOpen = ref(false)

  const count = computed(() => items.value.reduce((total, item) => total + item.quantity, 0))
  const subtotal = computed(() => items.value.reduce((total, item) => total + item.price * item.quantity, 0))

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
  }

  // TODO(phase2): 仅内存态,刷新即丢。Phase 2 加 localStorage 持久化。
  function addItem(item: CartItem) {
    const existing = items.value.find(i => i.skuId === item.skuId)
    if (existing) {
      existing.quantity += item.quantity
    } else {
      items.value.push({ ...item })
    }
    open()
  }

  function removeItem(skuId: string) {
    items.value = items.value.filter(i => i.skuId !== skuId)
  }

  return { items, isOpen, count, subtotal, open, close, addItem, removeItem }
})
```

- [ ] **Step 2: 提交**

```bash
git add stores/cart.ts
git commit -m "feat(pdp): add addItem/removeItem/subtotal to cart store"
```

---

## Task 9: 购买盒输入控件(三个小组件)

**Files:**
- Create: `components/product/QuantityStepper.vue`
- Create: `components/product/ColorSelector.vue`
- Create: `components/product/SizeSelector.vue`

- [ ] **Step 1: `QuantityStepper.vue`**

```vue
<template>
  <div class="inline-flex items-center border border-neutral-300">
    <button
      type="button"
      class="flex h-10 w-10 items-center justify-center text-lg transition-colors hover:bg-neutral-100 disabled:opacity-40"
      :disabled="modelValue <= min"
      aria-label="Decrease quantity"
      @click="$emit('update:modelValue', modelValue - 1)"
    >−</button>
    <span class="w-10 text-center text-sm tabular-nums">{{ modelValue }}</span>
    <button
      type="button"
      class="flex h-10 w-10 items-center justify-center text-lg transition-colors hover:bg-neutral-100 disabled:opacity-40"
      :disabled="modelValue >= max"
      aria-label="Increase quantity"
      @click="$emit('update:modelValue', modelValue + 1)"
    >+</button>
  </div>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ modelValue: number; min?: number; max?: number }>(), {
  min: 1,
  max: 10,
})
defineEmits<{ 'update:modelValue': [value: number] }>()
</script>
```

- [ ] **Step 2: `ColorSelector.vue`**

```vue
<template>
  <div>
    <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">
      颜色<span v-if="selectedName" class="ml-2 text-neutral-900">{{ selectedName }}</span>
    </p>
    <div class="flex gap-2">
      <button
        v-for="color in colors"
        :key="color.id"
        type="button"
        class="h-9 w-9 border transition-transform hover:scale-105"
        :class="modelValue === color.id ? 'border-2 border-[#FFA300]' : 'border-neutral-300'"
        :style="{ backgroundColor: color.swatch || '#E2E2E2' }"
        :aria-label="color.name"
        :aria-pressed="modelValue === color.id"
        @click="$emit('update:modelValue', color.id)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductColor } from '~~/types/product'

const props = defineProps<{ colors: ProductColor[]; modelValue: string }>()
defineEmits<{ 'update:modelValue': [value: string] }>()

const selectedName = computed(() => props.colors.find(c => c.id === props.modelValue)?.name ?? '')
</script>
```

- [ ] **Step 3: `SizeSelector.vue`**

```vue
<template>
  <div>
    <div class="mb-2 flex items-center justify-between">
      <p class="text-xs uppercase tracking-[0.1em] text-neutral-500">尺码</p>
      <button type="button" class="text-xs text-neutral-500 underline transition-colors hover:text-neutral-900" @click="$emit('open-size-guide')">尺码指南</button>
    </div>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="size in sizes"
        :key="size.id"
        type="button"
        class="flex h-10 min-w-12 items-center justify-center px-3 text-sm transition-colors"
        :class="modelValue === size.id
          ? 'border border-neutral-900 bg-neutral-900 text-white'
          : 'border border-neutral-300 hover:border-neutral-900'"
        :aria-pressed="modelValue === size.id"
        @click="$emit('update:modelValue', size.id)"
      >{{ size.label }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ProductSize } from '~~/types/product'

defineProps<{ sizes: ProductSize[]; modelValue: string }>()
defineEmits<{ 'update:modelValue': [value: string]; 'open-size-guide': [] }>()
</script>
```

- [ ] **Step 4: 提交**

```bash
git add components/product/QuantityStepper.vue components/product/ColorSelector.vue components/product/SizeSelector.vue
git commit -m "feat(pdp): add quantity, color and size selector controls"
```

---

## Task 10: ProductGallery

**Files:**
- Create: `components/product/ProductGallery.vue`

- [ ] **Step 1: 创建文件**(桌面 2 列栅格 / 移动横向 snap 滚动)

```vue
<template>
  <div
    class="flex snap-x snap-mandatory gap-2 overflow-x-auto md:grid md:grid-cols-2 md:overflow-visible"
  >
    <div
      v-for="(src, index) in images"
      :key="index"
      class="w-full shrink-0 basis-full snap-start overflow-hidden bg-neutral-100 md:basis-auto"
    >
      <NuxtImg
        :src="src"
        :alt="`${alt} — ${index + 1}`"
        class="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]"
      />
    </div>
    <div v-if="!images.length" class="aspect-[3/4] w-full bg-neutral-100 md:col-span-2" />
  </div>
</template>

<script setup lang="ts">
defineProps<{ images: string[]; alt: string }>()
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/product/ProductGallery.vue
git commit -m "feat(pdp): add product gallery component"
```

---

## Task 11: ProductPurchasePanel(吸顶购买盒)

**Files:**
- Create: `components/product/ProductPurchasePanel.vue`

- [ ] **Step 1: 创建文件**

```vue
<template>
  <div class="md:sticky md:top-20">
    <p v-if="product.subtitle" class="mb-1 text-xs uppercase tracking-[0.1em] text-neutral-500">{{ product.subtitle }}</p>
    <h1 class="text-2xl font-bold leading-tight md:text-3xl">{{ product.title }}</h1>

    <div class="mt-3 flex items-center gap-3">
      <span class="text-lg">{{ priceLabel }}</span>
      <span v-if="product.rating" class="text-xs text-neutral-500">
        <span class="text-[#FFA300]">★</span> {{ product.rating.average }} · {{ product.rating.count }} 条评价
      </span>
    </div>

    <div class="mt-6 space-y-5">
      <ColorSelector v-if="product.colors.length" v-model="selectedColor" :colors="product.colors" />
      <SizeSelector v-if="product.sizes.length" v-model="selectedSize" :sizes="product.sizes" />
      <div>
        <p class="mb-2 text-xs uppercase tracking-[0.1em] text-neutral-500">数量</p>
        <QuantityStepper v-model="quantity" />
      </div>
    </div>

    <button
      type="button"
      class="mt-6 flex h-12 w-full items-center justify-center text-xs font-semibold uppercase tracking-[0.12em] transition-opacity"
      :class="canAdd
        ? 'bg-neutral-900 text-white hover:opacity-80'
        : 'cursor-not-allowed bg-[#E2E2E2] text-neutral-500'"
      :disabled="!canAdd"
      @click="addToBag"
    >{{ addLabel }}</button>

    <ul class="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-neutral-600">
      <li>✓ 恒温保暖</li>
      <li>✓ 硅胶防滑</li>
      <li>✓ 满 HKD 500 包邮</li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { ProductDetail } from '~~/types/product'
import { findVariant, isVariantAvailable, resolvePrice } from '~~/utils/variant'
import { formatPriceLabel } from '~~/utils/price'

const props = defineProps<{ product: ProductDetail }>()

const cartStore = useCartStore()

const selectedColor = ref(props.product.colors[0]?.id ?? '')
const selectedSize = ref('')
const quantity = ref(1)

const priceLabel = computed(() =>
  formatPriceLabel(resolvePrice(props.product, selectedColor.value, selectedSize.value), props.product.currency)
)

const needsColor = computed(() => props.product.colors.length > 0)
const needsSize = computed(() => props.product.sizes.length > 0)

const available = computed(() =>
  !props.product.variants.length || isVariantAvailable(props.product.variants, selectedColor.value, selectedSize.value)
)

const canAdd = computed(() =>
  (!needsColor.value || !!selectedColor.value)
  && (!needsSize.value || !!selectedSize.value)
  && available.value
)

const addLabel = computed(() => {
  if (needsSize.value && !selectedSize.value) return '请选择尺码'
  if (!available.value) return '暂时缺货'
  return 'Add to Bag'
})

function addToBag() {
  if (!canAdd.value) return
  const variant = findVariant(props.product.variants, selectedColor.value, selectedSize.value)
  const colorName = props.product.colors.find(c => c.id === selectedColor.value)?.name ?? ''
  const sizeLabel = props.product.sizes.find(s => s.id === selectedSize.value)?.label ?? ''
  const variantLabel = [colorName, sizeLabel].filter(Boolean).join(' / ')

  cartStore.addItem({
    id: variant?.skuId ?? `${props.product.id}-${selectedColor.value}-${selectedSize.value}`,
    productId: props.product.id,
    skuId: variant?.skuId ?? `${props.product.id}-${selectedColor.value}-${selectedSize.value}`,
    title: variantLabel ? `${props.product.title} — ${variantLabel}` : props.product.title,
    quantity: quantity.value,
    price: resolvePrice(props.product, selectedColor.value, selectedSize.value),
  })
}
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/product/ProductPurchasePanel.vue
git commit -m "feat(pdp): add sticky purchase panel with add-to-cart"
```

---

## Task 12: ProductFeatureRow

**Files:**
- Create: `components/product/ProductFeatureRow.vue`

- [ ] **Step 1: 创建文件**

```vue
<template>
  <section v-if="features.length" class="container py-16">
    <div class="grid grid-cols-2 gap-8 md:grid-cols-4">
      <div v-for="(feature, index) in features" :key="index" class="text-center">
        <UIcon :name="feature.icon" class="mx-auto mb-3 size-7 text-neutral-900" />
        <p class="text-sm font-semibold">{{ feature.title }}</p>
        <p class="mt-1 text-xs leading-relaxed text-neutral-500">{{ feature.description }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductFeature } from '~~/types/product'

defineProps<{ features: ProductFeature[] }>()
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/product/ProductFeatureRow.vue
git commit -m "feat(pdp): add product feature row"
```

---

## Task 13: ProductSpecs(手风琴)

**Files:**
- Create: `components/product/ProductSpecs.vue`

- [ ] **Step 1: 创建文件**(用 @nuxt/ui `UAccordion`)

```vue
<template>
  <div v-if="groups.length">
    <UAccordion :items="accordionItems">
      <template #body="{ item }">
        <dl class="divide-y divide-neutral-200">
          <div v-for="spec in item.specs" :key="spec.label" class="flex justify-between py-2 text-sm">
            <dt class="text-neutral-500">{{ spec.label }}</dt>
            <dd class="text-right text-neutral-900">{{ spec.value }}</dd>
          </div>
        </dl>
      </template>
    </UAccordion>
  </div>
</template>

<script setup lang="ts">
import type { ProductSpecGroup } from '~~/types/product'

const props = defineProps<{ groups: ProductSpecGroup[] }>()

const accordionItems = computed(() =>
  props.groups.map(group => ({ label: group.title, specs: group.items }))
)
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/product/ProductSpecs.vue
git commit -m "feat(pdp): add product specs accordion"
```

---

## Task 14: ProductReviews(摘要 + 占位)

**Files:**
- Create: `components/product/ProductReviews.vue`

- [ ] **Step 1: 创建文件**

```vue
<template>
  <section class="container py-16">
    <h2 class="text-xl font-bold tracking-tight">评价</h2>
    <div v-if="rating" class="mt-3 flex items-center gap-3">
      <span class="text-2xl font-bold">{{ rating.average }}</span>
      <span class="text-[#FFA300]">★★★★★</span>
      <span class="text-sm text-neutral-500">基于 {{ rating.count }} 条评价</span>
    </div>

    <!-- TODO(phase2): 接入真实评价后端。当前为占位评论。 -->
    <div class="mt-8 grid gap-6 md:grid-cols-3">
      <figure v-for="review in placeholderReviews" :key="review.id" class="border-t border-neutral-200 pt-4">
        <figcaption class="text-sm font-semibold">{{ review.author }}</figcaption>
        <p class="mt-1 text-[#FFA300]">★★★★★</p>
        <blockquote class="mt-2 text-sm leading-relaxed text-neutral-600">{{ review.body }}</blockquote>
      </figure>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductRating } from '~~/types/product'

defineProps<{ rating?: ProductRating }>()

const placeholderReviews = [
  { id: 'r1', author: 'Marcus L.', body: '冬季骑行通勤一个月,手部全程温暖,触屏也很灵敏。' },
  { id: 'r2', author: 'Yuki T.', body: '掌心防滑做得很好,握把很稳。版型偏修身,建议选大一码。' },
  { id: 'r3', author: 'Priya S.', body: '做工扎实,防风效果明显,值得这个价格。' },
]
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/product/ProductReviews.vue
git commit -m "feat(pdp): add product reviews summary with placeholder reviews"
```

---

## Task 15: 通用 Breadcrumb

**Files:**
- Create: `components/ui/Breadcrumb.vue`

- [ ] **Step 1: 创建文件**

```vue
<template>
  <nav aria-label="Breadcrumb" class="text-xs text-neutral-500">
    <ol class="flex flex-wrap items-center gap-1.5">
      <li v-for="(item, index) in items" :key="index" class="flex items-center gap-1.5">
        <NuxtLink v-if="item.to" :to="item.to" class="transition-colors hover:text-neutral-900">{{ item.label }}</NuxtLink>
        <span v-else class="text-neutral-900">{{ item.label }}</span>
        <span v-if="index < items.length - 1" class="text-neutral-300">/</span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
defineProps<{ items: { label: string; to?: string }[] }>()
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/ui/Breadcrumb.vue
git commit -m "feat(pdp): add generic breadcrumb component"
```

---

## Task 16: 泛化 ProductGridSection 接收 products

**Files:**
- Modify: `components/sections/ProductGridSection.vue`

- [ ] **Step 1: 替换 `<script setup>` 与网格渲染**(保留占位回退,首页不受影响)

模板中把 `v-for="item in placeholders"` 改为 `v-for="item in displayed"`:

```vue
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <ProductCard v-for="item in displayed" :key="item.id" :product="item" />
    </div>
```

`<script setup>` 改为:

```vue
<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

const props = defineProps<{
  title?: string
  viewAllTo?: string
  products?: ProductCard[]
}>()

const placeholders: ProductCard[] = [
  { id: 'p1', slug: 'thermal-gloves', title: 'Thermal Gloves', image: 'https://images.unsplash.com/photo-1675652807734-fdfbfea4fc4e?w=600&q=80&fit=crop&auto=format', price: 380, currency: 'HKD' },
  { id: 'p2', slug: 'touchscreen-gloves', title: 'Touchscreen Running Gloves', image: 'https://images.unsplash.com/photo-1517212822456-e33c70f5b6c3?w=600&q=80&fit=crop&auto=format', price: 320, currency: 'HKD' },
  { id: 'p3', slug: 'ski-gloves', title: 'Insulated Ski Gloves', image: 'https://images.unsplash.com/photo-1739606944845-2f668669bf83?w=600&q=80&fit=crop&auto=format', price: 580, currency: 'HKD' },
  { id: 'p4', slug: 'liner-gloves', title: 'Liner Gloves', image: 'https://images.unsplash.com/photo-1516659654920-14d41d924383?w=600&q=80&fit=crop&auto=format', price: 220, currency: 'HKD' },
]

const displayed = computed(() => (props.products?.length ? props.products : placeholders))
</script>
```

- [ ] **Step 2: 提交**

```bash
git add components/sections/ProductGridSection.vue
git commit -m "feat(pdp): let ProductGridSection accept products prop"
```

---

## Task 17: 建实 CartDrawer

**Files:**
- Modify: `components/cart/CartDrawer.vue`

- [ ] **Step 1: 替换文件内容**

```vue
<template>
  <USlideover v-model:open="cartStore.isOpen" title="购物袋" :ui="{ content: 'max-w-md' }">
    <template #body>
      <div v-if="!cartStore.items.length" class="py-16 text-center text-sm text-neutral-500">
        购物袋是空的
      </div>
      <ul v-else class="divide-y divide-neutral-200">
        <li v-for="item in cartStore.items" :key="item.skuId" class="flex items-start justify-between gap-3 py-4">
          <div class="min-w-0">
            <p class="truncate text-sm font-medium">{{ item.title }}</p>
            <p class="mt-1 text-xs text-neutral-500">数量 {{ item.quantity }}</p>
          </div>
          <div class="flex flex-col items-end gap-1">
            <span class="text-sm">{{ formatPriceLabel(item.price * item.quantity, 'HKD') }}</span>
            <button type="button" class="text-xs text-neutral-400 underline hover:text-neutral-900" @click="cartStore.removeItem(item.skuId)">移除</button>
          </div>
        </li>
      </ul>
    </template>

    <template #footer>
      <div v-if="cartStore.items.length" class="w-full">
        <div class="mb-3 flex items-center justify-between text-sm">
          <span class="text-neutral-500">小计</span>
          <span class="font-semibold">{{ formatPriceLabel(cartStore.subtotal, 'HKD') }}</span>
        </div>
        <UButton block color="neutral" to="/checkout" @click="cartStore.close()">前往结算</UButton>
      </div>
    </template>
  </USlideover>
</template>

<script setup lang="ts">
import { formatPriceLabel } from '~~/utils/price'

const cartStore = useCartStore()
</script>
```

> 注:`USlideover` 的具名插槽以本仓库 @nuxt/ui 版本为准。执行时若插槽名不符,运行 `pnpm build:dev` 报错信息会指明;以 `#body`/`#footer`/`v-model:open` 为目标对齐。

- [ ] **Step 2: 提交**

```bash
git add components/cart/CartDrawer.vue
git commit -m "feat(pdp): build functional cart drawer"
```

---

## Task 18: AppHeader 角标 + 打开抽屉

**Files:**
- Modify: `components/layout/AppHeader.vue`

- [ ] **Step 1: 替换购物袋按钮**(第 60-67 行那个 Cart `UButton`)为带角标 + 点击打开:

```vue
          <UChip :show="cartStore.count > 0" :text="cartStore.count" color="warning" size="lg">
            <UButton
              icon="i-lucide-shopping-bag"
              variant="ghost"
              size="sm"
              aria-label="Cart"
              class="transition-colors duration-300"
              :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
              @click="cartStore.open()"
            />
          </UChip>
```

- [ ] **Step 2: 在 `<script setup>` 顶部加 store**(现有内容保留)

```ts
const cartStore = useCartStore()
```

> 注:`UChip` 的橙色用 `color="warning"`(主题里 warning≈品牌橙)。若主题未映射,改用 `:ui` 自定义类 `bg-[#FFA300]`。

- [ ] **Step 3: 提交**

```bash
git add components/layout/AppHeader.vue
git commit -m "feat(pdp): wire cart badge and open drawer from header"
```

---

## Task 19: 默认布局挂载 CartDrawer

**Files:**
- Modify: `app/layouts/default.vue`

- [ ] **Step 1: 在 `<AppFooter />` 之后、`<NewsletterPopup ... />` 之前加入**

```vue
    <CartDrawer />
```

- [ ] **Step 2: 提交**

```bash
git add app/layouts/default.vue
git commit -m "feat(pdp): mount cart drawer in default layout"
```

---

## Task 20: 组装商品详情页 + SEO/Schema

**Files:**
- Modify: `app/pages/product/[slug].vue`

- [ ] **Step 1: 替换文件内容**

```vue
<template>
  <div v-if="product">
    <div class="container py-6">
      <Breadcrumb :items="breadcrumbItems" />
    </div>

    <section class="container pb-12">
      <div class="grid grid-cols-1 gap-8 md:grid-cols-[1.5fr_1fr] md:gap-12">
        <ProductGallery :images="product.images" :alt="product.title" />
        <ProductPurchasePanel :product="product" />
      </div>
    </section>

    <EditorialBanner
      eyebrow="The OZERO Standard"
      :title="'Engineered to\nKeep You Moving.'"
      :body="product.description"
      :cta="{ label: 'Read the Story', to: '/about' }"
      image-alt="OZERO glove lifestyle"
      :image-src="product.images[1] || product.image"
    />

    <ProductFeatureRow :features="product.features" />

    <section class="container py-16">
      <h2 class="mb-6 text-xl font-bold tracking-tight">产品规格</h2>
      <ProductSpecs :groups="product.specGroups" />
    </section>

    <ProductReviews :rating="product.rating" />

    <hr class="border-neutral-200">
    <ProductGridSection title="You May Also Like" :products="related" view-all-to="/collections" />
  </div>
</template>

<script setup lang="ts">
import { formatPriceLabel } from '~~/utils/price'
import { buildBreadcrumbSchema, buildProductSchema } from '~~/utils/schema'
import { buildPageTitle } from '~~/utils/seo'
import { isVariantAvailable } from '~~/utils/variant'

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { fetchBySlug, fetchRelated } = useProductDetail()

const { data: product } = await useAsyncData(
  () => `product-${slug.value}`,
  () => fetchBySlug(slug.value)
)
const { data: related } = await useAsyncData('product-related', () => fetchRelated())

const { siteUrl } = useRuntimeConfig().public
const canonicalUrl = computed(() => `${String(siteUrl).replace(/\/$/, '')}/product/${slug.value}`)

const breadcrumbItems = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'Gloves', to: '/collections' },
  { label: product.value?.title ?? '' },
])

const inStock = computed(() =>
  !product.value?.variants.length
  || product.value.variants.some(v => v.available)
)

useSeoMeta({
  title: () => product.value ? buildPageTitle(product.value.title) : buildPageTitle('Product'),
  description: () => product.value?.subtitle || product.value?.description || '',
  ogImage: () => product.value?.image,
  ogType: 'website',
})

useHead(() => {
  if (!product.value) return {}
  const productSchema = buildProductSchema({
    name: product.value.title,
    image: product.value.image,
    description: product.value.description,
    price: product.value.price,
    currency: product.value.currency,
    availability: inStock.value ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
    url: canonicalUrl.value,
  })
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: `${String(siteUrl).replace(/\/$/, '')}/` },
    { name: 'Gloves', url: `${String(siteUrl).replace(/\/$/, '')}/collections` },
    { name: product.value.title },
  ])
  return {
    script: [
      { type: 'application/ld+json', innerHTML: JSON.stringify(productSchema) },
      { type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema) },
    ],
  }
})

// formatPriceLabel/isVariantAvailable 由子组件使用,此处导入确保 tree-shake 友好的显式依赖
void formatPriceLabel
void isVariantAvailable
</script>
```

> 注:末尾两个 `void` 仅为说明依赖,实际可删。执行者若 lint 报未使用,删除这两行及对应 import。

- [ ] **Step 2: 启动 dev,人工核对**

Run: `pnpm dev`
打开 `http://localhost:3000/product/thermal-pro-glove`,确认:画廊显示、选颜色+尺码后价格联动、缺货尺码(black/L、grey/XL、orange/XL)按钮变"暂时缺货"、点 Add to Bag 抽屉弹出且头部角标 +1、规格手风琴展开、相关商品 4 列。

- [ ] **Step 3: 构建验证**

Run: `pnpm build:dev`
Expected: 构建成功,无类型/编译错误。

- [ ] **Step 4: 全量测试**

Run: `pnpm test`
Expected: 全绿。

- [ ] **Step 5: 提交**

```bash
git add app/pages/product/[slug].vue
git commit -m "feat(pdp): assemble product detail page with SEO and schema"
```

---

## Task 21: 最终验收

- [ ] **Step 1: 全量测试 + 构建**

Run: `pnpm test`
Run: `pnpm build:dev`
Expected: 均成功。

- [ ] **Step 2: 自检清单**
  - [ ] 价格统一 `formatPriceLabel`(`HKD 380`)
  - [ ] 颜色/尺码激活态为 `#FFA300` / 黑底
  - [ ] 缺货/未选态用 `#E2E2E2`
  - [ ] mock 取数、adapter 后端字段、`useProductDetail` 切换点、Phase 2(评价、持久化)均有 `// TODO`
  - [ ] 页面/组件无直接后端字段访问
  - [ ] Product + BreadcrumbList JSON-LD 出现在页面源码(查看页面源代码搜索 `application/ld+json`)

- [ ] **Step 3: 完成提示**:进入 `superpowers:finishing-a-development-branch` 决定合并/PR。

---

## Self-Review(计划自检结果)

- **Spec 覆盖:** 范围内各项均有任务 —— 画廊(T10)、购买盒+变体(T9/T11)、加购(T8/T11)、CartDrawer(T17)、头部角标(T18)、布局挂载(T19)、编辑段(T20 复用 EditorialBanner)、功能行(T12)、规格(T13)、评价(T14)、相关商品(T16/T20)、面包屑(T15)、类型(T1)、adapter(T5)、mock(T6)、composable(T7)、纯工具(T2/T3/T4)、SEO/Schema(T20)、测试(T2-T5)。Phase 2 项(评价后端、持久化)按设计留 TODO,不实现。
- **占位扫描:** 计划内无 TBD/“稍后实现”;代码中的 `// TODO` 是设计要求的后端切换标记,非计划占位。
- **类型一致性:** `ProductDetail`/`ProductVariant` 等字段名贯穿 T1→T5→T11→T20 一致;store `addItem`/`subtotal`/`removeItem`(T8)与 CartDrawer(T17)、AppHeader(T18)调用一致;`findVariant/resolvePrice/isVariantAvailable`(T2)签名与 T11/T20 用法一致。
