# Collection / PLP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a real Collection/PLP experience at `/collections/[slug]` (header, product grid, price + spec/colour filters, sort, Load-More pagination, breadcrumb, empty/error states, SEO) and wire the `/collections` index to the live category list — replacing both placeholder pages.

**Architecture:** Follows the project's `pages → composable → services/api → services/adapters → types → components` flow. URL query is the single source of truth for sort/page/price/spec state. Data is mock-first behind the existing `NUXT_PUBLIC_USE_MOCK` toggle; flipping it to `false` hits the live `GetCategroysProduct` / `GetSpecs` endpoints. Load-More fetches pages `1..page` and concatenates (SSR-friendly deep-linking).

**Tech Stack:** Nuxt 4, Vue 3 `<script setup>`, TypeScript, `@nuxt/ui` v4, `@nuxt/image`, Pinia (not needed here — local/URL state only), Vitest for the pure adapter/util layer.

## Global Constraints

- **No direct backend field access in pages/components** — all normalization in `services/adapters/`.
- **Components never call APIs** — data flows from the `useCollection` composable.
- Root-relative imports use `~~/...` (e.g. `~~/types/collection`).
- Auto-imported dirs (`components`, `composables`, `utils`, `services/api`): no explicit import needed in `.vue` files for those symbols.
- Images via `<NuxtImg>`, never `<img>`.
- Styling: `@nuxt/ui` first, project components second. Tracking tokens: `tracking-[0.1em]` labels/badges, `tracking-[0.15em]` CTAs, headings use `tracking-tight`. Section container = `container`.
- Mock fixtures live in `services/mocks/`; the api mock branch is gated by `useRuntimeConfig().public.useMock`.
- Tests cover the **pure adapter/util layer only** (see `docs/testing-roadmap.md`); components/composables are verified via `pnpm build:dev`.
- `pnpm test` runs before any Claude `git commit` (PreToolUse hook) and blocks on failure.
- **`sortBy` integer enum and `GetCategroysProduct.keyName` semantics are unverified** — keep the `TODO(backend)` markers; do not flip `USE_MOCK=false` as part of this plan.

---

### Task 1: Stable types + filter codec util

**Files:**
- Create: `types/spec.ts`
- Create: `types/collection.ts`
- Create: `utils/collection-filters.ts`
- Test: `test/unit/utils/collection-filters.test.ts`

**Interfaces:**
- Consumes: `ProductCard` from `~~/types/product`.
- Produces:
  - `types/spec.ts`: `FilterFacetValue { id: string; label: string; swatch?: string; type?: number }`, `FilterFacet { id: string; name: string; values: FilterFacetValue[] }`, `SpecData { facets: FilterFacet[]; maxPrice: number }`.
  - `types/collection.ts`: `SortKey = 'featured'|'price-asc'|'price-desc'|'newest'|'best-selling'`, `CollectionFilters { sort: SortKey; page: number; minPrice?: number; maxPrice?: number; specs: Record<string,string[]> }`, `CollectionResult { products: ProductCard[]; totalCount: number; pageCount: number }`.
  - `utils/collection-filters.ts`: `SORT_OPTIONS`, `DEFAULT_SORT`, `sortByValue(sort): number`, `parseFilters(query): CollectionFilters`, `filtersToQuery(filters): Record<string,string>`, `filtersToBody(filters, keyName, pageSize, pageIndex): Record<string,unknown>`.

- [ ] **Step 1: Write the type files**

`types/spec.ts`:
```ts
export interface FilterFacetValue {
  id: string
  label: string
  /** Swatch image URL or hex colour; present for colour-type values. */
  swatch?: string
  /** 0 = image swatch, 1 = hex colour, undefined = plain text. */
  type?: number
}

export interface FilterFacet {
  id: string
  name: string
  values: FilterFacetValue[]
}

export interface SpecData {
  facets: FilterFacet[]
  maxPrice: number
}
```

`types/collection.ts`:
```ts
import type { ProductCard } from '~~/types/product'

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest' | 'best-selling'

export interface CollectionFilters {
  sort: SortKey
  page: number
  minPrice?: number
  maxPrice?: number
  /** spec id -> selected value ids */
  specs: Record<string, string[]>
}

export interface CollectionResult {
  products: ProductCard[]
  totalCount: number
  pageCount: number
}
```

- [ ] **Step 2: Write the failing test**

`test/unit/utils/collection-filters.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { parseFilters, filtersToQuery, filtersToBody, sortByValue, DEFAULT_SORT } from '../../../utils/collection-filters'

describe('parseFilters', () => {
  it('returns defaults for empty query', () => {
    expect(parseFilters({})).toEqual({ sort: DEFAULT_SORT, page: 1, specs: {} })
  })
  it('parses sort, page and price range', () => {
    const f = parseFilters({ sort: 'price-asc', page: '3', price: '10-80' })
    expect(f.sort).toBe('price-asc')
    expect(f.page).toBe(3)
    expect(f.minPrice).toBe(10)
    expect(f.maxPrice).toBe(80)
  })
  it('falls back to defaults for invalid sort/page', () => {
    const f = parseFilters({ sort: 'bogus', page: 'x' })
    expect(f.sort).toBe(DEFAULT_SORT)
    expect(f.page).toBe(1)
  })
  it('parses spec_<id> multi-select values', () => {
    const f = parseFilters({ spec_5: '11,12', spec_6: '20' })
    expect(f.specs).toEqual({ '5': ['11', '12'], '6': ['20'] })
  })
})

describe('filtersToQuery', () => {
  it('omits defaults and serialises specs + price', () => {
    const q = filtersToQuery({ sort: 'newest', page: 2, minPrice: 10, maxPrice: 80, specs: { '5': ['11', '12'] } })
    expect(q).toEqual({ sort: 'newest', page: '2', price: '10-80', spec_5: '11,12' })
  })
  it('drops the page key when page is 1', () => {
    expect(filtersToQuery({ sort: 'featured', page: 1, specs: {} })).toEqual({})
  })
})

describe('sortByValue', () => {
  it('maps sort keys to backend integers', () => {
    expect(sortByValue('featured')).toBe(0)
    expect(sortByValue('price-asc')).toBe(1)
    expect(sortByValue('best-selling')).toBe(4)
  })
})

describe('filtersToBody', () => {
  it('builds the GetCategroysProduct body for a given page', () => {
    const body = filtersToBody(
      { sort: 'price-desc', page: 1, minPrice: 10, maxPrice: 80, specs: { '5': ['11', '12'] } },
      'winter-gloves', 12, 2,
    )
    expect(body).toEqual({
      page: { pageIndex: 2, pageSize: 12 },
      keyName: 'winter-gloves',
      minPrice: 10,
      maxPrice: 80,
      sortBy: 2,
      specList: [{ id: 5, valueIds: ['11', '12'] }],
    })
  })
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm test -- collection-filters`
Expected: FAIL — `Cannot find module '../../../utils/collection-filters'`.

