# Storefront Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build submitted product search with reusable popular-term and recommended-product discovery while retaining a safe typed extension point for future blog results.

**Architecture:** Split optional discovery data from submitted result data with `useSearchDiscovery` and `useSearchResults`. Both flows use typed API wrappers and adapters; pages and components consume only stable `SearchDiscovery`, `SearchResult`, and `ProductCard` models. Result pagination follows the collection page's `?page=N` Load More pattern, while recoverable failures remain local to the search UI.

**Tech Stack:** Nuxt 4.4, Vue 3.5, TypeScript 6, Nuxt UI 4, Pinia 3, Vitest 4, Nuxt Test Utils, `$fetch`

**Spec:** `docs/superpowers/specs/2026-08-27-search-design.md`

## Global Constraints

- Preserve the repository flow `pages/components -> composables -> services/api -> services/adapters -> types`.
- Components and pages must never read Tarbo backend field names or call API functions directly.
- Use `$fetch` through `createApiClient()`; do not add Axios or a server proxy.
- Product search occurs only after submit or popular-term selection; do not add typeahead requests.
- Send the current `ozero_currency` value in the `currency` header for both search endpoints.
- Use `pageSize: 12` and record accumulated Load More depth in `?page=N`.
- Do not render blog results in Phase 1; preserve valid blog summaries only as an extension point.
- Search empty/error states remain local and must not invoke the global Nuxt error page.
- Keep the default `NUXT_PUBLIC_USE_MOCK=true` development path functional.
- Use existing `ProductCard`, `CollectionGrid`, `ProductCardSkeleton`, `EmptyState`, and `ErrorState` primitives.

## File Map

**Stable contracts and mapping**

- Modify `types/search.ts`: typed discovery/result contracts.
- Modify `services/adapters/search.adapter.ts`: validate and normalize both Tarbo response shapes.
- Modify `test/unit/adapters/search.adapter.test.ts`: adapter contract coverage.

**API and mock behavior**

- Modify `services/api/search.ts`: typed POST/GET wrappers, currency headers, and mock-mode responses.
- Create `services/mocks/search-discovery.fixture.json`: deterministic popular terms and recommended products.
- Create `test/unit/api/search.test.ts`: endpoint method/body/header and mock filtering tests.

**State and routing**

- Modify `utils/search.ts`: normalize query page values.
- Modify `test/unit/utils/search.test.ts`: page normalization coverage.
- Delete `composables/useSearch.ts`: remove the unused pass-through API surface.
- Create `composables/useSearchDiscovery.ts`: per-currency discovery cache and retry state.
- Create `composables/useSearchResults.ts`: SSR result loading, accumulation, page navigation, and retry state.
- Create `test/unit/composables/useSearchDiscovery.test.ts`.
- Create `test/unit/composables/useSearchResults.test.ts`.

**Presentation**

- Create `components/search/SearchDiscovery.vue`: reusable compact/wide discovery presentation.
- Create `components/search/SearchResults.vue`: result loading/success/empty/error presentation.
- Modify `components/search/SearchModal.vue`: lazy discovery loading and term submission.
- Modify `app/pages/search/index.vue`: landing form plus discovery content.
- Modify `app/pages/search/[keyword].vue`: wire submitted search to `useSearchResults`.
- Create `test/unit/components/search/SearchDiscovery.test.ts`.
- Create `test/unit/components/search/SearchResults.test.ts`.
- Modify `test/unit/pages/search-routes.test.ts`: verify both pages use the shared flows.

**Error link and documentation**

- Modify `app/error.vue`: normalize `/search/` to `/search`.
- Delete `docs/search-placeholder.md`.
- Create `docs/search.md`: implemented search integration documentation.
- Modify `.gitignore`: track `docs/search.md` instead of the removed placeholder document.
- Modify `README.md`: add the search feature and documentation link.

---

### Task 1: Stable Search Types and Tarbo Adapters

