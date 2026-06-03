# Scroll-Aware Transparent Header Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the AppHeader transparent with white text when at the top of a hero page, switching smoothly to a white background with dark text on scroll.

**Architecture:** A module-level composable (`useHeroHeader`) lets pages opt in to hero mode. AppHeader reads that flag plus VueUse's `useWindowScroll().y` to derive a reactive `isTransparent` computed. All class bindings on the header switch based on that computed.

**Tech Stack:** Nuxt 4, Vue 3 `<script setup>`, VueUse `useWindowScroll` (auto-imported via `@vueuse/nuxt`), Tailwind CSS (Nuxt UI).

**Quality gate:** No test framework exists — use `pnpm build:dev` to verify TypeScript and `pnpm dev` + browser for visual verification.

---

## File Map

| Action | Path | Responsibility |
|---|---|---|
| Create | `composables/useHeroHeader.ts` | Hero-mode flag; pages opt in by calling this composable |
| Modify | `components/layout/AppHeader.vue` | Scroll-aware class bindings, dynamic logo src |
| Modify | `app/pages/index.vue` | Opt in to hero mode |

---

### Task 1: Create `useHeroHeader` composable

**Files:**
- Create: `composables/useHeroHeader.ts`

- [ ] **Step 1: Create the composable file**

Create `composables/useHeroHeader.ts` with the following content:

```ts
const isHeroPage = ref(false)

export function useHeroHeader() {
  onMounted(() => { isHeroPage.value = true })
  onUnmounted(() => { isHeroPage.value = false })
  return { isHeroPage }
}
```

The module-level `isHeroPage` ref is a singleton across the app. Pages set it `true` on mount and reset it `false` on unmount. Nuxt auto-imports this composable — no explicit import needed anywhere.

- [ ] **Step 2: Verify build passes**

Run:
```bash
pnpm build:dev
```

Expected: exits 0 with no TypeScript errors.

- [ ] **Step 3: Commit**

```bash
git add composables/useHeroHeader.ts
git commit -m "feat: add useHeroHeader composable for hero-mode flag"
```

---

### Task 2: Update `AppHeader.vue` with scroll-aware styling

**Files:**
- Modify: `components/layout/AppHeader.vue`

The current file has no `<script setup>` block. We need to add one and update every element whose color or background changes between transparent and default states.

**Derived computed logic:**
- `isTransparent = isHeroPage && scrollY < 56` (56px = `h-14`, the header's own height)
- When `true`: transparent bg, white text, white logo
- When `false`: white bg, neutral text, dark logo
- Transition: `transition-colors duration-300` on header and nav

- [ ] **Step 1: Replace `AppHeader.vue` with the updated version**

Write the entire file:

```vue
<template>
  <header
    class="sticky top-0 z-50 border-b transition-colors duration-300"
    :class="isTransparent ? 'bg-transparent border-transparent' : 'bg-white border-neutral-200'"
  >
    <div class="container flex h-14 items-center justify-between">
      <NuxtLink to="/">
        <NuxtImg
          :src="isTransparent ? '/logo/logo-w.svg' : '/logo/logo.svg'"
          alt="OZERO"
          height="32"
          class="h-8 w-auto"
        />
      </NuxtLink>

      <nav
        class="hidden items-center gap-8 text-xs uppercase tracking-[0.06em] transition-colors duration-300 md:flex [&_a]:transition-colors"
        :class="isTransparent
          ? 'text-white/70 [&_a:hover]:text-white'
          : 'text-neutral-500 [&_a:hover]:text-neutral-900'"
      >
        <NuxtLink to="/collections/women">Women</NuxtLink>
        <NuxtLink to="/collections/men">Men</NuxtLink>
        <NuxtLink to="/collections/beanie-scarf">Beanie &amp; Scarf</NuxtLink>
        <NuxtLink to="/collections/sport">Sport</NuxtLink>
        <NuxtLink to="/collections/work">Work</NuxtLink>
        <NuxtLink to="/collections/sale">Sale</NuxtLink>
        <NuxtLink to="/blog">Blog</NuxtLink>
      </nav>

      <div class="flex items-center gap-1">
        <div class="hidden gap-1 md:flex">
          <UButton
            icon="i-lucide-search"
            variant="ghost"
            size="sm"
            aria-label="Search"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
          />
          <UButton
            icon="i-lucide-user"
            variant="ghost"
            size="sm"
            aria-label="Account"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
          />
          <UButton
            icon="i-lucide-shopping-bag"
            variant="ghost"
            size="sm"
            aria-label="Cart"
            :class="isTransparent ? '!text-white hover:!bg-white/10' : ''"
          />
        </div>
        <UButton class="md:hidden" icon="i-lucide-menu" variant="ghost" size="sm" aria-label="Open menu" />
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
const { y } = useWindowScroll()
const { isHeroPage } = useHeroHeader()
const isTransparent = computed(() => isHeroPage.value && y.value < 56)
</script>
```

Key decisions:
- Tailwind arbitrary variant `[&_a:hover]:text-white` on the `<nav>` sets hover color for all child links at once — avoids repeating `:class` on every `<NuxtLink>`.
- UButton icons use `!text-white` (Tailwind `!important`) to override Nuxt UI's internal color classes reliably.
- Mobile hamburger (`md:hidden`) is left unstyled — mobile header theming is out of scope.

- [ ] **Step 2: Verify build passes**

```bash
pnpm build:dev
```

Expected: exits 0, no errors.

- [ ] **Step 3: Commit**

```bash
git add components/layout/AppHeader.vue
git commit -m "feat: scroll-aware transparent header with white text and logo"
```

---

### Task 3: Opt in homepage and visual verify

**Files:**
- Modify: `app/pages/index.vue`

- [ ] **Step 1: Add `useHeroHeader()` to the homepage**

Open `app/pages/index.vue`. In `<script setup lang="ts">`, add `useHeroHeader()` as the first line:

```ts
<script setup lang="ts">
useHeroHeader()   // ← add this line

import type { BlogPostSummary } from '~~/types/blog'

useSeoMeta({
  title: 'OZERO — Engineered for Every Element',
  description: 'Premium gloves built for warmth, grip, and everyday comfort.',
})

// ... rest unchanged
</script>
```

- [ ] **Step 2: Start dev server and visually verify**

```bash
pnpm dev
```

Open `http://localhost:3000` in a browser and check:

1. **At the top:** Header is transparent, nav text is white/semi-transparent, logo is white (`logo-w.svg`), icon buttons are white.
2. **Scroll down ~60px:** Header smoothly fades to white background, nav text turns neutral-500, logo switches to dark, icons revert.
3. **Scroll back to top:** Reverses smoothly.
4. **Navigate to another page (e.g. `/blog`):** Header is always white — hero mode is NOT active.

- [ ] **Step 3: Commit**

```bash
git add app/pages/index.vue
git commit -m "feat: opt homepage into hero-mode transparent header"
```
