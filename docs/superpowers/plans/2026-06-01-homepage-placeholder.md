# Homepage Placeholder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a lululemon-style placeholder homepage with 5 sections (Hero, Category Tiles, Best Sellers, Editorial Banner, Blog Preview) using static data and grey-box image placeholders.

**Architecture:** Overwrite existing section/layout components and create 4 new ones under `components/sections/`. All placeholder data lives in `app/pages/index.vue` — no API calls. Quality gate is `pnpm build:dev` (no test framework exists yet).

**Tech Stack:** Nuxt 4, Vue 3 Composition API, @nuxt/ui, Tailwind CSS, `<NuxtLink>`, `<NuxtImg>`

---

## File Map

| File | Action |
|---|---|
| `types/blog.ts` | Modify — add `tag?` and `publishedAt?` to `BlogPostSummary` |
| `components/blog/BlogCard.vue` | Overwrite — display tag + date |
| `components/layout/AppHeader.vue` | Overwrite — sticky nav, mobile hamburger |
| `components/layout/AppFooter.vue` | Overwrite — 4-column layout |
| `components/sections/HeroSection.vue` | Overwrite — full-viewport dark hero |
| `components/sections/TrustBar.vue` | New — 3-item static trust strip |
| `components/sections/CategoryTiles.vue` | New — 3-column category grid |
| `components/sections/ProductGridSection.vue` | Overwrite — 4-col grid with price |
| `components/product/ProductCard.vue` | Overwrite — add price display |
| `components/sections/EditorialBanner.vue` | New — 50/50 split panel |
| `components/sections/BlogPreview.vue` | New — 3-column blog grid |
| `app/pages/index.vue` | Overwrite — assemble all sections |
| `docs/ozero-homepage-visual-prompt.md` | New — visual design prompt summary |

---

## Task 1: Extend Blog Types and Update BlogCard

**Files:**
- Modify: `types/blog.ts`
- Overwrite: `components/blog/BlogCard.vue`

- [ ] **Step 1: Update `types/blog.ts`** to add optional display fields

```ts
export interface BlogPostSummary {
  id: string
  slug: string
  title: string
  tag?: string
  publishedAt?: string
}

export interface BlogPost extends BlogPostSummary {
  content: string
}
```

- [ ] **Step 2: Overwrite `components/blog/BlogCard.vue`**

```vue
<template>
  <NuxtLink class="group block" :to="`/blog/${post.slug}`">
    <div class="mb-4 aspect-video overflow-hidden bg-neutral-100" />
    <p v-if="post.tag" class="mb-1 text-xs uppercase tracking-[0.12em] text-neutral-400">{{ post.tag }}</p>
    <h3 class="mb-1 text-sm font-bold leading-snug group-hover:underline">{{ post.title }}</h3>
    <p v-if="post.publishedAt" class="text-xs text-neutral-400">{{ post.publishedAt }}</p>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

defineProps<{
  post: BlogPostSummary
}>()
</script>
```

- [ ] **Step 3: Run build to verify**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 4: Commit**

```bash
git add types/blog.ts components/blog/BlogCard.vue
git commit -m "feat: extend BlogPostSummary with tag and publishedAt display fields"
```

---

## Task 2: AppHeader — Sticky Nav with Mobile Hamburger

**Files:**
- Overwrite: `components/layout/AppHeader.vue`

- [ ] **Step 1: Overwrite `components/layout/AppHeader.vue`**

```vue
<template>
  <header class="sticky top-0 z-50 border-b border-neutral-200 bg-white">
    <div class="container flex h-14 items-center justify-between">
      <NuxtLink class="text-sm font-bold uppercase tracking-[0.18em]" to="/">OZERO</NuxtLink>

      <nav class="hidden items-center gap-8 text-xs uppercase tracking-[0.06em] text-neutral-500 md:flex">
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/women">Women</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/men">Men</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/sport">Sport</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/collections/sale">Sale</NuxtLink>
        <NuxtLink class="transition-colors hover:text-neutral-900" to="/blog">Blog</NuxtLink>
      </nav>

      <div class="flex items-center gap-1">
        <div class="hidden gap-1 md:flex">
          <UButton icon="i-lucide-search" variant="ghost" size="sm" aria-label="Search" />
          <UButton icon="i-lucide-user" variant="ghost" size="sm" aria-label="Account" />
          <UButton icon="i-lucide-shopping-bag" variant="ghost" size="sm" aria-label="Cart" />
        </div>
        <UButton class="md:hidden" icon="i-lucide-menu" variant="ghost" size="sm" aria-label="Open menu" />
      </div>
    </div>
  </header>
</template>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/layout/AppHeader.vue
git commit -m "feat: redesign AppHeader with full nav links and mobile hamburger"
```