- [ ] **Step 4: Write `utils/collection-filters.ts`**

```ts
import type { CollectionFilters, SortKey } from '~~/types/collection'

type QueryValue = string | string[] | null | undefined
type Query = Record<string, QueryValue>

export const SORT_OPTIONS: { key: SortKey; label: string; value: number }[] = [
  { key: 'featured', label: 'Featured', value: 0 },
  { key: 'price-asc', label: 'Price: Low to High', value: 1 },
  { key: 'price-desc', label: 'Price: High to Low', value: 2 },
  { key: 'newest', label: 'Newest', value: 3 },
  { key: 'best-selling', label: 'Best Selling', value: 4 },
]
// TODO(backend): confirm the GetCategroysProduct `sortBy` integer enum against the
// live API before setting NUXT_PUBLIC_USE_MOCK=false.

export const DEFAULT_SORT: SortKey = 'featured'

const SORT_KEYS = new Set(SORT_OPTIONS.map(o => o.key))

function first(v: QueryValue): string | undefined {
  return Array.isArray(v) ? v[0] : (v ?? undefined)
}

export function sortByValue(sort: SortKey): number {
  return SORT_OPTIONS.find(o => o.key === sort)?.value ?? 0
}

export function parseFilters(query: Query): CollectionFilters {
  const sortRaw = first(query.sort)
  const sort: SortKey = sortRaw && SORT_KEYS.has(sortRaw as SortKey) ? (sortRaw as SortKey) : DEFAULT_SORT

  const pageNum = Number(first(query.page))
  const page = Number.isInteger(pageNum) && pageNum > 0 ? pageNum : 1

  const filters: CollectionFilters = { sort, page, specs: {} }

  const price = first(query.price)
  if (price && /^\d+-\d+$/.test(price)) {
    const [min, max] = price.split('-').map(Number)
    filters.minPrice = min
    filters.maxPrice = max
  }

  for (const [key, value] of Object.entries(query)) {
    if (!key.startsWith('spec_')) continue
    const id = key.slice('spec_'.length)
    const raw = first(value)
    if (!id || !raw) continue
    filters.specs[id] = raw.split(',').filter(Boolean)
  }

  return filters
}

export function filtersToQuery(filters: CollectionFilters): Record<string, string> {
  const query: Record<string, string> = {}
  if (filters.sort !== DEFAULT_SORT) query.sort = filters.sort
  if (filters.page > 1) query.page = String(filters.page)
  if (filters.minPrice != null && filters.maxPrice != null) {
    query.price = `${filters.minPrice}-${filters.maxPrice}`
  }
  for (const [id, values] of Object.entries(filters.specs)) {
    if (values.length) query[`spec_${id}`] = values.join(',')
  }
  return query
}

export function filtersToBody(
  filters: CollectionFilters,
  keyName: string,
  pageSize: number,
  pageIndex: number,
): Record<string, unknown> {
  return {
    page: { pageIndex, pageSize },
    // TODO(backend): GetCategroysProduct documents `keyName` as a search keyword;
    // confirm it accepts the category keyName (slug) for category listing.
    keyName,
    minPrice: filters.minPrice ?? 0,
    maxPrice: filters.maxPrice ?? 0,
    sortBy: sortByValue(filters.sort),
    specList: Object.entries(filters.specs)
      .filter(([, ids]) => ids.length)
      .map(([id, valueIds]) => ({ id: Number(id), valueIds })),
  }
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm test -- collection-filters`
Expected: PASS (all cases).

- [ ] **Step 6: Commit**

```bash
git add types/spec.ts types/collection.ts utils/collection-filters.ts test/unit/utils/collection-filters.test.ts
git commit -m "feat(collection): add PLP types and URL filter codec"
```

---

### Task 2: Spec / facet adapter

**Files:**
- Create: `services/adapters/spec.adapter.ts`
- Test: `test/unit/adapters/spec.adapter.test.ts`

**Interfaces:**
- Consumes: `FilterFacet`, `FilterFacetValue`, `SpecData` from `~~/types/spec`.
- Produces: `RawSpecValue`, `RawSpec`, `RawSpecsResponse` interfaces; `mapFilterFacet(raw?): FilterFacet`; `mapSpecData(raw?): SpecData`.

- [ ] **Step 1: Write the failing test**

`test/unit/adapters/spec.adapter.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { mapSpecData } from '../../../services/adapters/spec.adapter'

describe('mapSpecData', () => {
  it('maps specVMs to facets and carries maxPrice', () => {
    const data = mapSpecData({
      maxPrice: 199,
      specVMs: [
        { id: 5, name: 'Color', specValues: [
          { id: 11, name: 'Black', value: '#1a1a1a', type: 1 },
          { id: 12, name: 'Sand', value: '/swatch.jpg', type: 0 },
        ] },
        { id: 6, name: 'Size', specValues: [{ id: 20, name: 'M', value: 'M', type: 2 }] },
      ],
    })
    expect(data.maxPrice).toBe(199)
    expect(data.facets).toHaveLength(2)
    expect(data.facets[0]).toEqual({
      id: '5',
      name: 'Color',
      values: [
        { id: '11', label: 'Black', swatch: '#1a1a1a', type: 1 },
        { id: '12', label: 'Sand', swatch: '/swatch.jpg', type: 0 },
      ],
    })
  })
  it('returns safe defaults for missing input', () => {
    expect(mapSpecData(undefined)).toEqual({ facets: [], maxPrice: 0 })
    expect(mapSpecData({ specVMs: [{ id: 1, name: 'X' }] }).facets[0].values).toEqual([])
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm test -- spec.adapter`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `services/adapters/spec.adapter.ts`**

