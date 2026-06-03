# Scroll-Aware Transparent Header — Design Spec

**Date:** 2026-06-03  
**Status:** Approved

## Problem

The homepage hero uses a full-screen dark background image (snow mountain). The current `AppHeader` has a white background and dark text, making nav items hard to read when overlaid on the hero. After scrolling, the white-background header is correct.

## Goal

- At the top of a hero page: transparent header + white text + white logo
- After scrolling past the header height: white background + dark text + dark logo
- Smooth 300ms color transition between states
- Other pages (non-hero) are unaffected and keep the default white header

## Architecture

### New file: `composables/useHeroHeader.ts`

A module-level (singleton) `isHeroPage` ref. Pages that have a hero section call `useHeroHeader()` in `<script setup>`. The composable sets the flag `true` on mount and resets it `false` on unmount.

```ts
const isHeroPage = ref(false)

export function useHeroHeader() {
  onMounted(() => { isHeroPage.value = true })
  onUnmounted(() => { isHeroPage.value = false })
  return { isHeroPage }
}
```

Auto-imported by Nuxt — no explicit import needed in pages.

### Modified file: `components/layout/AppHeader.vue`

Reads `isHeroPage` from `useHeroHeader()` and `y` from `useWindowScroll()` (VueUse, auto-imported via `@vueuse/nuxt`).

Derived computed:

```ts
const { y } = useWindowScroll()
const { isHeroPage } = useHeroHeader()
const isTransparent = computed(() => isHeroPage.value && y.value < 56)
```

**Style switching table:**

| Element | Transparent (hero top) | Default (scrolled) |
|---|---|---|
| `<header>` bg | `bg-transparent` | `bg-white` |
| `<header>` border | `border-transparent` | `border-neutral-200` |
| Logo `src` | `/logo/logo-w.svg` | `/logo/logo.svg` |
| Nav link color | `text-white/70` hover `text-white` | `text-neutral-500` hover `text-neutral-900` |
| Icon buttons | `text-white` | inherited (default) |

All transitions use `transition-colors duration-300` on the `<header>` element and relevant children.

### Page usage

Any page with a hero section adds one line to `<script setup>`:

```ts
useHeroHeader()
```

First page to use: `app/pages/index.vue`.

## Scroll Threshold

`56px` = `h-14` (the current header height). Once the user scrolls 56px, the hero image is behind the header and the opaque white background takes over.

## Files Changed

1. `composables/useHeroHeader.ts` — new file
2. `components/layout/AppHeader.vue` — add scroll-aware class bindings
3. `app/pages/index.vue` — add `useHeroHeader()` call

## Out of Scope

- Mobile drawer / hamburger menu theming (keep as-is for now)
- Any page other than `index.vue` in this phase (pattern is established for future use)
