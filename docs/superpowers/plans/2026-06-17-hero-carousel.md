# Hero Carousel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the homepage `HeroSection` into a full-screen carousel over all `bannerVMs`, with a satisfyrunning-style thin progress slider-counter and a connected prev / play-pause / next control pill.

**Architecture:** Data layer maps the whole `bannerVMs` array into `HomeHero[]` slides (adapter + composable + mock + tests). The view layer splits into `HeroSection.vue` (carousel container: horizontal `translateX` track, autoplay, reduced-motion, state) and a new presentational `HeroControls.vue` (counter with animated fill + connected button pill). A shared `DURATION = 6000` constant keeps the JS autoplay timer and the CSS fill animation in sync.

**Tech Stack:** Nuxt 4, Vue 3 `<script setup lang="ts">`, Tailwind, `@nuxt/ui` (`UIcon`, `i-lucide-*`), `@nuxt/image` (`NuxtImg`), Vitest.

## Global Constraints

- No direct backend field access in pages/components — all field normalization stays in `services/adapters/`.
- Components don't call APIs; data flows down from composables via typed `types/` models.
- Use `<NuxtImg>`, not `<img>`. Icons via `@nuxt/ui` `<UIcon>` with `i-lucide-*` names.
- `pnpm test` (vitest) covers the pure adapter/util layer; it runs (and must pass) before any Claude `git commit`.
- Imports from repo root use the `~~/...` alias (e.g. `~~/types/cms-section`).
- Commit messages end with the `Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>` trailer.

---

## File Structure

- `types/cms-section.ts` — change `HomePageData.hero` → `slides: HomeHero[]`. `HomeHero` reused as the per-slide type.
- `services/adapters/home.adapter.ts` — `mapHomeData` maps the whole `bannerVMs` array; `mapHomeHero` unchanged.
- `test/unit/adapters/home.adapter.test.ts` — update `mapHomeData` cases to `slides`.
- `composables/useHomePage.ts` — expose `heroSlides: HomeHero[]` (default `[]`), drop `EMPTY_HERO`.
- `services/mocks/home.fixture.json` — extend `bannerVMs` 1 → 3.
- `app/pages/index.vue` — `<HeroSection :slides="heroSlides" />`.
- `components/sections/HeroControls.vue` — new presentational control bar.
- `components/sections/HeroSection.vue` — rewrite into the carousel container.

---

## Task 1: Data layer — map all banners to slides

**Files:**
- Modify: `types/cms-section.ts:17-20` (`HomePageData`)
- Modify: `services/adapters/home.adapter.ts:38-49` (`mapHomeData`)
- Test: `test/unit/adapters/home.adapter.test.ts`

**Interfaces:**
- Consumes: existing `mapHomeHero(raw?: RawBanner): HomeHero` (unchanged), `mapProductCard`.
- Produces: `mapHomeData(raw?: RawHomeData): { slides: HomeHero[]; products: ProductCard[] }`. `HomePageData = { slides: HomeHero[]; products: ProductCard[] }`.

- [ ] **Step 1: Update the failing tests**

Replace the entire `describe('mapHomeData', ...)` block in `test/unit/adapters/home.adapter.test.ts` with:

```ts
describe('mapHomeData', () => {
  it('maps every banner to a slide and homeNewProducts to product cards', () => {
    const result = mapHomeData({
      bannerVMs: [
        { mainText: 'First', image: 'https://cdn/a.jpg' },
        { mainText: 'Second', image: 'https://cdn/b.jpg' },
      ],
      homeNewProducts: [
        {
          id: 1,
          keyName: 'thermal-gloves',
          productName: 'Thermal Gloves',
          productSKUInfos: [
            { isDefault: true, sellingPrice: 380, currencyName: 'HKD', coverImage: 'https://cdn/p.jpg' },
          ],
        },
      ],
    })

    expect(result.slides).toHaveLength(2)
    expect(result.slides[0].title).toBe('First')
    expect(result.slides[1].imageSrc).toBe('https://cdn/b.jpg')
    expect(result.products).toEqual([
      { id: '1', slug: 'thermal-gloves', title: 'Thermal Gloves', image: 'https://cdn/p.jpg', price: 380, currency: 'HKD' },
    ])
  })

  it('returns empty slides and product list for empty input', () => {
    const result = mapHomeData(undefined)
    expect(result.slides).toEqual([])
    expect(result.products).toEqual([])
  })
})
```