```ts
import type { FilterFacet, FilterFacetValue, SpecData } from '~~/types/spec'

export interface RawSpecValue {
  id?: number | string
  name?: string
  value?: string
  type?: number
  sort?: number
}

export interface RawSpec {
  id?: number | string
  name?: string
  specValues?: RawSpecValue[] | null
}

export interface RawSpecsResponse {
  specVMs?: RawSpec[] | null
  maxPrice?: number
}

function mapValue(raw?: RawSpecValue): FilterFacetValue {
  return {
    id: String(raw?.id ?? ''),
    label: String(raw?.name ?? ''),
    swatch: raw?.value ? String(raw.value) : undefined,
    type: typeof raw?.type === 'number' ? raw.type : undefined,
  }
}

export function mapFilterFacet(raw?: RawSpec): FilterFacet {
  return {
    id: String(raw?.id ?? ''),
    name: String(raw?.name ?? ''),
    values: (raw?.specValues ?? []).map(mapValue),
  }
}

export function mapSpecData(raw?: RawSpecsResponse): SpecData {
  return {
    facets: (raw?.specVMs ?? []).map(mapFilterFacet),
    maxPrice: typeof raw?.maxPrice === 'number' ? raw.maxPrice : 0,
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm test -- spec.adapter`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/adapters/spec.adapter.ts test/unit/adapters/spec.adapter.test.ts
git commit -m "feat(collection): add spec/facet adapter"
```

---

### Task 3: Collection (product list) adapter

**Files:**
- Create: `services/adapters/collection.adapter.ts`
- Test: `test/unit/adapters/collection.adapter.test.ts`

**Interfaces:**
- Consumes: `mapProductCard`, `RawProduct` from `~~/services/adapters/product.adapter`; `CollectionResult` from `~~/types/collection`.
- Produces: `RawCollectionResponse` interface; `mapCollectionResult(raw?): CollectionResult`.

- [ ] **Step 1: Write the failing test**

`test/unit/adapters/collection.adapter.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { mapCollectionResult } from '../../../services/adapters/collection.adapter'