---

## Task 3: HeroSection — Full-Viewport Dark Hero

**Files:**
- Overwrite: `components/sections/HeroSection.vue`

- [ ] **Step 1: Overwrite `components/sections/HeroSection.vue`**

```vue
<template>
  <section class="relative flex min-h-screen items-end bg-[#1a1a1a]">
    <div class="absolute inset-0 bg-gradient-to-br from-neutral-800 to-neutral-950" />
    <div class="container relative z-10 pb-16 pt-8">
      <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-400">{{ eyebrow }}</p>
      <h1 class="mb-5 whitespace-pre-line text-4xl font-bold leading-tight tracking-tight text-white md:text-5xl">{{ title }}</h1>
      <p class="mb-8 max-w-md text-sm leading-relaxed text-neutral-400">{{ subtitle }}</p>
      <div class="flex flex-wrap gap-3">
        <NuxtLink
          :to="primaryCta.to"
          class="inline-block bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-neutral-900 transition-opacity hover:opacity-80"
        >{{ primaryCta.label }}</NuxtLink>
        <NuxtLink
          :to="secondaryCta.to"
          class="inline-block border border-white/50 px-8 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-80"
        >{{ secondaryCta.label }}</NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  subtitle: string
  primaryCta: { label: string; to: string }
  secondaryCta: { label: string; to: string }
}>()
</script>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/sections/HeroSection.vue
git commit -m "feat: redesign HeroSection as full-viewport dark editorial hero"
```

---

## Task 4: TrustBar — Static Trust Strip

**Files:**
- New: `components/sections/TrustBar.vue`

- [ ] **Step 1: Create `components/sections/TrustBar.vue`**

```vue
<template>
  <div class="border-b border-neutral-200">
    <div class="container flex flex-wrap justify-center gap-x-8 gap-y-2 py-3 text-xs uppercase tracking-[0.08em] text-neutral-500">
      <span>✓ Free Shipping on orders HKD 600+</span>
      <span>✓ Free Returns</span>
      <span>✓ 4.8★ from 3,200+ reviews</span>
    </div>
  </div>
</template>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/sections/TrustBar.vue
git commit -m "feat: add TrustBar section with shipping, returns, and rating"
```

---

## Task 5: CategoryTiles — 3-Column Category Grid

**Files:**
- New: `components/sections/CategoryTiles.vue`

- [ ] **Step 1: Create `components/sections/CategoryTiles.vue`**

```vue
<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 class="text-xl font-bold tracking-tight">Shop by Category</h2>
      <NuxtLink class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline" to="/collections">View All</NuxtLink>
    </div>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <NuxtLink
        v-for="item in items"
        :key="item.slug"
        :to="`/collections/${item.slug}`"
        class="group relative block aspect-[3/4] overflow-hidden bg-neutral-100"
      >
        <div :class="item.bgClass" class="absolute inset-0 transition-transform duration-500 group-hover:scale-105" />
        <div class="absolute bottom-0 left-0 p-5">
          <p class="text-sm font-bold uppercase tracking-[0.08em]">{{ item.label }}</p>
          <p class="mt-1 text-xs text-neutral-500">{{ item.sublabel }}</p>
        </div>
      </NuxtLink>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  items: { label: string; sublabel: string; slug: string; bgClass: string }[]
}>()
</script>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/sections/CategoryTiles.vue
git commit -m "feat: add CategoryTiles section with hover zoom effect"
```

---

## Task 6: ProductCard + ProductGridSection — Add Price Display

**Files:**
- Overwrite: `components/product/ProductCard.vue`
- Overwrite: `components/sections/ProductGridSection.vue`

- [ ] **Step 1: Overwrite `components/product/ProductCard.vue`**

```vue
<template>
  <NuxtLink class="group block" :to="`/product/${product.slug}`">
    <div class="aspect-[3/4] overflow-hidden bg-neutral-100">
      <NuxtImg
        v-if="product.image"
        :src="product.image"
        :alt="product.title"
        class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
      />
    </div>
    <div class="mt-3">
      <p class="text-sm font-semibold leading-snug">{{ product.title }}</p>
      <p class="mt-1 text-sm text-neutral-500">{{ product.currency }} {{ product.price }}</p>
    </div>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

defineProps<{
  product: ProductCard
}>()
</script>
```