**Files:**
- Modify: `types/search.ts`
- Modify: `services/adapters/search.adapter.ts`
- Test: `test/unit/adapters/search.adapter.test.ts`

**Interfaces:**
- Consumes: `ProductCard`, `BlogPostSummary`, `mapProductCard`, and `mapBlogPostSummary`.
- Produces: `SearchDiscovery`, `SearchResult`, `InvalidSearchResponseError`, `mapSearchDiscovery(raw)`, and `mapSearchResult(raw)`.

- [ ] **Step 1: Replace the pass-through adapter tests with failing contract tests**

Write tests that use a rich product fixture and assert the actual live response nesting:

```ts
import { describe, expect, it } from 'vitest'
import {
  InvalidSearchResponseError,
  mapSearchDiscovery,
  mapSearchResult,
} from '../../../services/adapters/search.adapter'

const glove = {
  id: 41,
  keyName: 'thermal-glove',
  productName: 'Thermal Glove',
  coverImage: '/thermal.jpg',
  country: 'USD',
  productSKUInfos: [{ id: 401, sellingPrice: 39, originalPrice: 49, stockQuantity: 8, currencyName: 'USD' }],
}

describe('search adapters', () => {
  it('maps preferred and fallback product collections without duplicates', () => {
    const result = mapSearchResult({
      models: {
        productModels: [glove],
        models: [glove, { ...glove, id: 42, keyName: 'work-glove', productName: 'Work Glove' }],
        pageCount: '2',
        totalCount: '13',
      },
      blogModels: {
        models: [{ id: 7, keyName: 'winter-guide', title: 'Winter Guide' }],
        productModels: [glove],
      },
      eventId: 'event-1',
    })

    expect(result.products.map(product => product.slug)).toEqual(['thermal-glove', 'work-glove'])
    expect(result.totalCount).toBe(13)
    expect(result.pageCount).toBe(2)
    expect(result.eventId).toBe('event-1')
    expect(result.blogPosts).toEqual([{ id: '7', slug: 'winter-guide', title: 'Winter Guide' }])
  })

  it('accepts a valid empty product page', () => {
    expect(mapSearchResult({ models: { productModels: [], pageCount: 0, totalCount: 0 } })).toMatchObject({
      products: [],
      totalCount: 0,
      pageCount: 0,
    })
  })

  it('rejects a response that has no product result section', () => {
    expect(() => mapSearchResult({ eventId: 'broken' })).toThrow(InvalidSearchResponseError)
  })

  it('normalizes discovery words and products', () => {
    const discovery = mapSearchDiscovery({ products: [glove], words: [' winter ', '', 'winter', 'work'] })
    expect(discovery.words).toEqual(['winter', 'work'])
    expect(discovery.products[0]).toMatchObject({ slug: 'thermal-glove', title: 'Thermal Glove' })
  })
})
```

- [ ] **Step 2: Run the adapter test and verify the old contract fails**

Run: `pnpm test -- test/unit/adapters/search.adapter.test.ts`

Expected: FAIL because the typed contracts, discovery mapper, nested response mapping, and invalid-response error do not exist.

- [ ] **Step 3: Define stable search contracts**

Replace `types/search.ts` with:

```ts
import type { BlogPostSummary } from '~~/types/blog'
import type { ProductCard } from '~~/types/product'

export interface SearchDiscovery {
  words: string[]
  products: ProductCard[]
}

export interface SearchResult {
  products: ProductCard[]
  blogPosts: BlogPostSummary[]
  totalCount: number
  pageCount: number
  eventId?: string
}
```

- [ ] **Step 4: Implement strict boundary validation and normalization**

Implement `services/adapters/search.adapter.ts` with these behaviors:

```ts
import { mapBlogPostSummary } from '~~/services/adapters/blog.adapter'
import { mapProductCard, type RawProduct } from '~~/services/adapters/product.adapter'
import type { SearchDiscovery, SearchResult } from '~~/types/search'

type UnknownRecord = Record<string, unknown>

export class InvalidSearchResponseError extends Error {
  constructor() {
    super('The search service returned an invalid response.')
    this.name = 'InvalidSearchResponseError'
  }
}

function record(value: unknown): UnknownRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as UnknownRecord
    : null
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function count(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? Math.max(0, Math.trunc(parsed)) : 0
}

function uniqueProducts(values: unknown[]) {
  const seen = new Set<string>()
  return values.map(value => mapProductCard(value as RawProduct)).filter((product, index) => {
    const key = product.id ? `id:${product.id}` : product.slug ? `slug:${product.slug}` : `index:${index}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function mapSearchDiscovery(raw: unknown): SearchDiscovery {
  const source = record(raw)
  const seenWords = new Set<string>()
  const words = array(source?.words).map(String).map(word => word.trim()).filter((word) => {
    if (!word || seenWords.has(word)) return false
    seenWords.add(word)
    return true
  })
  return { words, products: uniqueProducts(array(source?.products)) }
}

export function mapSearchResult(raw: unknown): SearchResult {
  const source = record(raw)
  const productPage = record(source?.models)
  if (!productPage || (!Array.isArray(productPage.productModels) && !Array.isArray(productPage.models))) {
    throw new InvalidSearchResponseError()
  }

  const blogPage = record(source?.blogModels)
  const blogPosts = array(blogPage?.models)
    .filter((value) => {
      const item = record(value)
      return typeof item?.title === 'string' && item.title.trim().length > 0
    })
    .map(mapBlogPostSummary)

  return {
    products: uniqueProducts([...array(productPage.productModels), ...array(productPage.models)]),
    blogPosts,
    totalCount: count(productPage.totalCount),
    pageCount: count(productPage.pageCount),
    ...(typeof source?.eventId === 'string' && source.eventId ? { eventId: source.eventId } : {}),
  }
}
```

- [ ] **Step 5: Run adapter tests**

Run: `pnpm test -- test/unit/adapters/search.adapter.test.ts test/unit/adapters/product.adapter.test.ts test/unit/adapters/blog.adapter.test.ts`

Expected: PASS.

- [ ] **Step 6: Commit the stable data boundary**

```bash
git add types/search.ts services/adapters/search.adapter.ts test/unit/adapters/search.adapter.test.ts
git commit -m "feat(search): normalize Tarbo search responses"
```

---

### Task 2: Typed Search API Wrappers and Mock Mode

**Files:**
- Modify: `services/api/search.ts`
- Create: `services/mocks/search-discovery.fixture.json`
- Create: `test/unit/api/search.test.ts`

**Interfaces:**
- Consumes: `createApiClient()` and `RawProduct`.
- Produces: `SearchProductsRequest`, `searchProducts(body, currency)`, and `getSearchDiscovery(currency)` returning raw adapter input.

- [ ] **Step 1: Write failing API contract tests**

Create `test/unit/api/search.test.ts` that stubs runtime config and the API client, then verifies:

```ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../../../services/api/client', () => ({ createApiClient: () => apiMocks.request }))

