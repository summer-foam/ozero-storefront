# Testing Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a lightweight unit-test safety net over the pure adapter/util layer, plus a commit-time hook that auto-runs the suite before any Claude `git commit`.

**Architecture:** Vitest with `@nuxt/test-utils`' `defineVitestConfig`, default `node` environment (pure functions, no DOM). Tests live under `test/unit/` mirroring source paths and use **relative imports** (source files only `import type` from `~~/...`, which esbuild strips at runtime, so no alias resolution is needed). A Claude Code `PreToolUse` hook (node `.mjs` script, matching the existing hook convention in `.claude/`) intercepts `git commit` Bash calls and runs `pnpm test`, blocking the commit on failure.

**Tech Stack:** Vitest, `@nuxt/test-utils`, `@vue/test-utils`, `happy-dom`, Node hook scripts, pnpm.

---

## File Structure

**Created:**
- `vitest.config.ts` — Vitest config via `defineVitestConfig`, node env, `test/**` include
- `test/unit/utils/{price,route,image,guards,schema,seo}.test.ts` — util tests
- `test/unit/adapters/{product,cart,category,checkout,blog,home,search}.adapter.test.ts` — adapter tests
- `.claude/hooks/pre-commit-test.mjs` — PreToolUse hook script
- `docs/testing-roadmap.md` — what's done / how to extend / what's next

**Modified:**
- `package.json` — add `test` + `test:watch` scripts and devDependencies
- `.claude/settings.local.json` — add `PreToolUse` hook entry
- `CLAUDE.md` — document the test commands and commit hook

---

## Task 1: Install test dependencies

**Files:**
- Modify: `package.json` (devDependencies, via pnpm)

- [ ] **Step 1: Install the four dev dependencies**

Run:
```bash
pnpm add -D vitest @nuxt/test-utils @vue/test-utils happy-dom
```
Expected: pnpm adds `vitest`, `@nuxt/test-utils`, `@vue/test-utils`, `happy-dom` to `devDependencies` and updates `pnpm-lock.yaml`. Exit 0.

- [ ] **Step 2: Verify vitest is runnable**

Run:
```bash
pnpm exec vitest --version
```
Expected: prints a version number (e.g. `3.x.x`), exit 0.

- [ ] **Step 3: Commit**

```bash
git add package.json pnpm-lock.yaml
git commit -m "chore: add vitest and test-utils dev dependencies"
```

---

## Task 2: Vitest config, scripts, and first passing test

This task wires up the runner and proves it works with the simplest real test (`price`).

**Files:**
- Create: `vitest.config.ts`
- Modify: `package.json:5-15` (scripts block)
- Create: `test/unit/utils/price.test.ts`
- Test target: `utils/price.ts`

- [ ] **Step 1: Create `vitest.config.ts`**

```ts
import { defineVitestConfig } from '@nuxt/test-utils/config'

export default defineVitestConfig({
  test: {
    // Pure functions only for now → node is fastest. Files that later need the
    // Nuxt runtime opt in per-file with a `// @vitest-environment nuxt` docblock.
    environment: 'node',
    include: ['test/**/*.{test,spec}.ts'],
  },
})
```

- [ ] **Step 2: Add test scripts to `package.json`**

In the `"scripts"` block, add these two entries after `"typecheck": "nuxt typecheck",`:

```json
    "test": "vitest run",
    "test:watch": "vitest",
```

- [ ] **Step 3: Write the first test**

Create `test/unit/utils/price.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { formatPrice } from '../../../utils/price'

describe('formatPrice', () => {
  it('formats USD by default', () => {
    expect(formatPrice(1234.5)).toBe('$1,234.50')
  })

  it('respects an explicit currency', () => {
    expect(formatPrice(10, 'EUR')).toBe('€10.00')
  })

  it('formats zero', () => {
    expect(formatPrice(0)).toBe('$0.00')
  })
})
```

- [ ] **Step 4: Run the test — verify the runner works and it passes**

Run:
```bash
pnpm test test/unit/utils/price.test.ts
```
Expected: PASS, 3 tests passing. (If `vitest` reports config errors, the `defineVitestConfig` import path is wrong — it must be `@nuxt/test-utils/config`.)

- [ ] **Step 5: Commit**

```bash
git add vitest.config.ts package.json test/unit/utils/price.test.ts
git commit -m "test: set up vitest with first util test"
```

---

## Task 3: Remaining util tests

**Files:**
- Create: `test/unit/utils/route.test.ts` (tests `utils/route.ts`)
- Create: `test/unit/utils/image.test.ts` (tests `utils/image.ts`)
- Create: `test/unit/utils/guards.test.ts` (tests `utils/guards.ts`)
- Create: `test/unit/utils/schema.test.ts` (tests `utils/schema.ts`)
- Create: `test/unit/utils/seo.test.ts` (tests `utils/seo.ts`)

- [ ] **Step 1: Write `test/unit/utils/route.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { productRoute } from '../../../utils/route'

