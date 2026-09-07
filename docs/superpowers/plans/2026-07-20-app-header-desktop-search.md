# AppHeader Desktop Search Simplification Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove the duplicate standalone desktop search icon while preserving the existing desktop search input and the mobile search button.

**Architecture:** Keep the shared `actions` configuration as the source of truth, derive a desktop action list that excludes search, and leave the existing mobile action derivation unchanged. Add a source-contract test because the repository has no existing mounted `AppHeader` test and this change is specifically about responsive template wiring.

**Tech Stack:** Nuxt 4, Vue 3 `<script setup>`, TypeScript, Nuxt UI, Vitest.

## Global Constraints

- Modify only the responsive action selection in `AppHeader`; do not change the desktop search input's style or behavior.
- Preserve the mobile search button and its existing `ui.openSearch()` behavior.
- Preserve account, cart, cart count, transparent Hero styling, and responsive breakpoints.
- Use Nuxt/Vue conventions already present in the component.
- Do not create a git commit unless the user explicitly requests one.

---

### Task 1: Enforce and implement responsive search action selection

**Files:**
- Create: `test/unit/components/layout/AppHeader.test.ts`
- Modify: `components/layout/AppHeader.vue:54`
- Modify: `components/layout/AppHeader.vue:252-254`

**Interfaces:**
- Consumes: the existing `actions: HeaderAction[]`, `mobileActions`, and `ui.openSearch()` action callback.
- Produces: `desktopActions`, a computed action list excluding `key === 'search'`; the desktop template consumes it while the mobile template continues to consume `mobileActions`.

- [ ] **Step 1: Add a failing responsive action contract test**

Create `test/unit/components/layout/AppHeader.test.ts`:

```ts
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const headerPath = fileURLToPath(
  new URL('../../../../components/layout/AppHeader.vue', import.meta.url),
)

describe('AppHeader responsive search actions', () => {
  const source = readFileSync(headerPath, 'utf8')

  it('excludes the standalone search action from the desktop action list', () => {
    expect(source).toContain(
      "const desktopActions = computed(() => actions.filter((action) => action.key !== 'search'))",
    )
    expect(source).toContain(
      '<template v-for="action in desktopActions" :key="action.key">',
    )
  })

  it('keeps the mobile action list wired to the search action', () => {
    expect(source).toContain(
      "const mobileActions = computed(() => actions.filter((action) => action.key !== 'account'))",
    )
    expect(source).toContain(
      '<template v-for="action in mobileActions" :key="action.key">',
    )
    expect(source).toContain(
      "{ key: 'search', icon: 'i-lucide-search', label: 'Search', onSelect: () => ui.openSearch() }",
    )
  })
})
```

- [ ] **Step 2: Run the focused test and verify that it fails**

Run:

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
```

Expected: FAIL because `desktopActions` does not exist and the desktop loop still iterates over `actions`.

- [ ] **Step 3: Implement the minimal desktop action filter**

In `components/layout/AppHeader.vue`, change the desktop loop to:

```vue
<template v-for="action in desktopActions" :key="action.key">
```

Add the derived desktop list immediately before the existing mobile list:

```ts
// Desktop already exposes the search input, so only Account + Cart remain as
// standalone actions. Mobile keeps Search + Cart because it has no input field.
const desktopActions = computed(() => actions.filter((action) => action.key !== 'search'))

const mobileActions = computed(() => actions.filter((action) => action.key !== 'account'))
```

- [ ] **Step 4: Run the focused test and verify that it passes**

Run:

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
```

Expected: PASS with 2 tests passing.

### Task 2: Document and verify the completed header behavior

**Files:**
- Create: `docs/app-header-search.md`
- Modify: `README.md` in the `组件层` → `layout` entry.

**Interfaces:**
- Consumes: the implemented desktop/mobile behavior and its responsive breakpoint.
- Produces: a maintenance note describing the intentional device-specific search entry points and a README link to that note.

- [ ] **Step 1: Add the feature documentation**

Create `docs/app-header-search.md`:

```markdown
# 顶栏搜索入口

`components/layout/AppHeader.vue` 按响应式布局提供不同的搜索入口：

- 桌面端（`md` 及以上）显示搜索输入框，不再重复显示独立的放大镜搜索按钮。
- 移动端（小于 `md`）没有搜索输入框，因此保留放大镜按钮；点击后继续通过 `ui.openSearch()` 打开 `SearchModal`。
- 账户、购物车、购物车数量标记和透明 Hero 顶栏样式不受此差异影响。

维护顶栏动作时，应同步检查 `desktopActions` 与 `mobileActions`，避免重新引入重复入口或移除移动端唯一的搜索入口。

## 验证

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
pnpm test
pnpm build:dev
```
```

- [ ] **Step 2: Link the behavior note from README**

In the `组件层` list, extend the `layout` entry so it mentions the responsive search behavior and links to the new document:

```markdown
- `layout`：Header、Footer、导航、站点框架；桌面端顶栏保留搜索输入框，移动端保留弹窗搜索按钮，见 [`docs/app-header-search.md`](docs/app-header-search.md)
```

Keep the existing account-system wording and link on the same entry; append the new search note without removing existing documentation.

- [ ] **Step 3: Run the full unit test suite**

Run:

```bash
pnpm test
```

Expected: PASS with no failed test files.

- [ ] **Step 4: Run the development build quality gate**

Run:

```bash
pnpm build:dev
```

Expected: exit code 0 and a completed Nuxt build.

- [ ] **Step 5: Review the final diff**

Run:

```bash
git diff --check
git diff -- components/layout/AppHeader.vue test/unit/components/layout/AppHeader.test.ts docs/app-header-search.md README.md
```

Expected: no whitespace errors; the diff contains only the responsive action filter, its contract test, and the required documentation updates.