describe('search API', () => {
  beforeEach(() => {
    vi.resetModules()
    vi.clearAllMocks()
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: false } }))
  })

  it('posts the exact product-search request with currency', async () => {
    apiMocks.request.mockResolvedValue({ models: { productModels: [] } })
    const { searchProducts } = await import('../../../services/api/search')
    await searchProducts({ keyWord: 'winter', pageIndex: 2, pageSize: 12 }, 'USD')
    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchDataSource', {
      method: 'POST',
      headers: { currency: 'USD' },
      body: { keyWord: 'winter', pageIndex: 2, pageSize: 12 },
    })
  })

  it('gets discovery data with currency', async () => {
    apiMocks.request.mockResolvedValue({ products: [], words: [] })
    const { getSearchDiscovery } = await import('../../../services/api/search')
    await getSearchDiscovery('CAD')
    expect(apiMocks.request).toHaveBeenCalledWith('/Search/GetSearchProductDataSourceList', {
      method: 'GET',
      headers: { currency: 'CAD' },
    })
  })
})
```

Add this mock-mode case so the repository's default development mode is executable:

```ts
it('filters and paginates local products without calling the network in mock mode', async () => {
  vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock: true } }))
  const { searchProducts, getSearchDiscovery } = await import('../../../services/api/search')

  const result = await searchProducts({ keyWord: 'GLOVE', pageIndex: 1, pageSize: 2 }, 'USD')
  const discovery = await getSearchDiscovery('USD')

  expect(result.models.productModels).toHaveLength(2)
  expect(result.models.totalCount).toBeGreaterThan(2)
  expect(result.models.pageCount).toBeGreaterThan(1)
  expect(discovery.words).toContain('winter gloves')
  expect(apiMocks.request).not.toHaveBeenCalled()
})
```

- [ ] **Step 2: Run the API test and verify it fails**

Run: `pnpm test -- test/unit/api/search.test.ts`

Expected: FAIL because the discovery wrapper, typed currency parameter, and mock behavior do not exist.

- [ ] **Step 3: Add deterministic discovery fixture data**

Create `services/mocks/search-discovery.fixture.json` with at least four popular terms and four backend-shaped products copied from the existing collection fixture. Use these exact popular terms:

```json
{
  "words": ["winter gloves", "work gloves", "touchscreen gloves", "ski gloves"],
  "products": [
    { "id": 101, "keyName": "alpine-insulated-glove", "productName": "Alpine Insulated Glove", "coverImage": "/mock-images/product-1.jpg", "sellingPrice": 59, "currencyName": "USD" },
    { "id": 103, "keyName": "trail-grip-glove", "productName": "Trail Grip Glove", "coverImage": "/mock-images/product-3.jpg", "sellingPrice": 39, "currencyName": "USD" },
    { "id": 104, "keyName": "thermal-liner-glove", "productName": "Thermal Liner Glove", "coverImage": "/mock-images/product-4.jpg", "sellingPrice": 24, "currencyName": "USD" },
    { "id": 114, "keyName": "heated-touch-glove", "productName": "Heated Touch Glove", "coverImage": "/mock-images/product-14.jpg", "sellingPrice": 129, "currencyName": "USD" }
  ]
}
```

- [ ] **Step 4: Implement typed real and mock API paths**

Use this public request contract in `services/api/search.ts`:

```ts
export interface SearchProductsRequest {
  keyWord: string
  pageIndex: number
  pageSize: number
}

export async function searchProducts(body: SearchProductsRequest, currency: string) {
  const config = useRuntimeConfig()
  if (config.public.useMock) return buildMockSearchResponse(body)
  return createApiClient()('/Search/GetSearchDataSource', {
    method: 'POST',
    headers: { currency },
    body,
  })
}