- [ ] **Step 2: Overwrite `components/sections/ProductGridSection.vue`**

```vue
<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 v-if="title" class="text-xl font-bold tracking-tight">{{ title }}</h2>
      <NuxtLink
        v-if="viewAllTo"
        class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline"
        :to="viewAllTo"
      >Shop All</NuxtLink>
    </div>
    <div class="grid grid-cols-2 gap-4 md:grid-cols-4">
      <ProductCard v-for="item in placeholders" :key="item.id" :product="item" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { ProductCard } from '~~/types/product'

defineProps<{
  title?: string
  viewAllTo?: string
}>()

const placeholders: ProductCard[] = [
  { id: 'p1', slug: 'thermal-gloves', title: 'Thermal Gloves', image: '', price: 380, currency: 'HKD' },
  { id: 'p2', slug: 'touchscreen-gloves', title: 'Touchscreen Running Gloves', image: '', price: 320, currency: 'HKD' },
  { id: 'p3', slug: 'ski-gloves', title: 'Insulated Ski Gloves', image: '', price: 580, currency: 'HKD' },
  { id: 'p4', slug: 'liner-gloves', title: 'Liner Gloves', image: '', price: 220, currency: 'HKD' },
]
</script>
```

- [ ] **Step 3: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 4: Commit**

```bash
git add components/product/ProductCard.vue components/sections/ProductGridSection.vue
git commit -m "feat: add price display to ProductCard and update ProductGridSection placeholder data"
```

---

## Task 7: EditorialBanner — 50/50 Split Panel

**Files:**
- New: `components/sections/EditorialBanner.vue`

- [ ] **Step 1: Create `components/sections/EditorialBanner.vue`**

```vue
<template>
  <section class="bg-neutral-50">
    <div class="grid grid-cols-1 md:grid-cols-2">
      <div
        class="min-h-64 bg-gradient-to-br from-neutral-200 to-neutral-300 md:min-h-[480px]"
        :aria-label="imageAlt"
        role="img"
      />
      <div class="flex flex-col justify-center px-8 py-12 md:px-16">
        <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-400">{{ eyebrow }}</p>
        <h2 class="mb-5 whitespace-pre-line text-3xl font-bold leading-tight tracking-tight">{{ title }}</h2>
        <p class="mb-8 text-sm leading-relaxed text-neutral-500">{{ body }}</p>
        <NuxtLink
          :to="cta.to"
          class="inline-block self-start bg-neutral-900 px-8 py-3 text-xs font-semibold uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-80"
        >{{ cta.label }}</NuxtLink>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  body: string
  cta: { label: string; to: string }
  imageAlt: string
}>()
</script>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/sections/EditorialBanner.vue
git commit -m "feat: add EditorialBanner section with 50/50 split layout"
```

---

## Task 8: BlogPreview — 3-Column Blog Grid

**Files:**
- New: `components/sections/BlogPreview.vue`

- [ ] **Step 1: Create `components/sections/BlogPreview.vue`**

```vue
<template>
  <section class="container py-16">
    <div class="mb-8 flex items-baseline justify-between">
      <h2 class="text-xl font-bold tracking-tight">Stories & Guides</h2>
      <NuxtLink class="text-xs uppercase tracking-[0.1em] text-neutral-500 underline" to="/blog">All Articles</NuxtLink>
    </div>
    <div class="grid grid-cols-1 gap-6 sm:grid-cols-3">
      <BlogCard v-for="post in posts" :key="post.id" :post="post" />
    </div>
  </section>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

defineProps<{
  posts: BlogPostSummary[]
}>()
</script>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/sections/BlogPreview.vue
git commit -m "feat: add BlogPreview section with 3-column grid"
```

---

## Task 9: AppFooter — 4-Column Layout

**Files:**
- Overwrite: `components/layout/AppFooter.vue`

- [ ] **Step 1: Overwrite `components/layout/AppFooter.vue`**

