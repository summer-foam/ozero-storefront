# AppHeader Navigation Centering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the desktop main navigation geometrically centered in the header container without changing mobile layout or any navigation content and behavior.

**Architecture:** Preserve the existing mobile flex layout, then switch the header's three direct children to a `1fr auto 1fr` CSS Grid at the existing `md` breakpoint. Keep the navigation in the middle track and align the existing right action wrapper to the end of the third track.

**Tech Stack:** Nuxt 4, Vue 3 `<script setup>`, TypeScript, Tailwind CSS 4 utility classes, Vitest.

## Global Constraints

- Keep the current `md` breakpoint, navigation links, `gap-8`, typography, colors, and header height unchanged.
- Preserve Logo, search input, account, cart, cart count, transparent Hero styling, and all existing events.
- Preserve the mobile `flex` and `justify-between` layout.
- Build on the current uncommitted desktop search-button change without overwriting or reverting it.
- Do not create a git commit unless the user explicitly requests one.

---

### Task 1: Enforce and implement geometric desktop navigation centering

**Files:**
- Modify: `test/unit/components/layout/AppHeader.test.ts`
- Modify: `components/layout/AppHeader.vue:11`
- Modify: `components/layout/AppHeader.vue:40`

**Interfaces:**
- Consumes: the current three direct header children in order: Logo link, `nav[aria-label="Main navigation"]`, and the right action wrapper.
- Produces: a responsive container that is flex-based below `md` and `1fr auto 1fr` Grid-based from `md` upward; the right action wrapper exposes `md:justify-self-end`.

- [ ] **Step 1: Add a failing desktop centering contract test**

Add this test inside the existing `describe('AppHeader responsive search actions', ...)` block in `test/unit/components/layout/AppHeader.test.ts`:

```ts
it('centers the desktop navigation with equal outer grid tracks', () => {
  expect(source).toContain(
    'class="container flex h-14 items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr]"',
  )
  expect(source).toContain(
    'class="flex items-center gap-1 md:justify-self-end"',
  )
})
```

- [ ] **Step 2: Run the focused test and verify that it fails**

Run:

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
```

Expected: FAIL only in `centers the desktop navigation with equal outer grid tracks`, because the responsive Grid classes do not exist yet.

- [ ] **Step 3: Implement the minimal responsive Grid classes**

Change the header container in `components/layout/AppHeader.vue` to:

```vue
<div class="container flex h-14 items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr]">
```

Change the right action wrapper to:

```vue
<div class="flex items-center gap-1 md:justify-self-end">
```

Do not modify the middle navigation's existing class list or any child contents.

- [ ] **Step 4: Run the focused test and verify that it passes**

Run:

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
```

Expected: PASS with 3 tests passing.

### Task 2: Document and verify the navigation layout contract

**Files:**
- Create: `docs/app-header-navigation.md`
- Modify: `.gitignore` in the `# Docs` exception list.
- Modify: `README.md` in the `组件层` → `layout` entry.

**Interfaces:**
- Consumes: the implemented `md:grid-cols-[1fr_auto_1fr]` contract.
- Produces: a tracked maintenance note and README link explaining why the desktop header uses equal outer tracks.

- [ ] **Step 1: Add the feature documentation**

Create `docs/app-header-navigation.md`:

```markdown
# 顶栏主导航布局

`components/layout/AppHeader.vue` 使用响应式布局保证主导航相对顶栏容器居中：

- 小于 `md` 时继续使用 `flex` 与 `justify-between`，保持移动端 Logo 和操作按钮布局。
- `md` 及以上切换为 `1fr auto 1fr` 三栏 Grid：Logo、主导航和右侧操作区依次占据三栏。
- 两侧 `1fr` 轨道始终等宽，因此中间 `auto` 轨道中的主导航与容器几何中心重合，不受两侧内容宽度差异影响。
- 右侧操作区使用 `md:justify-self-end` 贴齐第三栏右侧。

维护顶栏时应保留三个直属子元素的顺序；增减右侧按钮不会改变主导航中心，但需要确认 `md` 宽度下三栏仍有足够空间。

## 验证

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
pnpm test
pnpm build:dev
```
```

- [ ] **Step 2: Allow the new documentation file to be tracked**

Add the following exception beside the existing `docs/app-header-search.md` exception in `.gitignore`:

```gitignore
!docs/app-header-navigation.md
```

- [ ] **Step 3: Link the layout note from README**

Append the following wording to the existing `layout` component entry without removing the current account-system or search documentation links:

```markdown
；桌面端主导航使用等宽外轨三栏布局保持绝对居中，见 [`docs/app-header-navigation.md`](docs/app-header-navigation.md)
```

- [ ] **Step 4: Run the full unit test suite**

Run:

```bash
pnpm test
```

Expected: PASS with no failed test files.

- [ ] **Step 5: Run the development build quality gate**

Run:

```bash
pnpm build:dev
```

Expected: exit code 0 and a completed Nuxt build. Existing external Google Fonts metadata warnings may appear but must not fail the build.

- [ ] **Step 6: Review the final diff**

Run:

```bash
git diff --check
git status --short --untracked-files=all
git diff -- .gitignore README.md components/layout/AppHeader.vue test/unit/components/layout/AppHeader.test.ts
```

Expected: no whitespace errors; the new tracked file list includes `docs/app-header-navigation.md`; existing desktop search changes remain intact.