export async function getSearchDiscovery(currency: string) {
  const config = useRuntimeConfig()
  if (config.public.useMock) return searchDiscoveryFixture
  return createApiClient()('/Search/GetSearchProductDataSourceList', {
    method: 'GET',
    headers: { currency },
  })
}
```

`buildMockSearchResponse` must trim/lowercase `keyWord`, match `productName`, `keyName`, or `labels`, slice by the 1-based page index, and return the real Tarbo nesting with empty blog collections and `eventId: 'mock-search'`.

- [ ] **Step 5: Run API tests**

Run: `pnpm test -- test/unit/api/search.test.ts`

Expected: PASS for real request contracts and mock behavior.

- [ ] **Step 6: Commit API and fixture support**

```bash
git add services/api/search.ts services/mocks/search-discovery.fixture.json test/unit/api/search.test.ts
git commit -m "feat(search): add product and discovery API clients"
```

---

### Task 3: Search Route State and Composables

**Files:**
- Modify: `utils/search.ts`
- Modify: `test/unit/utils/search.test.ts`
- Delete: `composables/useSearch.ts`
- Create: `composables/useSearchDiscovery.ts`
- Create: `composables/useSearchResults.ts`
- Create: `test/unit/composables/useSearchDiscovery.test.ts`
- Create: `test/unit/composables/useSearchResults.test.ts`

**Interfaces:**
- Consumes: `getSearchDiscovery`, `searchProducts`, `mapSearchDiscovery`, `mapSearchResult`, `useCurrency`, `useRoute`, and `useRouter`.
- Produces: `normalizeSearchPage(value)`, `useSearchDiscovery()`, and async `useSearchResults(keyword)`.

- [ ] **Step 1: Add failing page normalization tests**

Extend `test/unit/utils/search.test.ts`:

```ts
import { buildSearchPath, normalizeSearchKeyword, normalizeSearchPage } from '../../../utils/search'