(Leave the `describe('mapHomeHero', ...)` block untouched.)

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm test -- home.adapter`
Expected: FAIL — `result.slides` is `undefined` (adapter still returns `hero`).

- [ ] **Step 3: Update the `HomePageData` type**

In `types/cms-section.ts`, change:

```ts
export interface HomePageData {
  slides: HomeHero[]
  products: ProductCard[]
}
```

- [ ] **Step 4: Update `mapHomeData`**

In `services/adapters/home.adapter.ts`, replace the body of `mapHomeData`:

```ts
export function mapHomeData(raw?: RawHomeData): HomePageData {
  const slides = (raw?.bannerVMs ?? []).map(mapHomeHero)
  // TODO: "Best Sellers" has no dedicated product list in the backend
  // (`bestSellers` is banner-shaped). Repoint to homeDiscoverProducts /
  // homeDiscountProducts here if that fits the design better.
  const products: ProductCard[] = (raw?.homeNewProducts ?? []).map(mapProductCard)

  return { slides, products }
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm test -- home.adapter`
Expected: PASS (both `mapHomeHero` and `mapHomeData` describes).

- [ ] **Step 6: Commit**

```bash
git add types/cms-section.ts services/adapters/home.adapter.ts test/unit/adapters/home.adapter.test.ts
git commit -m "feat(home): map all hero banners to slides in adapter"
```

---

## Task 2: Composable + mock fixture — expose heroSlides

**Files:**
- Modify: `composables/useHomePage.ts`
- Modify: `services/mocks/home.fixture.json` (`bannerVMs`)

**Interfaces:**
- Consumes: `mapHomeData(...) => { slides, products }` from Task 1.
- Produces: `useHomePage()` returns `heroSlides: ComputedRef<HomeHero[]>` (replacing `hero`), plus existing `products`, `categories`, `bestSellers`, `newArrivals`, `pending`, `error`, `refresh`.

- [ ] **Step 1: Update the composable**

In `composables/useHomePage.ts`:

1. Delete the `EMPTY_HERO` constant (lines 5-12).
2. In the `useAsyncData` return object, change `hero: mapped.hero` to `slides: mapped.slides`.
3. Replace the `hero` computed with:

```ts
const heroSlides = computed<HomeHero[]>(() => data.value?.slides ?? [])
```

4. In the final `return { ... }`, replace `hero` with `heroSlides`.

Resulting return:

```ts
return { heroSlides, products, categories, bestSellers, newArrivals, pending, error, refresh }
```

- [ ] **Step 2: Extend the mock fixture to 3 banners**

In `services/mocks/home.fixture.json`, replace the `"bannerVMs": [ ... ]` array (currently one entry) with three:

```json
  "bannerVMs": [
    {
      "title": "New Season",
      "image": "/mock-images/hero-1753010835776.jpg",
      "mainText": "Engineered for\nEvery Element",
      "subText": "Gloves built for warmth, grip, and precision — from daily commute to mountain ridge.",
      "mainTextColor": "",
      "subTextColor": "",
      "linkType": 0,
      "linkUrl": "/collections/winter-gloves",
      "pageKey": "PC_Index",
      "positionKey": "P_Home_Banner"
    },
    {
      "title": "Trail Ready",
      "image": "/mock-images/product-1739606944845.jpg",
      "mainText": "Grip Every\nSummit",
      "subText": "Insulated, dexterous, and built to keep up with the climb.",
      "mainTextColor": "",
      "subTextColor": "",
      "linkType": 0,
      "linkUrl": "/collections/ski-gloves",
      "pageKey": "PC_Index",
      "positionKey": "P_Home_Banner"
    },
    {
      "title": "Everyday Warmth",
      "image": "/mock-images/product-1675652807734.jpg",
      "mainText": "Comfort for\nthe Commute",
      "subText": "Touchscreen-friendly liners for the daily cold.",
      "mainTextColor": "",
      "subTextColor": "",
      "linkType": 0,
      "linkUrl": "/collections",
      "pageKey": "PC_Index",
      "positionKey": "P_Home_Banner"
    }
  ],
```

- [ ] **Step 3: Run the adapter tests (regression)**

Run: `pnpm test -- home.adapter`
Expected: PASS (unchanged — composable/JSON aren't unit-tested, this confirms no break).

- [ ] **Step 4: Commit**

```bash
git add composables/useHomePage.ts services/mocks/home.fixture.json
git commit -m "feat(home): expose heroSlides from useHomePage and add mock banners"
```

---

## Task 3: HeroControls component (counter + connected pill)

**Files:**
- Create: `components/sections/HeroControls.vue`
- Modify: `app/assets/css/main.css` (add `@keyframes hero-fill`)

**Interfaces:**
- Produces: `<HeroControls :current :total :is-playing :reduced @prev @next @toggle />`
  - Props: `current: number` (0-based index), `total: number`, `isPlaying: boolean`, `reduced: boolean` (reduced-motion → no fill animation).
  - Emits: `prev`, `next`, `toggle` (no payload).
  - The fill animation duration must equal the autoplay `DURATION` (6s) used in Task 4.

- [ ] **Step 1: Add the fill keyframe to global CSS**

Append to `app/assets/css/main.css`:

```css
@keyframes hero-fill {
  from { width: 0%; }
  to { width: 100%; }
}
```

- [ ] **Step 2: Create `components/sections/HeroControls.vue`**

```vue
<template>
  <div class="flex items-center gap-6" aria-roledescription="carousel">
    <!-- satisfyrunning-style thin slider-counter with progress fill -->
    <div class="flex items-center gap-3 text-xs tabular-nums text-white/80" aria-live="polite">
      <span>{{ pad(current + 1) }}</span>
      <span class="relative block h-px w-16 overflow-hidden bg-white/30 sm:w-24">
        <span
          v-if="reduced"
          class="absolute inset-y-0 left-0 bg-white"
          :style="{ width: staticFill }"
        />
        <span
          v-else
          :key="current"
          class="absolute inset-y-0 left-0 bg-white"
          :style="{ animation: `hero-fill ${DURATION}ms linear forwards`, animationPlayState: isPlaying ? 'running' : 'paused' }"
        />
      </span>
      <span>{{ pad(total) }}</span>
    </div>

    <!-- connected prev / play-pause / next pill -->
    <div class="flex items-center rounded-full border border-white/30">
      <button type="button" class="px-3 py-2 text-white/80 transition-colors hover:text-white" aria-label="Previous slide" @click="emit('prev')">
        <UIcon name="i-lucide-chevron-left" class="size-4" />
      </button>
      <button type="button" class="border-l border-white/30 px-3 py-2 text-white/80 transition-colors hover:text-white" :aria-label="isPlaying ? 'Pause' : 'Play'" @click="emit('toggle')">
        <UIcon :name="isPlaying ? 'i-lucide-pause' : 'i-lucide-play'" class="size-4" />
      </button>
      <button type="button" class="border-l border-white/30 px-3 py-2 text-white/80 transition-colors hover:text-white" aria-label="Next slide" @click="emit('next')">
        <UIcon name="i-lucide-chevron-right" class="size-4" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
const DURATION = 6000

const props = defineProps<{
  current: number
  total: number
  isPlaying: boolean
  reduced: boolean
}>()

const emit = defineEmits<{ prev: []; next: []; toggle: [] }>()

const pad = (n: number) => String(n).padStart(2, '0')
const staticFill = computed(() => `${((props.current + 1) / Math.max(props.total, 1)) * 100}%`)
</script>
```

- [ ] **Step 3: Verify the build compiles**

Run: `pnpm build:dev`
Expected: build succeeds (component parses; no type errors). The component renders only once wired in Task 4 — this step just confirms it compiles.

- [ ] **Step 4: Commit**

```bash
git add components/sections/HeroControls.vue app/assets/css/main.css
git commit -m "feat(home): add HeroControls slider-counter and play/pause pill"
```

---

## Task 4: HeroSection carousel container

**Files:**
- Modify: `components/sections/HeroSection.vue` (full rewrite)
- Modify: `app/pages/index.vue:3,37` (prop + destructure)

**Interfaces:**
- Consumes: `heroSlides` from `useHomePage()` (Task 2); `<HeroControls>` (Task 3) with props `current`, `total`, `isPlaying`, `reduced` and events `prev`/`next`/`toggle`.
- Produces: `<HeroSection :slides="HomeHero[]" />`.

- [ ] **Step 1: Rewrite `components/sections/HeroSection.vue`**

```vue
<template>
  <section
    class="relative min-h-screen overflow-hidden bg-[#1a1a1a]"
    aria-roledescription="carousel"
  >
    <!-- horizontal sliding track -->
    <div
      class="flex h-full min-h-screen"
      :class="reduced ? '' : 'transition-transform duration-700 ease-[cubic-bezier(0.4,0,0.2,1)]'"
      :style="{ transform: `translateX(-${currentIndex * 100}%)` }"
    >
      <div
        v-for="(slide, i) in slides"
        :key="i"
        class="relative flex min-h-screen w-full flex-shrink-0 items-end"
      >
        <NuxtImg
          v-if="slide.imageSrc"
          :src="slide.imageSrc"
          alt=""
          aria-hidden="true"
          :loading="i === 0 ? 'eager' : 'lazy'"
          :preload="i === 0"
          class="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div class="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/50 to-transparent" />
        <div class="container relative z-10 pb-16 pt-8">
          <p class="mb-4 text-xs uppercase tracking-[0.2em] text-neutral-400">{{ slide.eyebrow }}</p>
          <h1 class="mb-5 whitespace-pre-line text-4xl font-bold leading-tight tracking-tight text-white md:text-5xl">{{ slide.title }}</h1>
          <p class="mb-8 max-w-md text-sm leading-relaxed text-neutral-400">{{ slide.subtitle }}</p>
          <div class="flex flex-wrap gap-3">
            <NuxtLink
              :to="slide.primaryCta.to"
              class="inline-block bg-white px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-neutral-900 transition-opacity hover:opacity-80"
            >{{ slide.primaryCta.label }}</NuxtLink>
            <NuxtLink
              :to="slide.secondaryCta.to"
              class="inline-block border border-white/50 px-8 py-3 text-xs font-semibold uppercase tracking-[0.15em] text-white transition-opacity hover:opacity-80"
            >{{ slide.secondaryCta.label }}</NuxtLink>
          </div>
        </div>
      </div>
    </div>

    <!-- controls: hidden for a single slide -->
    <div v-if="slides.length > 1" class="absolute bottom-16 left-0 right-0 z-20">
      <div class="container">
        <HeroControls
          :current="currentIndex"
          :total="slides.length"
          :is-playing="isPlaying"
          :reduced="reduced"
          @prev="prev"
          @next="next"
          @toggle="toggle"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { HomeHero } from '~~/types/cms-section'

const DURATION = 6000

const props = defineProps<{ slides: HomeHero[] }>()

const currentIndex = ref(0)
const isPlaying = ref(true)
const reduced = ref(false)
let timer: ReturnType<typeof setInterval> | null = null

function stop() {
  if (timer) { clearInterval(timer); timer = null }
}

function start() {
  stop()
  if (reduced.value || props.slides.length <= 1) return
  timer = setInterval(() => {
    currentIndex.value = (currentIndex.value + 1) % props.slides.length
  }, DURATION)
}

function next() {
  currentIndex.value = (currentIndex.value + 1) % props.slides.length
  if (isPlaying.value) start()
}

function prev() {
  currentIndex.value = (currentIndex.value - 1 + props.slides.length) % props.slides.length
  if (isPlaying.value) start()
}

function toggle() {
  isPlaying.value = !isPlaying.value
  if (isPlaying.value) start()
  else stop()
}

onMounted(() => {
  reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduced.value) isPlaying.value = false
  else start()
})