```vue
<template>
  <footer class="border-t border-neutral-200 bg-neutral-50">
    <div class="container grid grid-cols-2 gap-8 py-12 sm:grid-cols-4">
      <div class="col-span-2 sm:col-span-1">
        <p class="mb-3 text-sm font-bold uppercase tracking-[0.18em]">OZERO</p>
        <p class="text-xs leading-relaxed text-neutral-400">Engineered for warmth, grip, and everyday comfort. Overseas DTC store.</p>
      </div>
      <div>
        <h4 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Shop</h4>
        <ul class="flex flex-col gap-2 text-xs text-neutral-500">
          <li><NuxtLink class="hover:text-neutral-900" to="/collections/winter-gloves">Winter Gloves</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/collections/sport">Sport Gloves</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/collections/accessories">Accessories</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/collections/sale">Sale</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h4 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Help</h4>
        <ul class="flex flex-col gap-2 text-xs text-neutral-500">
          <li><NuxtLink class="hover:text-neutral-900" to="/faq">FAQ</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/policies/shipping">Shipping</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/policies/returns">Returns</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/contact">Contact Us</NuxtLink></li>
        </ul>
      </div>
      <div>
        <h4 class="mb-3 text-xs font-bold uppercase tracking-[0.12em]">Company</h4>
        <ul class="flex flex-col gap-2 text-xs text-neutral-500">
          <li><NuxtLink class="hover:text-neutral-900" to="/about">About</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/blog">Blog</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/policies/privacy">Privacy Policy</NuxtLink></li>
          <li><NuxtLink class="hover:text-neutral-900" to="/policies/terms">Terms</NuxtLink></li>
        </ul>
      </div>
    </div>
    <div class="border-t border-neutral-200 py-4 text-center text-xs text-neutral-400">
      © {{ new Date().getFullYear() }} OZERO. All rights reserved.
    </div>
  </footer>
</template>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add components/layout/AppFooter.vue
git commit -m "feat: redesign AppFooter with 4-column layout and full link sets"
```

---

## Task 10: Wire index.vue — Assemble All Sections

**Files:**
- Overwrite: `app/pages/index.vue`

- [ ] **Step 1: Overwrite `app/pages/index.vue`**

```vue
<template>
  <div>
    <HeroSection
      eyebrow="New Season"
      :title="'Engineered for\nEvery Element'"
      subtitle="Gloves built for warmth, grip, and precision — from daily commute to mountain ridge."
      :primary-cta="{ label: 'Shop Now', to: '/collections/winter-gloves' }"
      :secondary-cta="{ label: 'Explore All', to: '/collections' }"
    />
    <TrustBar />
    <CategoryTiles :items="categories" />
    <hr class="border-neutral-200">
    <ProductGridSection title="Best Sellers" view-all-to="/collections" />
    <hr class="border-neutral-200">
    <EditorialBanner
      eyebrow="The OZERO Philosophy"
      :title="'Grip the World.\nFeel Everything.'"
      body="We design every glove from first principles — analysing how heat, moisture, and movement interact, so your hands perform exactly when you need them to."
      :cta="{ label: 'Read More', to: '/about' }"
      image-alt="OZERO editorial lifestyle image"
    />
    <hr class="border-neutral-200">
    <BlogPreview :posts="blogPosts" />
  </div>
</template>

<script setup lang="ts">
import type { BlogPostSummary } from '~~/types/blog'

useSeoMeta({
  title: 'OZERO — Engineered for Every Element',
  description: 'Premium gloves built for warmth, grip, and everyday comfort.',
})

const categories = [
  { label: 'Winter Gloves', sublabel: '12 styles', slug: 'winter-gloves', bgClass: 'bg-gradient-to-br from-neutral-200 to-neutral-300' },
  { label: 'Sport & Training', sublabel: '8 styles', slug: 'sport', bgClass: 'bg-gradient-to-br from-neutral-200 to-green-100' },
  { label: 'Accessories', sublabel: '6 styles', slug: 'accessories', bgClass: 'bg-gradient-to-br from-neutral-200 to-amber-100' },
]

const blogPosts: BlogPostSummary[] = [
  { id: 'b1', slug: 'winter-hiking-gloves', title: 'How to Choose the Right Glove for Winter Hiking', tag: 'Gear Guide', publishedAt: 'May 28, 2026' },
  { id: 'b2', slug: 'hand-warmth-running', title: 'Why Hand Warmth Affects Your Entire Run', tag: 'Training', publishedAt: 'May 20, 2026' },
  { id: 'b3', slug: 'thermal-mapping', title: 'Inside Our Thermal Mapping Process', tag: 'Technology', publishedAt: 'May 12, 2026' },
]
</script>
```