describe('productRoute', () => {
  it('builds a product path from a slug', () => {
    expect(productRoute('my-shoe')).toBe('/product/my-shoe')
  })
})
```

- [ ] **Step 2: Write `test/unit/utils/image.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { normalizeImageUrl } from '../../../utils/image'

describe('normalizeImageUrl', () => {
  it('returns the url when provided', () => {
    expect(normalizeImageUrl('https://cdn/x.jpg')).toBe('https://cdn/x.jpg')
  })

  it('falls back to placeholder when undefined', () => {
    expect(normalizeImageUrl()).toBe('/image/placeholder.png')
  })

  it('falls back to placeholder for empty string', () => {
    expect(normalizeImageUrl('')).toBe('/image/placeholder.png')
  })
})
```

- [ ] **Step 3: Write `test/unit/utils/guards.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { isRecord } from '../../../utils/guards'

describe('isRecord', () => {
  it('accepts a plain object', () => {
    expect(isRecord({ a: 1 })).toBe(true)
  })

  it('rejects null', () => {
    expect(isRecord(null)).toBe(false)
  })

  it('rejects arrays', () => {
    expect(isRecord([1, 2])).toBe(false)
  })

  it('rejects primitives', () => {
    expect(isRecord('x')).toBe(false)
    expect(isRecord(42)).toBe(false)
  })
})
```

- [ ] **Step 4: Write `test/unit/utils/schema.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { compactObject } from '../../../utils/schema'

describe('compactObject', () => {
  it('drops undefined and null values', () => {
    expect(compactObject({ a: 1, b: undefined, c: null, d: 'x' })).toEqual({ a: 1, d: 'x' })
  })

  it('keeps falsy-but-defined values', () => {
    expect(compactObject({ a: 0, b: '', c: false })).toEqual({ a: 0, b: '', c: false })
  })

  it('returns empty object for all-empty input', () => {
    expect(compactObject({ a: undefined, b: null })).toEqual({})
  })
})
```

- [ ] **Step 5: Write `test/unit/utils/seo.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { buildPageTitle } from '../../../utils/seo'

describe('buildPageTitle', () => {
  it('appends the brand suffix', () => {
    expect(buildPageTitle('Cart')).toBe('Cart | OZERO')
  })
})
```

- [ ] **Step 6: Run all util tests**

Run:
```bash
pnpm test test/unit/utils
```
Expected: PASS, all util test files green.

- [ ] **Step 7: Commit**

```bash
git add test/unit/utils
git commit -m "test: cover route, image, guards, schema, seo utils"
```

---

## Task 4: Adapter tests — product and cart

These two are the richest (multiple functions, fallback chains, array handling).

**Files:**
- Create: `test/unit/adapters/product.adapter.test.ts` (tests `services/adapters/product.adapter.ts`)
- Create: `test/unit/adapters/cart.adapter.test.ts` (tests `services/adapters/cart.adapter.ts`)

- [ ] **Step 1: Write `test/unit/adapters/product.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapProductCard, mapProductDetail } from '../../../services/adapters/product.adapter'