describe('mapCollectionResult', () => {
  it('maps products and pagination counts', () => {
    const res = mapCollectionResult({
      totalCount: 24,
      pageCount: 2,
      redisProductModels: [
        { id: 1, keyName: 'glove-a', productName: 'Glove A', coverImage: '/a.jpg', sellingPrice: 49 },
      ],
    })
    expect(res.totalCount).toBe(24)
    expect(res.pageCount).toBe(2)
    expect(res.products).toHaveLength(1)
    expect(res.products[0]).toMatchObject({ id: '1', slug: 'glove-a', title: 'Glove A', price: 49 })
  })
  it('returns safe defaults for empty/missing input', () => {
    expect(mapCollectionResult(undefined)).toEqual({ products: [], totalCount: 0, pageCount: 0 })
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm test -- collection.adapter`
Expected: FAIL — module not found.

- [ ] **Step 3: Write `services/adapters/collection.adapter.ts`**

```ts
import { mapProductCard, type RawProduct } from '~~/services/adapters/product.adapter'
import type { CollectionResult } from '~~/types/collection'

export interface RawCollectionResponse {
  redisProductModels?: RawProduct[] | null
  totalCount?: number
  pageCount?: number
  success?: boolean
}

export function mapCollectionResult(raw?: RawCollectionResponse): CollectionResult {
  return {
    products: (raw?.redisProductModels ?? []).map(mapProductCard),
    totalCount: typeof raw?.totalCount === 'number' ? raw.totalCount : 0,
    pageCount: typeof raw?.pageCount === 'number' ? raw.pageCount : 0,
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm test -- collection.adapter`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add services/adapters/collection.adapter.ts test/unit/adapters/collection.adapter.test.ts
git commit -m "feat(collection): add product-list adapter"
```

---

### Task 4: API layer + mock fixtures

**Files:**
- Create: `services/api/spec.ts`
- Modify: `services/api/category.ts` (typed return + mock branch on `getCategoryProducts`)
- Create: `services/mocks/specs.fixture.json`
- Create: `services/mocks/collection-products.fixture.json`

**Interfaces:**
- Consumes: `RawSpecsResponse` (`~~/services/adapters/spec.adapter`), `RawCollectionResponse` (`~~/services/adapters/collection.adapter`).
- Produces: `getSpecs(): Promise<RawSpecsResponse>`; `getCategoryProducts(body): Promise<RawCollectionResponse>` (now mock-aware + paginating the fixture).

> No unit test (these touch `useRuntimeConfig`/`$fetch`); verified by `pnpm build:dev` + the composable task.

- [ ] **Step 1: Create `services/mocks/specs.fixture.json`**

```json
{
  "maxPrice": 120,
  "specVMs": [
    {
      "id": 5,
      "name": "Color",
      "specValues": [
        { "id": 11, "name": "Black", "value": "#1a1a1a", "type": 1, "sort": 0 },
        { "id": 12, "name": "Sand", "value": "#d2b48c", "type": 1, "sort": 1 },
        { "id": 13, "name": "Navy", "value": "#1e3a5f", "type": 1, "sort": 2 }
      ]
    },
    {
      "id": 6,
      "name": "Size",
      "specValues": [
        { "id": 21, "name": "S", "value": "S", "type": 2, "sort": 0 },
        { "id": 22, "name": "M", "value": "M", "type": 2, "sort": 1 },
        { "id": 23, "name": "L", "value": "L", "type": 2, "sort": 2 }
      ]
    }
  ]
}
```

- [ ] **Step 2: Create `services/mocks/collection-products.fixture.json`**

A 14-item list so Load-More is exercised with `pageSize: 12` (page 1 = 12, page 2 = 2). Each item is shaped like `GetHomeDataSource` products (root price/image fall back through `mapProductCard`). Use placeholder image paths consistent with existing fixtures (`/mock-images/...`).

```json
{
  "success": true,
  "totalCount": 14,
  "pageCount": 1,
  "redisProductModels": [
    { "id": 101, "keyName": "alpine-insulated-glove", "productName": "Alpine Insulated Glove", "coverImage": "/mock-images/product-1.jpg", "sellingPrice": 59, "currencyName": "USD" },
    { "id": 102, "keyName": "summit-pro-mitt", "productName": "Summit Pro Mitt", "coverImage": "/mock-images/product-2.jpg", "sellingPrice": 79, "currencyName": "USD" },
    { "id": 103, "keyName": "trail-grip-glove", "productName": "Trail Grip Glove", "coverImage": "/mock-images/product-3.jpg", "sellingPrice": 39, "currencyName": "USD" },
    { "id": 104, "keyName": "thermal-liner-glove", "productName": "Thermal Liner Glove", "coverImage": "/mock-images/product-4.jpg", "sellingPrice": 24, "currencyName": "USD" },
    { "id": 105, "keyName": "expedition-gauntlet", "productName": "Expedition Gauntlet", "coverImage": "/mock-images/product-5.jpg", "sellingPrice": 99, "currencyName": "USD" },
    { "id": 106, "keyName": "everyday-knit-glove", "productName": "Everyday Knit Glove", "coverImage": "/mock-images/product-6.jpg", "sellingPrice": 19, "currencyName": "USD" },
    { "id": 107, "keyName": "rider-leather-glove", "productName": "Rider Leather Glove", "coverImage": "/mock-images/product-7.jpg", "sellingPrice": 89, "currencyName": "USD" },
    { "id": 108, "keyName": "polar-shell-mitt", "productName": "Polar Shell Mitt", "coverImage": "/mock-images/product-8.jpg", "sellingPrice": 69, "currencyName": "USD" },
    { "id": 109, "keyName": "training-grip-glove", "productName": "Training Grip Glove", "coverImage": "/mock-images/product-9.jpg", "sellingPrice": 34, "currencyName": "USD" },
    { "id": 110, "keyName": "frost-guard-glove", "productName": "Frost Guard Glove", "coverImage": "/mock-images/product-10.jpg", "sellingPrice": 54, "currencyName": "USD" },
    { "id": 111, "keyName": "city-commuter-glove", "productName": "City Commuter Glove", "coverImage": "/mock-images/product-11.jpg", "sellingPrice": 44, "currencyName": "USD" },
    { "id": 112, "keyName": "glacier-pro-glove", "productName": "Glacier Pro Glove", "coverImage": "/mock-images/product-12.jpg", "sellingPrice": 109, "currencyName": "USD" },
    { "id": 113, "keyName": "lightweight-run-glove", "productName": "Lightweight Run Glove", "coverImage": "/mock-images/product-13.jpg", "sellingPrice": 29, "currencyName": "USD" },
    { "id": 114, "keyName": "heated-touch-glove", "productName": "Heated Touch Glove", "coverImage": "/mock-images/product-14.jpg", "sellingPrice": 129, "currencyName": "USD" }
  ]
}
```

- [ ] **Step 3: Create `services/api/spec.ts`**

```ts
import type { RawSpecsResponse } from '~~/services/adapters/spec.adapter'
import specsFixture from '~~/services/mocks/specs.fixture.json'

export async function getSpecs(): Promise<RawSpecsResponse> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return specsFixture as unknown as RawSpecsResponse
  return createApiClient()('/Specifications/GetSpecs') as unknown as Promise<RawSpecsResponse>
}
```

- [ ] **Step 4: Rewrite `getCategoryProducts` in `services/api/category.ts`**

Replace the existing `getCategoryProducts` with a typed, mock-aware version that paginates the fixture so Load-More works offline. Keep `getCategories` unchanged. Add the two imports at the top.

```ts
import type { RawCategory } from '~~/services/adapters/category.adapter'
import type { RawCollectionResponse } from '~~/services/adapters/collection.adapter'
import categoriesFixture from '~~/services/mocks/categories.fixture.json'
import collectionProductsFixture from '~~/services/mocks/collection-products.fixture.json'

export async function getCategories(): Promise<RawCategory[]> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return categoriesFixture as unknown as RawCategory[]
  return createApiClient()('/Categroy/GetCategroys') as unknown as Promise<RawCategory[]>
}

export async function getCategoryProducts(body: Record<string, unknown>): Promise<RawCollectionResponse> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) {
    const page = (body.page ?? {}) as { pageIndex?: number; pageSize?: number }
    const pageIndex = Number(page.pageIndex ?? 1)
    const pageSize = Number(page.pageSize ?? 12)
    const all = (collectionProductsFixture as RawCollectionResponse).redisProductModels ?? []
    const start = (pageIndex - 1) * pageSize
    return {
      success: true,
      redisProductModels: all.slice(start, start + pageSize),
      totalCount: all.length,
      pageCount: Math.max(1, Math.ceil(all.length / pageSize)),
    }
  }
  return createApiClient()('/Categroy/GetCategroysProduct', {
    method: 'POST',
    body,
  }) as unknown as Promise<RawCollectionResponse>
}
```

- [ ] **Step 5: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds (no type errors from the new imports/returns).

- [ ] **Step 6: Commit**

```bash
git add services/api/spec.ts services/api/category.ts services/mocks/specs.fixture.json services/mocks/collection-products.fixture.json
git commit -m "feat(collection): add specs API + mock-paginated category products"
```

---

### Task 5: `useCollection` composable

**Files:**
- Create: `composables/useCollection.ts`

**Interfaces:**
- Consumes: `getCategories`, `getCategoryProducts` (`~~/services/api/category`, auto-imported), `getSpecs` (`~~/services/api/spec`, auto-imported), `mapCategory`, `mapSpecData`, `mapCollectionResult`, `parseFilters`, `filtersToQuery`, `filtersToBody`.
- Produces: `useCollection(slug: Ref<string>)` returning `{ category, spec, filters, products, totalCount, pageCount, hasMore, pending, error, refresh, update, loadMore }`.
  - `category: ComputedRef<Category | null>`, `spec: ComputedRef<SpecData>`, `filters: ComputedRef<CollectionFilters>`, `products: ComputedRef<ProductCard[]>`, `totalCount/pageCount: ComputedRef<number>`, `hasMore: ComputedRef<boolean>`, `update(partial: Partial<CollectionFilters>): void`, `loadMore(): void`.

> No unit test (Nuxt composable using `useAsyncData`/`useRoute`); verified by `pnpm build:dev` and the page tasks.

- [ ] **Step 1: Write `composables/useCollection.ts`**

```ts
import type { Ref } from 'vue'
import { mapCategory } from '~~/services/adapters/category.adapter'
import { mapSpecData } from '~~/services/adapters/spec.adapter'
import { mapCollectionResult } from '~~/services/adapters/collection.adapter'
import { parseFilters, filtersToQuery, filtersToBody } from '~~/utils/collection-filters'
import type { CollectionFilters } from '~~/types/collection'

const PAGE_SIZE = 12

export function useCollection(slug: Ref<string>) {
  const route = useRoute()
  const router = useRouter()

  const filters = computed(() => parseFilters(route.query))

  // Category meta + filter facets depend only on the slug, not on filters.
  const { data: metaData } = useAsyncData(
    () => `collection-meta-${slug.value}`,
    async () => {
      const [cats, specs] = await Promise.all([getCategories(), getSpecs()])
      const category = cats.map(mapCategory).find(c => c.slug === slug.value) ?? null
      return { category, spec: mapSpecData(specs) }
    },
    { watch: [slug] },
  )

  // Products depend on slug + the full filter set (query string).
  const { data: result, pending, error, refresh } = useAsyncData(
    () => `collection-products-${slug.value}-${JSON.stringify(route.query)}`,
    async () => {
      const f = filters.value
      // Fetch pages 1..page and concat so Load-More accumulates and deep-links
      // (?page=3) hydrate the full list on first paint.
      // TODO(perf): once on the live API, switch to client-side append to avoid
      // re-fetching earlier pages on each Load-More.
      const responses = await Promise.all(
        Array.from({ length: f.page }, (_, i) =>
          getCategoryProducts(filtersToBody(f, slug.value, PAGE_SIZE, i + 1)),
        ),
      )
      const mapped = responses.map(mapCollectionResult)
      const last = mapped[mapped.length - 1]
      return {
        products: mapped.flatMap(m => m.products),
        totalCount: last?.totalCount ?? 0,
        pageCount: last?.pageCount ?? 0,
      }
    },
    { watch: [filters] },
  )

  const category = computed(() => metaData.value?.category ?? null)
  const spec = computed(() => metaData.value?.spec ?? { facets: [], maxPrice: 0 })
  const products = computed(() => result.value?.products ?? [])
  const totalCount = computed(() => result.value?.totalCount ?? 0)
  const pageCount = computed(() => result.value?.pageCount ?? 0)
  const hasMore = computed(() => filters.value.page < pageCount.value)

  function update(partial: Partial<CollectionFilters>) {
    const next: CollectionFilters = { ...filters.value, ...partial }
    // Any non-page change resets pagination to page 1.
    if (!('page' in partial)) next.page = 1
    router.push({ query: filtersToQuery(next) })
  }

  function loadMore() {
    if (hasMore.value) update({ page: filters.value.page + 1 })
  }

  return { category, spec, filters, products, totalCount, pageCount, hasMore, pending, error, refresh, update, loadMore }
}
```

- [ ] **Step 2: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add composables/useCollection.ts
git commit -m "feat(collection): add useCollection orchestration composable"
```

---

### Task 6: `CollectionHeader` component

**Files:**
- Create: `components/collection/CollectionHeader.vue`

**Interfaces:**
- Produces props: `{ title: string; description?: string; banner?: string; count: number; breadcrumb: { label: string; to?: string }[] }`.

- [ ] **Step 1: Write the component**

```vue
<template>
  <section class="container pt-8">
    <Breadcrumb :items="breadcrumb" />
    <div v-if="banner" class="mt-6 aspect-[3/1] overflow-hidden rounded-lg bg-neutral-100">
      <NuxtImg :src="banner" :alt="title" class="h-full w-full object-cover" />
    </div>
    <div class="mt-6">
      <h1 class="text-2xl font-bold tracking-tight md:text-3xl">{{ title }}</h1>
      <p v-if="description" class="mt-2 max-w-2xl text-sm text-neutral-500">{{ description }}</p>
      <p class="mt-3 text-xs uppercase tracking-[0.1em] text-neutral-400">{{ count }} products</p>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  description?: string
  banner?: string
  count: number
  breadcrumb: { label: string; to?: string }[]
}>()
</script>
```

- [ ] **Step 2: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add components/collection/CollectionHeader.vue
git commit -m "feat(collection): add CollectionHeader"
```

---

### Task 7: `CollectionFilters` component

**Files:**
- Create: `components/collection/CollectionFilters.vue`

**Interfaces:**
- Consumes: `FilterFacet` (`~~/types/spec`), `CollectionFilters` (`~~/types/collection`).
- Produces props: `{ facets: FilterFacet[]; maxPrice: number; filters: CollectionFilters; disabled?: boolean }`; emits `{ update: [Partial<CollectionFilters>] }`.

- [ ] **Step 1: Write the component**

```vue
<template>
  <div class="space-y-8" :class="{ 'pointer-events-none opacity-50': disabled }">
    <!-- Price range -->
    <section>
      <h3 class="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900">Price</h3>
      <div class="mt-3 flex items-center gap-2">
        <UInput v-model.number="localMin" type="number" :min="0" :max="maxPrice" placeholder="Min" class="w-24" />
        <span class="text-neutral-400">—</span>
        <UInput v-model.number="localMax" type="number" :min="0" :max="maxPrice" placeholder="Max" class="w-24" />
      </div>
      <UButton class="mt-3" size="xs" variant="soft" color="neutral" label="Apply" @click="applyPrice" />
    </section>

    <!-- Spec / colour facets -->
    <section v-for="facet in facets" :key="facet.id">
      <h3 class="text-xs font-semibold uppercase tracking-[0.1em] text-neutral-900">{{ facet.name }}</h3>
      <ul class="mt-3 space-y-2">
        <li v-for="val in facet.values" :key="val.id">
          <label class="flex cursor-pointer items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              class="size-4 accent-neutral-900"
              :checked="isChecked(facet.id, val.id)"
              @change="toggleSpec(facet.id, val.id)"
            >
            <span
              v-if="val.type === 1"
              class="inline-block size-4 rounded-full border border-neutral-200"
              :style="{ backgroundColor: val.swatch }"
            />
            <span>{{ val.label }}</span>
          </label>
        </li>
      </ul>
    </section>

    <UButton v-if="hasActive" variant="link" color="neutral" class="px-0" label="Clear all" @click="clearAll" />
  </div>
</template>

<script setup lang="ts">
import type { FilterFacet } from '~~/types/spec'
import type { CollectionFilters } from '~~/types/collection'

const props = defineProps<{
  facets: FilterFacet[]
  maxPrice: number
  filters: CollectionFilters
  disabled?: boolean
}>()

const emit = defineEmits<{ update: [Partial<CollectionFilters>] }>()

const localMin = ref<number | undefined>(props.filters.minPrice)
const localMax = ref<number | undefined>(props.filters.maxPrice)

// Keep the inputs in sync when filters change externally (e.g. Clear all / back button).
watch(() => [props.filters.minPrice, props.filters.maxPrice], ([min, max]) => {
  localMin.value = min
  localMax.value = max
})

const hasActive = computed(() =>
  props.filters.minPrice != null
  || props.filters.maxPrice != null
  || Object.values(props.filters.specs).some(v => v.length),
)

function isChecked(specId: string, valueId: string): boolean {
  return props.filters.specs[specId]?.includes(valueId) ?? false
}

function toggleSpec(specId: string, valueId: string) {
  const current = props.filters.specs[specId] ?? []
  const nextValues = current.includes(valueId)
    ? current.filter(id => id !== valueId)
    : [...current, valueId]
  const specs = { ...props.filters.specs, [specId]: nextValues }
  if (!nextValues.length) delete specs[specId]
  emit('update', { specs })
}

function applyPrice() {
  const min = Number.isFinite(localMin.value as number) ? Number(localMin.value) : undefined
  const max = Number.isFinite(localMax.value as number) ? Number(localMax.value) : undefined
  emit('update', { minPrice: min, maxPrice: max })
}

function clearAll() {
  localMin.value = undefined
  localMax.value = undefined
  emit('update', { minPrice: undefined, maxPrice: undefined, specs: {} })
}
</script>
```

- [ ] **Step 2: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds.

- [ ] **Step 3: Commit**

```bash
git add components/collection/CollectionFilters.vue
git commit -m "feat(collection): add CollectionFilters (price + facets)"
```

---

### Task 8: `CollectionToolbar` component

**Files:**
- Create: `components/collection/CollectionToolbar.vue`

**Interfaces:**
- Consumes: `SortKey` (`~~/types/collection`), `SORT_OPTIONS` (`~~/utils/collection-filters`).
- Produces props: `{ count: number; sort: SortKey }`; emits `{ 'update:sort': [SortKey]; 'open-filters': [] }`.

- [ ] **Step 1: Write the component**

```vue
<template>
  <div class="flex items-center justify-between gap-4 border-b border-neutral-200 py-4">
    <p class="text-xs uppercase tracking-[0.1em] text-neutral-500">{{ count }} results</p>
    <div class="flex items-center gap-3">
      <UButton
        class="lg:hidden"
        variant="outline"
        color="neutral"
        icon="i-lucide-sliders-horizontal"
        label="Filters"
        @click="emit('open-filters')"
      />
      <USelect
        :model-value="sort"
        :items="sortItems"
        value-key="value"
        class="w-48"
        @update:model-value="emit('update:sort', $event as SortKey)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import type { SortKey } from '~~/types/collection'
import { SORT_OPTIONS } from '~~/utils/collection-filters'

defineProps<{ count: number; sort: SortKey }>()
const emit = defineEmits<{ 'update:sort': [SortKey]; 'open-filters': [] }>()

const sortItems = SORT_OPTIONS.map(o => ({ label: o.label, value: o.key }))
</script>
```

- [ ] **Step 2: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds. (If `@nuxt/ui` v4 `USelect` rejects `value-key`/`items`, check an existing `USelect`/`USelectMenu` usage in the repo and match its prop names — adjust this component only.)

- [ ] **Step 3: Commit**

```bash
git add components/collection/CollectionToolbar.vue
git commit -m "feat(collection): add CollectionToolbar (sort + mobile filter trigger)"
```

---

### Task 9: `CollectionGrid` + `LoadMoreButton` components

**Files:**
- Create: `components/collection/CollectionGrid.vue`
- Create: `components/collection/LoadMoreButton.vue`

**Interfaces:**
- `CollectionGrid` props: `{ products: ProductCard[]; loading?: boolean }` (type imported as `ProductCardType` to avoid the component-name clash).
- `LoadMoreButton` props: `{ shown: number; total: number; hasMore: boolean; loading?: boolean }`; emits `{ load: [] }`.

- [ ] **Step 1: Write `components/collection/CollectionGrid.vue`**

```vue
<template>
  <div class="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3">
    <ProductCard v-for="p in products" :key="p.id" :product="p" />
    <template v-if="loading">
      <ProductCardSkeleton v-for="n in skeletonCount" :key="`sk-${n}`" />
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ProductCard as ProductCardType } from '~~/types/product'

const props = defineProps<{ products: ProductCardType[]; loading?: boolean }>()

// Show a fuller skeleton row on the initial load, a small top-up while paging.
const skeletonCount = computed(() => (props.products.length ? 3 : 6))
</script>
```

- [ ] **Step 2: Write `components/collection/LoadMoreButton.vue`**

```vue
<template>
  <div class="mt-12 flex flex-col items-center gap-3">
    <p class="text-xs uppercase tracking-[0.1em] text-neutral-400">
      Showing {{ shown }} of {{ total }}
    </p>
    <UButton
      v-if="hasMore"
      :loading="loading"
      variant="outline"
      color="neutral"
      size="lg"
      label="Load More"
      @click="emit('load')"
    />
  </div>
</template>

<script setup lang="ts">
defineProps<{ shown: number; total: number; hasMore: boolean; loading?: boolean }>()
const emit = defineEmits<{ load: [] }>()
</script>
```

- [ ] **Step 3: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds.

- [ ] **Step 4: Commit**

```bash
git add components/collection/CollectionGrid.vue components/collection/LoadMoreButton.vue
git commit -m "feat(collection): add CollectionGrid and LoadMoreButton"
```

---

### Task 10: Assemble `/collections/[slug]` page + SEO

**Files:**
- Modify: `app/pages/collections/[slug].vue` (full replace)

**Interfaces:**
- Consumes: `useCollection`, `buildBreadcrumbSchema` (`~~/utils/schema`), `CollectionHeader`, `CollectionToolbar`, `CollectionFilters`, `CollectionGrid`, `LoadMoreButton`, `EmptyState`, `ErrorState`.

- [ ] **Step 1: Replace the page**

```vue
<template>
  <div>
    <CollectionHeader
      :title="title"
      :description="category?.title ? undefined : undefined"
      :count="totalCount"
      :breadcrumb="breadcrumbItems"
    />

    <section class="container py-8">
      <CollectionToolbar
        :count="totalCount"
        :sort="filters.sort"
        @update:sort="s => update({ sort: s })"
        @open-filters="filtersOpen = true"
      />

      <div class="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[16rem_1fr]">
        <!-- Desktop filter sidebar -->
        <aside class="hidden lg:block">
          <CollectionFilters
            :facets="spec.facets"
            :max-price="spec.maxPrice"
            :filters="filters"
            :disabled="pending"
            @update="update"
          />
        </aside>

        <!-- Results -->
        <div>
          <ErrorState
            v-if="error"
            title="Something went wrong"
            description="We couldn't load this collection. Please try again."
          >
            <template #actions>
              <UButton color="neutral" label="Retry" @click="refresh" />
            </template>
          </ErrorState>

          <EmptyState
            v-else-if="!pending && !products.length"
            icon="i-lucide-package-search"
            title="No products found"
            description="Try removing a filter or widening your price range."
          />

          <template v-else>
            <CollectionGrid :products="products" :loading="pending" />
            <LoadMoreButton
              :shown="products.length"
              :total="totalCount"
              :has-more="hasMore"
              :loading="pending"
              @load="loadMore"
            />
          </template>
        </div>
      </div>
    </section>

    <!-- Mobile filters slide-over -->
    <USlideover v-model:open="filtersOpen" title="Filters" side="right">
      <template #body>
        <CollectionFilters
          :facets="spec.facets"
          :max-price="spec.maxPrice"
          :filters="filters"
          :disabled="pending"
          @update="onMobileUpdate"
        />
      </template>
    </USlideover>
  </div>
</template>

<script setup lang="ts">
import { buildBreadcrumbSchema } from '~~/utils/schema'
import type { CollectionFilters } from '~~/types/collection'

const route = useRoute()
const slug = computed(() => String(route.params.slug))

const { category, spec, filters, products, totalCount, pageCount, hasMore, pending, error, refresh, update, loadMore }
  = useCollection(slug)

const filtersOpen = ref(false)

function onMobileUpdate(partial: Partial<CollectionFilters>) {
  update(partial)
  filtersOpen.value = false
}

// Title: prefer the resolved category name, fall back to a humanised slug.
const title = computed(() =>
  category.value?.title || slug.value.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
)

const { siteUrl } = useRuntimeConfig().public
const baseUrl = computed(() => String(siteUrl).replace(/\/$/, ''))
const canonicalUrl = computed(() => `${baseUrl.value}/collections/${slug.value}`)

const breadcrumbItems = computed(() => [
  { label: 'Home', to: '/' },
  { label: 'Collections', to: '/collections' },
  { label: title.value },
])

// title is left bare — @nuxtjs/seo's titleTemplate appends "| OZERO".
useSeoMeta({
  title: () => title.value,
  description: () => `Shop ${title.value} from OZERO — premium gloves built for performance.`,
})

useHead(() => {
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'Home', url: `${baseUrl.value}/` },
    { name: 'Collections', url: `${baseUrl.value}/collections` },
    { name: title.value, url: canonicalUrl.value },
  ])
  const links: { rel: string; href: string }[] = [
    // Canonical excludes filter/page query so paginated/filtered views consolidate.
    { rel: 'canonical', href: canonicalUrl.value },
  ]
  if (filters.value.page > 1) {
    links.push({ rel: 'prev', href: `${canonicalUrl.value}?page=${filters.value.page - 1}` })
  }
  if (filters.value.page < pageCount.value) {
    links.push({ rel: 'next', href: `${canonicalUrl.value}?page=${filters.value.page + 1}` })
  }
  return {
    link: links,
    script: [{ type: 'application/ld+json', innerHTML: JSON.stringify(breadcrumbSchema) }],
  }
})
</script>
```

> Note: `CollectionHeader`'s `description`/`banner` are left undefined for now (the category list endpoint carries `seoDescription`/`imageUrl` but `mapCategory` doesn't expose a description/banner yet). If you want them wired, extend `Category` + `mapCategory` first — out of scope unless requested; leave a `TODO` instead.

Replace the two `undefined` description bindings with a clean prop (drop the `:description` line entirely) to avoid a lint/no-op:

```vue
    <CollectionHeader
      :title="title"
      :count="totalCount"
      :breadcrumb="breadcrumbItems"
    />
```

- [ ] **Step 2: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds. (If `USlideover` v4 uses a different open prop/slot, match an existing slide-over/modal usage — e.g. `components/cart/CartDrawer.vue` — and adjust.)

- [ ] **Step 3: Manual smoke (mock mode)**

Run: `pnpm dev` then open `/collections/winter-gloves`.
Expected: header + count (14), 12 cards, "Load More" reveals the last 2; sort dropdown and price/colour filters update the URL and re-query; mobile "Filters" opens the slide-over.

- [ ] **Step 4: Commit**

```bash
git add app/pages/collections/[slug].vue
git commit -m "feat(collection): assemble PLP page with filters, sort, load-more, SEO"
```

---

### Task 11: Wire `/collections` index to live categories

**Files:**
- Modify: `app/pages/collections/index.vue` (full replace)

**Interfaces:**
- Consumes: `getCategories` (auto-imported), `mapCategory` (`~~/services/adapters/category.adapter`), `CategoryTiles`, `EmptyState`, `SkeletonBlock`.
- `CategoryTiles` item shape (verbatim from the component): `{ label: string; sublabel: string; slug: string; bgClass: string; image?: string }`.

- [ ] **Step 1: Replace the page**

```vue
<template>
  <div>
    <section class="container py-10">
      <h1 class="text-2xl font-semibold">All Collections</h1>
      <p class="mt-2 text-sm text-neutral-500">Explore every category in the OZERO range.</p>
    </section>

    <div v-if="pending" class="container grid grid-cols-2 gap-4 pb-16 lg:grid-cols-4">
      <SkeletonBlock v-for="n in 4" :key="n" class="aspect-[3/4] rounded-lg" />
    </div>
    <EmptyState
      v-else-if="!tiles.length"
      icon="i-lucide-layers"
      title="No collections yet"
      description="Check back soon for new categories."
    />
    <CategoryTiles v-else :items="tiles" />
  </div>
</template>

<script setup lang="ts">
import { mapCategory } from '~~/services/adapters/category.adapter'

useSeoMeta({
  title: 'All Collections — OZERO',
  description: 'Browse every glove collection from OZERO.',
})

const { data, pending } = await useAsyncData('collections-index', () => getCategories())

const PLACEHOLDER_BG = 'bg-gradient-to-br from-neutral-200 to-neutral-300'

const tiles = computed(() =>
  (data.value ?? []).map(mapCategory).map(c => ({
    label: c.title,
    sublabel: c.productCount ? `${c.productCount} styles` : '',
    slug: c.slug,
    bgClass: PLACEHOLDER_BG,
    image: c.image,
  })),
)
</script>
```

- [ ] **Step 2: Verify build**

Run: `pnpm build:dev`
Expected: build succeeds.

- [ ] **Step 3: Manual smoke (mock mode)**

Run: `pnpm dev` then open `/collections`.
Expected: 4 category tiles (Winter Gloves / Sport & Training / Accessories / Work) linking to `/collections/<slug>`.

- [ ] **Step 4: Commit**

```bash
git add app/pages/collections/index.vue
git commit -m "feat(collection): wire collections index to live category list"
```

---

### Task 12: Documentation + README

**Files:**
- Create: `docs/collection-plp.md`
- Modify: `README.md` (add a feature/doc reference entry)

**Interfaces:** none (docs only).

- [ ] **Step 1: Write `docs/collection-plp.md`**

Document: routes (`/collections`, `/collections/[slug]`), the data flow (`useCollection` → api → adapters), URL query contract (`sort`, `page`, `price=min-max`, `spec_<id>=v1,v2`), the mock toggle (`NUXT_PUBLIC_USE_MOCK`), the `sortBy` and `keyName` `TODO(backend)` items to verify before going live, and the SEO outputs (canonical, BreadcrumbList, rel prev/next). Mirror the structure of an existing doc such as `docs/pdp-details-feature.md`.

- [ ] **Step 2: Update `README.md`**

Add a line under the relevant features/docs section pointing to `docs/collection-plp.md` (match the existing README list style).

- [ ] **Step 3: Run the full test + build gate**

Run: `pnpm test && pnpm build:dev`
Expected: all unit tests pass; build succeeds.

- [ ] **Step 4: Commit**

```bash
git add docs/collection-plp.md README.md
git commit -m "docs(collection): document PLP feature and update README"
```

---

## Self-Review

**Spec coverage** (spec §10 acceptance checklist):
- 分类头部(标题/描述/Banner/总数) → Task 6 + Task 10 (description/banner deferred with TODO, noted).
- 商品网格(ProductCard) → Task 9.
- 筛选(价格/规格/颜色) → Task 7 (+ codec Task 1, facets Task 2/4).
- 排序 → Task 8 (+ `SORT_OPTIONS` Task 1).
- Load More(含 loading) → Task 9 + Task 5 + Task 10.
- 面包屑 → Task 6/10 (reuses `Breadcrumb`).
- 空状态 → Task 10 (`EmptyState`).
- 集合索引页 → Task 11.
- SEO(BreadcrumbList/canonical/rel) → Task 10.
- Error/loading states → Task 9/10.
- Mock-first toggle → Task 4. URL state → Task 1/5.

**Placeholder scan:** The only `TODO`s are intentional backend-verification markers (`sortBy` enum, `keyName` semantics, perf re-fetch, deferred description/banner) explicitly sanctioned by the spec — no `TBD`/"implement later" gaps in code steps.

**Type consistency:** `CollectionFilters`/`SortKey`/`CollectionResult`/`FilterFacet`/`SpecData` defined in Task 1–2 and consumed unchanged in Tasks 4–10. `mapCollectionResult`/`mapSpecData`/`mapCategory` signatures match across api ↔ composable. `update(partial)`/`loadMore()` names consistent between Task 5 (composable) and Task 8/10 (consumers). `RawCollectionResponse` defined in Task 3, imported by Task 4. Component prop/emit names (`update`, `update:sort`, `open-filters`, `load`) match between definitions and the page wiring in Task 10.