it('normalizes search page query values', () => {
  expect(normalizeSearchPage(undefined)).toBe(1)
  expect(normalizeSearchPage('3')).toBe(3)
  expect(normalizeSearchPage(['4', '5'])).toBe(4)
  expect(normalizeSearchPage('2.5')).toBe(1)
  expect(normalizeSearchPage('0')).toBe(1)
  expect(normalizeSearchPage('-1')).toBe(1)
  expect(normalizeSearchPage('wrong')).toBe(1)
})
```

- [ ] **Step 2: Implement `normalizeSearchPage` and run utility tests**

Implementation:

```ts
export function normalizeSearchPage(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value
  const parsed = Number(first)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1
}
```

Run: `pnpm test -- test/unit/utils/search.test.ts`

Expected: PASS.

- [ ] **Step 3: Write failing discovery composable tests**

Create a Nuxt-environment test that mocks `getSearchDiscovery`, calls `load()` twice for USD, and asserts one API call. Change the `ozero_currency` cookie to CAD and assert a second API call. Reject the API request and assert `error.value` is populated while `data.value` remains `{ words: [], products: [] }`; call `refresh()` and assert it retries.

Use these returned bindings in assertions:

```ts
const { data, pending, error, load, refresh } = useSearchDiscovery()
```

- [ ] **Step 4: Implement per-currency discovery cache**

`useSearchDiscovery` must use Nuxt `useState` records keyed by normalized currency so SSR state is request-scoped and client hydration can reuse it:

```ts
const cache = useState<Record<string, SearchDiscovery>>('search-discovery-cache', () => ({}))
const pendingKeys = useState<Record<string, boolean>>('search-discovery-pending', () => ({}))
const errors = useState<Record<string, string>>('search-discovery-errors', () => ({}))
```

`load(force = false)` returns cached data unless forced, clears the currency-specific error before requesting, maps through `mapSearchDiscovery`, and records a readable fallback error. `refresh()` calls `load(true)`.

- [ ] **Step 5: Write failing result composable tests**

Create `test/unit/composables/useSearchResults.test.ts` with Nuxt runtime mocks. Cover these concrete cases:

- route `/search/winter?page=2` calls `searchProducts` for pages 1 and 2 with `pageSize: 12` and the current currency;
- mapped products from both pages are accumulated in order;
- a page-2 rejection retains page-1 products and exposes `appendError`;
- a page-1 rejection exposes `initialError` and no products;
- `loadMore()` pushes the current route query with the next numeric page;
- `retry()` refreshes the active async-data request.

The public return shape must be:

```ts
{
  products,
  totalCount,
  pageCount,
  blogPosts,
  eventId,
  page,
  pending,
  initialError,
  appendError,
  hasMore,
  loadMore,
  retry,
}
```

- [ ] **Step 6: Implement SSR-compatible accumulated result loading**

Implement async `useSearchResults(keyword: Ref<string>)` with `useAsyncData`. Key it by normalized keyword, normalized route page, and currency. Request pages sequentially from 1 through the requested page. Rethrow a page-1 failure so Nuxt populates `error`; for a later failure, return the successfully accumulated products plus a readable `appendError` and stop requesting more pages.

For every request call:

```ts
searchProducts({
  keyWord: keyword.value,
  pageIndex,
  pageSize: 12,
}, currency.value)
```

Merge mapped pages by product ID/slug, take counts from the last successful page, retain the first non-empty `eventId`, and concatenate only valid reserved `blogPosts`. `loadMore()` pushes `page + 1` while retaining unrelated query parameters.

- [ ] **Step 7: Remove the obsolete pass-through composable and run focused tests**

Delete `composables/useSearch.ts`; no current caller uses it, and leaving it would expose an untyped API-bypass path.

Run:

```bash
pnpm test -- test/unit/utils/search.test.ts test/unit/composables/useSearchDiscovery.test.ts test/unit/composables/useSearchResults.test.ts
```

Expected: PASS.

- [ ] **Step 8: Commit state and routing behavior**

```bash
git add utils/search.ts test/unit/utils/search.test.ts composables/useSearchDiscovery.ts composables/useSearchResults.ts test/unit/composables/useSearchDiscovery.test.ts test/unit/composables/useSearchResults.test.ts
git add -u composables/useSearch.ts
git commit -m "feat(search): add discovery and result state"
```

---

### Task 4: Shared Discovery UI

**Files:**
- Create: `components/search/SearchDiscovery.vue`
- Modify: `components/search/SearchModal.vue`
- Modify: `app/pages/search/index.vue`
- Create: `test/unit/components/search/SearchDiscovery.test.ts`

**Interfaces:**
- Consumes: `SearchDiscovery`, `useSearchDiscovery()`, and `buildSearchPath()`.
- Produces: `SearchDiscovery` component props `data`, `pending`, `error`, `compact`; emits `select(keyword)` and `retry()`.

- [ ] **Step 1: Write failing presentation tests**

Mount `SearchDiscovery.vue` with stubs for `ProductCard`, `ProductCardSkeleton`, `UButton`, and `UIcon`. Assert:

```ts
expect(wrapper.text()).toContain('Popular searches')
expect(wrapper.text()).toContain('winter gloves')
expect(wrapper.text()).toContain('Recommended for you')
await wrapper.get('[data-search-word="winter gloves"]').trigger('click')
expect(wrapper.emitted('select')).toEqual([['winter gloves']])
```

Add tests where `pending: true` renders discovery skeletons and where `error: 'Unavailable'` renders a retry button that emits `retry` without hiding the parent search form.

- [ ] **Step 2: Run the component test and verify it fails**

Run: `pnpm test -- test/unit/components/search/SearchDiscovery.test.ts`

Expected: FAIL because the shared component does not exist.

- [ ] **Step 3: Implement the shared discovery component**

Render:

- popular terms as keyboard-accessible neutral buttons with `data-search-word`;
- up to four recommended products in compact mode and up to eight in wide mode;
- `ProductCardSkeleton` items during discovery loading;
- a small inline error message plus retry button on discovery failure.

The component contains no navigation or API calls; it emits `select` and `retry` only.

- [ ] **Step 4: Wire lazy discovery into the modal**

In `SearchModal.vue`:

- watch `ui.isSearchOpen` and call `discovery.load()` only when it becomes true;
- widen the modal content enough for the compact product grid;
- render `SearchDiscovery` below the input;
- popular-term selection assigns the term and calls the existing submit path;
- close and clear the modal only after navigation is initiated;
- keep typing submit-only, with no keyword watcher that calls the API.

- [ ] **Step 5: Wire the same discovery flow into `/search`**

In `app/pages/search/index.vue`, call `await discovery.load()` during page setup, retain the existing search form, replace the start-only empty state with `<SearchDiscovery :compact="false">`, and navigate through `buildSearchPath` for both typed submission and term selection.

- [ ] **Step 6: Run shared discovery tests and route-helper tests**

Run:

```bash
pnpm test -- test/unit/components/search/SearchDiscovery.test.ts test/unit/utils/search.test.ts test/unit/pages/search-routes.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit the reusable discovery experience**