describe('mapProductCard', () => {
  it('maps backend fields to the stable ProductCard shape', () => {
    const raw = {
      id: 7,
      keyName: 'red-shoe',
      productName: 'Red Shoe',
      coverImage: 'https://cdn/red.jpg',
      sellingPrice: 49.9,
      currencyName: 'EUR',
    }
    expect(mapProductCard(raw)).toEqual({
      id: '7',
      slug: 'red-shoe',
      title: 'Red Shoe',
      image: 'https://cdn/red.jpg',
      price: 49.9,
      currency: 'EUR',
    })
  })

  it('falls back through the slug chain to id and applies defaults', () => {
    expect(mapProductCard({ id: 3 })).toEqual({
      id: '3',
      slug: '3',
      title: '',
      image: '',
      price: 0,
      currency: 'USD',
    })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapProductCard(undefined)).toEqual({
      id: '',
      slug: '',
      title: '',
      image: '',
      price: 0,
      currency: 'USD',
    })
  })

  it('accepts alternate field names (slug/title/image/price)', () => {
    const raw = { id: 1, slug: 's', title: 't', image: 'i', price: 5 }
    expect(mapProductCard(raw)).toMatchObject({ slug: 's', title: 't', image: 'i', price: 5 })
  })
})

describe('mapProductDetail', () => {
  it('extends the card with a description', () => {
    const raw = { id: 1, productName: 'X', description: 'desc' }
    expect(mapProductDetail(raw)).toMatchObject({ id: '1', title: 'X', description: 'desc' })
  })

  it('falls back to detailInfo for description', () => {
    expect(mapProductDetail({ id: 1, detailInfo: 'info' }).description).toBe('info')
  })

  it('defaults description to empty string', () => {
    expect(mapProductDetail({ id: 1 }).description).toBe('')
  })
})
```

- [ ] **Step 2: Write `test/unit/adapters/cart.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapCartItem, mapCart } from '../../../services/adapters/cart.adapter'

describe('mapCartItem', () => {
  it('maps backend fields to the stable CartItem shape', () => {
    const raw = { id: 9, productId: 2, skuId: 5, productName: 'Bag', quantity: 3, price: 20 }
    expect(mapCartItem(raw)).toEqual({
      id: '9',
      productId: '2',
      skuId: '5',
      title: 'Bag',
      quantity: 3,
      price: 20,
    })
  })

  it('falls back id to skuId and price to sellingPrice', () => {
    expect(mapCartItem({ skuId: 5, sellingPrice: 12 })).toMatchObject({
      id: '5',
      skuId: '5',
      price: 12,
    })
  })

  it('defaults missing numbers to 0 and strings to empty', () => {
    expect(mapCartItem(undefined)).toEqual({
      id: '',
      productId: '',
      skuId: '',
      title: '',
      quantity: 0,
      price: 0,
    })
  })
})

describe('mapCart', () => {
  it('maps an items array', () => {
    const cart = mapCart({ items: [{ id: 1, quantity: 2, price: 5 }] })
    expect(cart.items).toHaveLength(1)
    expect(cart.items[0]).toMatchObject({ id: '1', quantity: 2, price: 5 })
  })

  it('returns empty items when items is not an array', () => {
    expect(mapCart({ items: 'nope' })).toEqual({ items: [] })
    expect(mapCart(undefined)).toEqual({ items: [] })
  })
})
```

- [ ] **Step 3: Run these adapter tests**

Run:
```bash
pnpm test test/unit/adapters/product.adapter.test.ts test/unit/adapters/cart.adapter.test.ts
```
Expected: PASS, all green.

- [ ] **Step 4: Commit**

```bash
git add test/unit/adapters/product.adapter.test.ts test/unit/adapters/cart.adapter.test.ts
git commit -m "test: cover product and cart adapters"
```

---

## Task 5: Adapter tests — category, checkout, blog, home, search

**Files:**
- Create: `test/unit/adapters/category.adapter.test.ts`
- Create: `test/unit/adapters/checkout.adapter.test.ts`
- Create: `test/unit/adapters/blog.adapter.test.ts`
- Create: `test/unit/adapters/home.adapter.test.ts`
- Create: `test/unit/adapters/search.adapter.test.ts`

- [ ] **Step 1: Write `test/unit/adapters/category.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapCategory } from '../../../services/adapters/category.adapter'

describe('mapCategory', () => {
  it('maps backend fields to the stable Category shape', () => {
    expect(mapCategory({ id: 4, keyName: 'shoes', name: 'Shoes' })).toEqual({
      id: '4',
      slug: 'shoes',
      title: 'Shoes',
    })
  })

  it('falls back through the slug and title chains', () => {
    expect(mapCategory({ id: 4, title: 'T' })).toEqual({ id: '4', slug: '4', title: 'T' })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapCategory(undefined)).toEqual({ id: '', slug: '', title: '' })
  })
})
```

- [ ] **Step 2: Write `test/unit/adapters/checkout.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapCheckoutSummary } from '../../../services/adapters/checkout.adapter'

