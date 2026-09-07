# Search Reliability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make discovery and paginated product search safe outside Nuxt's synchronous setup context, preserve accumulated results through later-page failures, and expose only stable user-facing errors.

**Architecture:** `services/api/search.ts` will expose a synchronously initialized search API object that captures runtime config and the shared API client once. Search composables will create that object during setup and call its plain async methods later. Paginated results will record the last successfully loaded page so `hasMore` follows loaded data rather than the requested URL depth.

**Tech Stack:** Nuxt 4, Vue 3 composables, TypeScript, `$fetch`, Vitest, `@nuxt/test-utils`.

**Spec:** `docs/search.md`

## Global Constraints

- Do not call Nuxt composables from delayed search request functions.
- Preserve the exact Tarbo endpoint paths, request bodies, and `currency` headers.
- Restore `?page=N` by loading pages `1..N` in order, capped at 50 pages.
- Retain earlier products when a later page fails and keep retry local.
- Send technical failures to the console; UI state uses stable English copy.
- Keep components dependent on stable frontend models, never raw backend fields.

---

### Task 1: Synchronously initialize the search API

**Files:**
- Modify: `services/api/search.ts`
- Modify: `test/unit/api/search.test.ts`
- Modify: `composables/useSearchDiscovery.ts`
- Modify: `composables/useSearchResults.ts`
- Modify: `test/unit/composables/useSearchDiscovery.test.ts`
- Modify: `test/unit/composables/useSearchResults.test.ts`

**Interfaces:**
- Produces: `createSearchApi(): { searchProducts(body, currency): Promise<unknown>; getSearchDiscovery(currency): Promise<unknown> }`
- Consumes: `useRuntimeConfig()` and `createApiClient()` exactly once during composable setup.

- [ ] **Step 1: Write failing API and composable tests**

Add tests proving the factory is created synchronously and its returned functions still work after the simulated setup window closes:

```ts
let setupActive = true
const api = createSearchApi()
setupActive = false
await api.getSearchDiscovery('USD')
```

The test double for `createSearchApi` must throw if it is first invoked after `useSearchDiscovery()` or `useSearchResults()` returns.

- [ ] **Step 2: Verify the tests fail for the missing factory/setup behavior**

Run:

```bash
pnpm test -- test/unit/api/search.test.ts test/unit/composables/useSearchDiscovery.test.ts test/unit/composables/useSearchResults.test.ts
```

Expected: failure because current delayed functions call `useRuntimeConfig()`/`createApiClient()` at request time and composables do not create the API during setup.

- [ ] **Step 3: Implement the minimal factory**

Capture dependencies before returning request methods:

```ts
export function createSearchApi() {
  const config = useRuntimeConfig()
  const request = config.public.useMock ? undefined : createApiClient()

  return {
    searchProducts: async (body: SearchProductsRequest, currency: string) =>
      config.public.useMock
        ? buildMockSearchResponse(body)
        : request!('/Search/GetSearchDataSource', { method: 'POST', headers: { currency }, body }),
    getSearchDiscovery: async (currency: string) =>
      config.public.useMock
        ? searchDiscoveryFixture
        : request!('/Search/GetSearchProductDataSourceList', { method: 'GET', headers: { currency } }),
  }
}
```

Initialize it at the top of both search composables, then use the captured methods inside `useAsyncData`, Promise microtasks, and retry functions.

- [ ] **Step 4: Re-run the focused tests and confirm they pass**

### Task 2: Make pagination state follow successful page depth

**Files:**
- Modify: `composables/useSearchResults.ts`
- Modify: `test/unit/composables/useSearchResults.test.ts`
- Verify: `components/search/SearchResults.vue`
- Verify: `test/unit/components/search/SearchResults.test.ts`

**Interfaces:**
- Produces: internal `loadedPage: number` on `AccumulatedSearchResult`.
- Preserves: public `hasMore`, `loadMore`, and `retry` interface.

- [ ] **Step 1: Add failing pagination regressions**

Cover these literal outcomes:

```ts
expect(results.products.value).toHaveLength(15) // 12 + 3
expect(results.hasMore.value).toBe(false)       // only after page 2 resolves
```

Also assert `hasMore === true` while page 2 is pending, and that a page-2 failure retains the first 12 products, exposes retry, and succeeds on retry.

- [ ] **Step 2: Verify the new tests fail against route-page-based `hasMore`**

- [ ] **Step 3: Track the final successful page**

Update the accumulator after each successful mapping:

```ts
let loadedPage = 0
// after a successful page response
loadedPage = pageIndex
```

Return it with the accumulated result and derive:

```ts
const hasMore = computed(() =>
  (activeData.value?.loadedPage ?? 0)
    < Math.min(pageCount.value, MAX_ACCUMULATED_PAGES),
)
```

This retains the previous page's visible Load more control while the next request is pending and hides it only after the final response succeeds.

- [ ] **Step 4: Re-run composable and component tests**

### Task 3: Stabilize search error messages and validate discovery retry

**Files:**
- Modify: `composables/useSearchDiscovery.ts`
- Modify: `composables/useSearchResults.ts`
- Modify: `test/unit/composables/useSearchDiscovery.test.ts`
- Modify: `test/unit/composables/useSearchResults.test.ts`
- Verify: `components/search/SearchDiscovery.vue`
- Verify: `app/pages/search/index.vue`
- Verify: `app/pages/search/[keyword].vue`

**Interfaces:**
- Discovery UI message: `Unable to load recommendations.`
- Initial result UI message: `Unable to load search results.`
- Later-page UI message: `Unable to load more results.`

- [ ] **Step 1: Add failing tests with framework-like technical errors**

Reject requests with messages such as `Nuxt instance is unavailable` and assert those strings never enter `error`, `initialError`, or `appendError`. Assert `console.error` receives the underlying cause and retry restores content.

- [ ] **Step 2: Verify current `readableError()` leaks the technical strings**

- [ ] **Step 3: Replace readable-error extraction with stable copy and contextual logging**

```ts
console.error('[search discovery] request failed', cause)
errors.value = { ...errors.value, [key]: 'Unable to load recommendations.' }
```

Use corresponding labels/copy for first-page and later-page search failures. Keep the existing local retry UI and cached/accumulated data paths.

- [ ] **Step 4: Re-run discovery, result, page, and component tests**

### Task 4: Document and verify the complete behavior

**Files:**
- Modify: `docs/search.md`
- Modify: `README.md`

- [ ] **Step 1: Document synchronous API setup, loaded-page pagination, stable errors, and retry behavior**

- [ ] **Step 2: Run focused search coverage**

```bash
pnpm test -- test/unit/api/search.test.ts test/unit/composables/useSearchResults.test.ts test/unit/composables/useSearchDiscovery.test.ts test/unit/components/search/SearchResults.test.ts test/unit/components/search/SearchDiscovery.test.ts test/unit/pages/search-landing.test.ts test/unit/pages/search-keyword.test.ts
```

- [ ] **Step 3: Run full verification**

```bash
pnpm test
pnpm typecheck
pnpm build:dev
```

- [ ] **Step 4: Review `git diff` and confirm all four requested outcomes are represented by behavior tests**