```bash
git add components/search/SearchDiscovery.vue components/search/SearchModal.vue app/pages/search/index.vue test/unit/components/search/SearchDiscovery.test.ts
git commit -m "feat(search): show popular and recommended discovery"
```

---

### Task 5: Submitted Product Results UI

**Files:**
- Create: `components/search/SearchResults.vue`
- Modify: `app/pages/search/[keyword].vue`
- Create: `test/unit/components/search/SearchResults.test.ts`
- Modify: `test/unit/pages/search-routes.test.ts`

**Interfaces:**
- Consumes: `ProductCard[]`, `useSearchResults(keyword)`, `SearchDiscovery`, and existing state components.
- Produces: `SearchResults` props for all page states; emits `retry()` and `loadMore()`.

- [ ] **Step 1: Write failing result-state component tests**

Create tests for five explicit states:

1. `pending: true` with no products renders an accessible `role="status"` loading message and product skeletons.
2. Products render the result count, `CollectionGrid`, and Load More when `hasMore` is true.
3. No products and no error render `No results for “winter”` and the discovery slot.
4. `initialError` renders the local `ErrorState` and emits `retry`.
5. `appendError` keeps `CollectionGrid` mounted and renders an inline retry action below it.

Use this props contract:

```ts
defineProps<{
  keyword: string
  products: ProductCard[]
  totalCount: number
  pending: boolean
  initialError: string
  appendError: string
  hasMore: boolean
}>()
```

- [ ] **Step 2: Run the state test and verify it fails**

Run: `pnpm test -- test/unit/components/search/SearchResults.test.ts`

Expected: FAIL because `SearchResults.vue` does not exist.

- [ ] **Step 3: Implement `SearchResults.vue`**

Keep it presentation-only. Use `CollectionGrid` for results and incremental skeletons, `ErrorState` only for the initial failure, `EmptyState` for a valid empty response, and an `aria-live="polite"` status line containing either the total result count or the active request state. Provide a named `discovery` slot inside the empty state.

- [ ] **Step 4: Replace the keyword route's backend handoff marker with the result flow**

In `app/pages/search/[keyword].vue`:

- normalize `route.params.keyword` with `normalizeSearchKeyword`;
- keep the input synchronized with route keyword changes;
- `await useSearchResults(keyword)` and pass its values into `SearchResults`;
- load discovery only when the successful result is empty;
- submit through `buildSearchPath(keywordInput.value)` so a new keyword drops the previous `page` query;
- add `robots: 'noindex,follow'` to search result SEO metadata;
- do not call `showError`, `createError`, or any API wrapper directly.

- [ ] **Step 5: Strengthen search page wiring tests**

Extend `test/unit/pages/search-routes.test.ts` to read both page sources and assert:

```ts
expect(keywordSource).toContain('await useSearchResults(keyword)')
expect(keywordSource).toContain('<SearchResults')
expect(keywordSource).not.toContain('GetSearchDataSource')
expect(landingSource).toContain('<SearchDiscovery')
expect(keywordSource).toContain("robots: 'noindex,follow'")
```

- [ ] **Step 6: Run result, composable, and route tests**

Run:

```bash
pnpm test -- test/unit/components/search/SearchResults.test.ts test/unit/composables/useSearchResults.test.ts test/unit/pages/search-routes.test.ts
```

Expected: PASS.

- [ ] **Step 7: Commit submitted result UI**

```bash
git add components/search/SearchResults.vue app/pages/search/[keyword].vue test/unit/components/search/SearchResults.test.ts test/unit/pages/search-routes.test.ts
git commit -m "feat(search): render paginated product results"
```