describe('mapCheckoutSummary', () => {
  it('maps the summary numbers', () => {
    expect(mapCheckoutSummary({ subtotal: 100, shipping: 8, total: 108 })).toEqual({
      subtotal: 100,
      shipping: 8,
      total: 108,
    })
  })

  it('defaults missing numbers to 0', () => {
    expect(mapCheckoutSummary(undefined)).toEqual({ subtotal: 0, shipping: 0, total: 0 })
  })
})
```

- [ ] **Step 3: Write `test/unit/adapters/blog.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapBlogPostSummary, mapBlogPost } from '../../../services/adapters/blog.adapter'

describe('mapBlogPostSummary', () => {
  it('maps backend fields to the stable summary shape', () => {
    expect(mapBlogPostSummary({ id: 2, keyName: 'hello', title: 'Hello' })).toEqual({
      id: '2',
      slug: 'hello',
      title: 'Hello',
    })
  })

  it('falls back through the slug and title chains', () => {
    expect(mapBlogPostSummary({ id: 2, name: 'N' })).toEqual({ id: '2', slug: '2', title: 'N' })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapBlogPostSummary(undefined)).toEqual({ id: '', slug: '', title: '' })
  })
})

describe('mapBlogPost', () => {
  it('extends the summary with content', () => {
    expect(mapBlogPost({ id: 2, title: 'T', content: 'body' })).toMatchObject({
      id: '2',
      title: 'T',
      content: 'body',
    })
  })

  it('falls back to details for content', () => {
    expect(mapBlogPost({ id: 2, details: 'd' }).content).toBe('d')
  })

  it('defaults content to empty string', () => {
    expect(mapBlogPost({ id: 2 }).content).toBe('')
  })
})
```

- [ ] **Step 4: Write `test/unit/adapters/home.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapHomeData } from '../../../services/adapters/home.adapter'

describe('mapHomeData', () => {
  it('wraps the raw payload untouched', () => {
    const raw = { sections: [1, 2] }
    expect(mapHomeData(raw)).toEqual({ raw })
  })

  it('preserves null/undefined raw', () => {
    expect(mapHomeData(undefined)).toEqual({ raw: undefined })
    expect(mapHomeData(null)).toEqual({ raw: null })
  })
})
```

- [ ] **Step 5: Write `test/unit/adapters/search.adapter.test.ts`**

```ts
import { describe, it, expect } from 'vitest'
import { mapSearchResult } from '../../../services/adapters/search.adapter'

describe('mapSearchResult', () => {
  it('passes through products and posts arrays', () => {
    const raw = { products: [{ id: 1 }], posts: [{ id: 2 }] }
    expect(mapSearchResult(raw)).toEqual({ products: [{ id: 1 }], posts: [{ id: 2 }] })
  })

  it('defaults non-array fields to empty arrays', () => {
    expect(mapSearchResult({ products: 'x' })).toEqual({ products: [], posts: [] })
    expect(mapSearchResult(undefined)).toEqual({ products: [], posts: [] })
  })
})
```

- [ ] **Step 6: Run the full suite**

Run:
```bash
pnpm test
```
Expected: PASS — all 13 test files (6 utils + 7 adapters) green.

- [ ] **Step 7: Commit**

```bash
git add test/unit/adapters
git commit -m "test: cover category, checkout, blog, home, search adapters"
```

---

## Task 6: PreToolUse hook script

**Files:**
- Create: `.claude/hooks/pre-commit-test.mjs`

- [ ] **Step 1: Write the hook script**

Create `.claude/hooks/pre-commit-test.mjs` (mirrors the existing `eslint-on-edit.mjs` conventions: read JSON from stdin, `spawnSync` with `shell: true`, exit 2 to surface output back to Claude):

```js
#!/usr/bin/env node
// PreToolUse hook (matcher: Bash): before Claude runs a `git commit`, run the
// test suite. Reads the hook payload as JSON on stdin. If the command is a git
// commit and `pnpm test` fails, exit 2 to BLOCK the commit and feed the failure
// output back to Claude. Any non-commit command passes straight through (exit 0)
// so this never slows down ordinary Bash calls.
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

let raw = ''
try {
  raw = readFileSync(0, 'utf8')
} catch {
  // no stdin payload — nothing to gate
}