- [ ] **Step 2: Run build**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add app/pages/index.vue
git commit -m "feat: assemble homepage with all placeholder sections"
```

---

## Task 11: Visual Verification

- [ ] **Step 1: Start dev server**

```bash
pnpm dev
```

Open `http://localhost:3000` and verify:
- Header is sticky and nav links are visible on desktop; hamburger icon appears on narrow viewport
- Hero fills the viewport with dark background and two CTA buttons
- Trust bar appears below hero with 3 items
- Category tiles show 3 grey-gradient blocks with labels (1 column on mobile, 3 on sm+)
- Best Sellers shows 4 product cards with name + `HKD` price (2 columns mobile, 4 desktop)
- Editorial banner: grey image block left, text panel right (stacked on mobile)
- Blog preview: 3 cards with tag, title, date (1 column mobile, 3 on sm+)
- Footer: 4-column links grid (2 cols on mobile), copyright bar

- [ ] **Step 2: Stop dev server** (`Ctrl+C`) after verification passes.

---

## Task 12: Visual Design Prompt Document

**Files:**
- New: `docs/ozero-homepage-visual-prompt.md`

- [ ] **Step 1: Create `docs/ozero-homepage-visual-prompt.md`**

```markdown
# OZERO Homepage Visual Design Prompt

Use this prompt to recreate or extend the OZERO homepage visual language.

---

## Brand Tone

Clean, editorial, performance-driven. Inspired by lululemon.com.hk. White-dominant with a dark full-bleed hero. Minimal decoration — let typography and spacing do the work.

---

## Color Palette

| Role | Value | Tailwind equivalent |
|---|---|---|
| Background | `#ffffff` | `bg-white` |
| Hero background | `#1a1a1a` | `bg-[#1a1a1a]` |
| Primary text | `#111111` | `text-neutral-900` |
| Secondary text | `#555555` | `text-neutral-500` |
| Muted / label | `#888888` | `text-neutral-400` |
| Border | `#e5e5e5` | `border-neutral-200` |
| Surface (subtle) | `#f8f8f8` | `bg-neutral-50` |
| Image placeholder | `#f0f0f0` gradient | `bg-neutral-100` |

---

## Typography

- **Headings:** `font-bold tracking-tight` — hero H1 at `text-4xl md:text-5xl`, section titles at `text-xl`
- **Body:** `text-sm leading-relaxed` (0.9rem / 1.6–1.7 line-height)
- **Labels & nav:** `text-xs uppercase tracking-[0.06em–0.2em]` — the wider the tracking, the more decorative
- **CTA buttons:** `text-xs font-semibold uppercase tracking-[0.12em]`
- No border-radius on buttons — sharp rectangular corners throughout

---

## Spacing

- Section vertical padding: `py-16` (4rem)
- Container: custom `.container` — `width: min(100% - 2rem, 1200px); margin-inline: auto`
- Section header gap (title → content): `mb-8`
- Card gap: `gap-4` (product) / `gap-6` (blog)

---

## Section Structure (top to bottom)

1. **AppHeader** — sticky, `h-14`, logo left + nav center + icons right; mobile: hamburger only
2. **HeroSection** — `min-h-screen`, dark bg `#1a1a1a`, content pinned bottom-left, eyebrow + H1 + subtitle + 2 CTAs
3. **TrustBar** — thin border-b strip, 3 trust items centered, `text-xs uppercase`
4. **CategoryTiles** — `grid-cols-1 sm:grid-cols-3`, `aspect-[3/4]` tiles, gradient placeholder bg, bottom-left label
5. **ProductGridSection** — `grid-cols-2 md:grid-cols-4`, `aspect-[3/4]` image, name + currency + price below
6. **EditorialBanner** — `grid-cols-1 md:grid-cols-2`, grey gradient image left, text panel right on `bg-neutral-50`
7. **BlogPreview** — `grid-cols-1 sm:grid-cols-3`, `aspect-video` image, tag + title + date
8. **AppFooter** — `grid-cols-2 sm:grid-cols-4` on `bg-neutral-50`

---

## Key Interaction Patterns

- Hover on category tiles: `group-hover:scale-105` zoom on inner div (`duration-500`)
- Hover on product/blog cards: `group-hover:underline` on title
- Hover on nav links: `hover:text-neutral-900` fade from muted to dark
- CTA buttons: `hover:opacity-80` fade

---

## Image Handling

All image slots use `<NuxtImg>` with conditional render (`v-if="src"`). When src is empty, the parent `div` with `bg-neutral-100` acts as a grey placeholder. Replace by setting `src` — no structural changes needed.
```

- [ ] **Step 2: Run build one final time**

```bash
pnpm build:dev
```

Expected: Build completes with no errors.

- [ ] **Step 3: Commit**

```bash
git add docs/ozero-homepage-visual-prompt.md
git commit -m "docs: add OZERO homepage visual design prompt"
```