---

### Task 6: Global Error Link and Feature Documentation

**Files:**
- Modify: `app/error.vue`
- Delete: `docs/search-placeholder.md`
- Create: `docs/search.md`
- Modify: `.gitignore`
- Modify: `README.md`

**Interfaces:**
- Consumes: completed search behavior and backend compatibility decisions.
- Produces: normalized global error action and durable contributor documentation.

- [ ] **Step 1: Normalize the global 404 search link**

Change only:

```vue
<UButton to="/search" color="neutral" variant="outline">Browse products</UButton>
```

Do not route search API failures through `app/error.vue`.

- [ ] **Step 2: Replace the tracked placeholder document with implemented search documentation**

Remove `docs/search-placeholder.md` and create `docs/search.md` with these concrete sections:

- Routes and submit-only behavior.
- `GetSearchDataSource` and `GetSearchProductDataSourceList` request contracts.
- `useSearchDiscovery` versus `useSearchResults` responsibilities.
- `models.productModels`/`models.models` compatibility and blog contamination handling.
- Mock mode behavior and the `currency` header.
- Loading, empty, initial error, append error, and retry states.
- Blog result rendering explicitly deferred while `blogPosts` remains typed.
- Focused tests and the `pnpm test` / `pnpm build:dev` quality gates.

- [ ] **Step 3: Track the new document and update README**

In `.gitignore`, replace `!docs/search-placeholder.md` with `!docs/search.md`.

In `README.md`, add a Search bullet in the appropriate feature/documentation section that links to `docs/search.md` and states that Phase 1 provides submitted product search plus shared popular terms/recommendations, with blog rendering deferred.

- [ ] **Step 4: Verify documentation paths and error-link regression**

Run:

```bash
pnpm test -- test/unit/pages/search-routes.test.ts
git diff --check
```

Expected: tests pass and `git diff --check` produces no output.

- [ ] **Step 5: Commit error-link and documentation updates**

```bash
git add app/error.vue docs/search.md .gitignore README.md
git add -u docs/search-placeholder.md
git commit -m "docs(search): document storefront search flow"
```

---

### Task 7: Full Verification and Live Contract Check

**Files:**
- Modify only files required to resolve failures caused by Tasks 1–6.

**Interfaces:**
- Consumes: the complete search implementation.
- Produces: evidence that unit, type/build, mock, and optional live paths work.

- [ ] **Step 1: Run the complete unit suite**

Run: `pnpm test`

Expected: all Vitest suites pass with no unhandled rejection.

- [ ] **Step 2: Run the development build gate**

Run: `pnpm build:dev`

Expected: Nuxt build exits 0 with no TypeScript, Vue template, or auto-import collision error.

- [ ] **Step 3: Inspect the final patch for accidental scope expansion**

Run:

```bash
git status --short
git diff --check HEAD~6..HEAD
git diff --stat HEAD~6..HEAD
```

Expected: only search files, the single error link, search documentation, `.gitignore`, and README changed; whitespace check produces no output.

- [ ] **Step 4: Verify the real backend when the development environment is configured**

With `NUXT_PUBLIC_USE_MOCK=false` and the documented Tarbo API base configured, verify anonymously:

- opening `/search` displays backend popular terms and recommended products;
- submitting a known product keyword sends one POST after submit and renders product cards;
- Load More requests the next 1-based page with `pageSize: 12`;
- a zero-result term shows the local empty state;
- blocking the API request shows local retry UI and never opens `app/error.vue`.

If the test backend is unavailable, record that the optional live check was skipped; unit and build gates remain mandatory.

- [ ] **Step 5: Commit any verification-only corrections**

If Steps 1–4 required code corrections, stage only those files and commit:

```bash
git commit -m "fix(search): resolve verification findings"
```

If no corrections were required, do not create an empty commit.