let command = ''
try {
  const data = JSON.parse(raw)
  command = data?.tool_input?.command || ''
} catch {
  // malformed payload — leave command empty so we skip below
}

// Only gate real git commits; everything else is none of our business.
if (!/\bgit\s+commit\b/.test(command)) process.exit(0)

const res = spawnSync('pnpm', ['test'], { encoding: 'utf8', shell: true })
const output = `${res.stdout || ''}${res.stderr || ''}`.trim()

if (res.status && res.status !== 0) {
  process.stderr.write(`Tests failed — commit blocked. Fix the failures before committing.\n\n${output}`)
  process.exit(2) // PreToolUse: exit 2 blocks the tool call; stderr is shown to Claude
}

process.exit(0)
```

- [ ] **Step 2: Verify the script passes through non-commit commands**

Run:
```bash
echo '{"tool_input":{"command":"ls -la"}}' | node .claude/hooks/pre-commit-test.mjs; echo "exit: $?"
```
Expected: no test run, prints `exit: 0`.

- [ ] **Step 3: Verify the script runs tests on a commit command (suite currently green → passes)**

Run:
```bash
echo '{"tool_input":{"command":"git commit -m test"}}' | node .claude/hooks/pre-commit-test.mjs; echo "exit: $?"
```
Expected: runs `pnpm test`, all green, prints `exit: 0`.

- [ ] **Step 4: Commit**

```bash
git add .claude/hooks/pre-commit-test.mjs
git commit -m "chore: add pre-commit test hook script"
```

---

## Task 7: Wire the hook into settings and verify it blocks on failure

**Files:**
- Modify: `.claude/settings.local.json` (add `PreToolUse` to the `hooks` object)

- [ ] **Step 1: Add the `PreToolUse` hook entry**

In `.claude/settings.local.json`, the `"hooks"` object currently contains only `"PostToolUse"`. Add a `"PreToolUse"` sibling key so the `"hooks"` object reads:

```json
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/pre-commit-test.mjs\"",
            "statusMessage": "Running tests before commit"
          }
        ]
      }
    ],
    "PostToolUse": [
      {
        "matcher": "Write|Edit",
        "hooks": [
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/eslint-on-edit.mjs\"",
            "statusMessage": "Running eslint --fix"
          },
          {
            "type": "command",
            "command": "node \"$CLAUDE_PROJECT_DIR/.claude/hooks/typecheck-on-edit.mjs\"",
            "asyncRewake": true,
            "statusMessage": "Type-checking project (background)"
          }
        ]
      }
    ]
  }
```

- [ ] **Step 2: Validate the JSON is well-formed**

Run:
```bash
node -e "JSON.parse(require('fs').readFileSync('.claude/settings.local.json','utf8')); console.log('valid json')"
```
Expected: prints `valid json`.

- [ ] **Step 3: Prove the hook blocks a commit when a test fails**

Temporarily break an adapter, confirm the hook script exits 2, then revert:

```bash
# break the mapping
node -e "const f='services/adapters/product.adapter.ts';const fs=require('fs');let s=fs.readFileSync(f,'utf8');fs.writeFileSync(f,s.replace('raw?.productName ?? raw?.title','raw?.WRONG_FIELD ?? raw?.WRONG2'))"
echo '{"tool_input":{"command":"git commit -m test"}}' | node .claude/hooks/pre-commit-test.mjs; echo "exit: $?"
# revert the break
git checkout services/adapters/product.adapter.ts
```
Expected: the hook runs `pnpm test`, the product adapter test FAILS, the script prints `Tests failed — commit blocked.` and `exit: 2`. After `git checkout`, the file is restored.

- [ ] **Step 4: Confirm the suite is green again after revert**

Run:
```bash
pnpm test
```
Expected: PASS, all green.

- [ ] **Step 5: Commit**

```bash
git add .claude/settings.local.json
git commit -m "chore: run test suite before commit via PreToolUse hook"
```

---

## Task 8: Documentation

**Files:**
- Create: `docs/testing-roadmap.md`
- Modify: `CLAUDE.md` (Commands section)

- [ ] **Step 1: Create `docs/testing-roadmap.md`**

```markdown
# Testing Roadmap

Tracks what testing exists today, how to extend it, and what's next — so future
work (especially component tests) doesn't have to rediscover the setup.