onBeforeUnmount(stop)
</script>
```

- [ ] **Step 2: Update `app/pages/index.vue`**

Change the destructure on line 37 from `const { hero, ...` to use `heroSlides`:

```ts
const { heroSlides, bestSellers, newArrivals, categories } = await useHomePage()
```

Change the template on line 3:

```vue
<HeroSection :slides="heroSlides" />
```

- [ ] **Step 3: Run the full test suite**

Run: `pnpm test`
Expected: PASS (adapter tests green; no regressions).

- [ ] **Step 4: Verify the production build**

Run: `pnpm build:dev`
Expected: build succeeds with no type or template errors.

- [ ] **Step 5: Manual smoke check**

Run: `pnpm dev` and open the homepage. Confirm:
- 3 slides auto-advance every ~6s with a horizontal slide.
- Counter reads `01 / 03` … `03 / 03`; the thin fill animates over each interval.
- Prev/next change slides and restart the fill; play/pause freezes both autoplay and fill.

- [ ] **Step 6: Commit**

```bash
git add components/sections/HeroSection.vue app/pages/index.vue
git commit -m "feat(home): turn HeroSection into autoplaying carousel"
```

---

## Self-Review Notes

- **Spec coverage:** data mapping (Task 1), composable+mock (Task 2), satisfy counter with fill + connected pill (Task 3), horizontal slide + autoplay + reduced-motion + LCP eager-first + single/empty-slide handling (Task 4). All spec sections covered.
- **Type consistency:** `mapHomeData → { slides, products }`, `HomePageData { slides, products }`, `useHomePage → heroSlides`, `HeroSection props { slides }`, `HeroControls props { current, total, isPlaying, reduced }` — consistent across tasks. `DURATION = 6000` duplicated in HeroSection and HeroControls intentionally (each is self-contained); both must stay equal.
- **Empty/single-slide:** `slides.length <= 1` hides controls and skips autoplay; `slides.length === 0` renders the empty `v-for` (dark section shell), no crash.