## Tooling

- **Runner:** Vitest, configured in `vitest.config.ts` via `@nuxt/test-utils`'
  `defineVitestConfig`.
- **Default environment:** `node` (pure functions, no DOM — fastest).
- **Tests live in:** `test/unit/`, mirroring source paths. Use **relative imports**
  (source files only `import type` from `~~/...`, which esbuild strips, so no
  alias resolution is required at runtime).
- **Commands:** `pnpm test` (single run), `pnpm test:watch` (dev watch).
- **Commit gate:** `.claude/hooks/pre-commit-test.mjs` (a Claude Code `PreToolUse`
  hook wired in `.claude/settings.local.json`) runs `pnpm test` before any
  Claude `git commit` and blocks the commit on failure.

## Done

Lightweight safety net over the pure transformation layer:

- **Adapters (7):** product, cart, category, checkout, blog, home, search —
  field mapping, fallback chains, defaults, type coercion, array degradation.
- **Utils (6):** price, route, image, guards, schema, seo.

## How to add component / composable tests (the mechanism is already wired)

`@vue/test-utils` and `happy-dom` are already installed. To test a component or
anything needing the Nuxt runtime:

1. Put the test under `test/unit/components/` (or `test/unit/composables/`).
2. Add a docblock at the top of the file to switch that file to the Nuxt env:
   ```ts
   // @vitest-environment nuxt
   ```
3. Use `mountSuspended` / `renderSuspended` from `@nuxt/test-utils/runtime`, or
   `mount` from `@vue/test-utils` for pure components.

No global config change is needed — the environment is opt-in per file.

## Next (by priority)

1. Component tests for high-value UI (ProductCard, CartDrawer, SearchModal).
2. Composable tests (useCart, useSearch, useCurrency).
3. Pinia store tests (cart, ui, visitor).
4. server/api route tests (checkout create, payment status).
5. End-to-end happy path (Home → PLP → PDP → Cart → Checkout) with Playwright.
6. CI integration (run `pnpm test` + `pnpm build:dev` on push).
```

- [ ] **Step 2: Update the Commands section in `CLAUDE.md`**

Replace this block:

```
pnpm build            # production build with .env.production
pnpm preview          # preview production build locally
```

```

No lint, typecheck, or test scripts exist yet. Build (`pnpm build:dev`) is the current quality gate.
```

with:

```
pnpm build            # production build with .env.production
pnpm preview          # preview production build locally
pnpm test             # run unit tests once (vitest)
pnpm test:watch       # run unit tests in watch mode
```

Unit tests (`pnpm test`) cover the pure adapter/util layer; see `docs/testing-roadmap.md`. A `PreToolUse` hook (`.claude/hooks/pre-commit-test.mjs`) runs `pnpm test` before any Claude `git commit` and blocks the commit on failure. Build (`pnpm build:dev`) remains the build-level quality gate.
```

(Note: the original line claiming "No lint, typecheck, or test scripts exist yet" is removed — `lint` and `typecheck` already exist in `package.json`, and `test` now exists too.)

- [ ] **Step 3: Commit**

```bash
git add docs/testing-roadmap.md CLAUDE.md
git commit -m "docs: document test commands, hook, and testing roadmap"
```

---

## Task 9: Final verification

**Files:** none (verification only)

- [ ] **Step 1: Full suite is green**

Run:
```bash
pnpm test
```
Expected: PASS — 13 test files, all green.

- [ ] **Step 2: Build still passes (test deps didn't break the build)**

Run:
```bash
pnpm build:dev
```
Expected: build completes successfully, exit 0.

- [ ] **Step 3: Confirm the safety net actually catches regressions (mutation check)**

```bash
# break a util
node -e "const f='utils/price.ts';const fs=require('fs');let s=fs.readFileSync(f,'utf8');fs.writeFileSync(f,s.replace(\"'en-US'\",\"'de-DE'\"))"
pnpm test test/unit/utils/price.test.ts; echo "exit: $?"
git checkout utils/price.ts
pnpm test test/unit/utils/price.test.ts
```
Expected: with the break, the price test FAILS (non-zero exit); after `git checkout`, it PASSES again.

- [ ] **Step 4: Confirm working tree is clean**

Run:
```bash
git status
```
Expected: no uncommitted changes from the mutation checks (everything reverted).
```
