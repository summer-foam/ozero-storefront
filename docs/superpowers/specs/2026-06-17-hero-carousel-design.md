# Hero Carousel Design

**Date:** 2026-06-17
**Branch:** feat/home-new-arrivals-typography
**Status:** Approved (design)

## Goal

Turn the homepage `HeroSection` from a single static banner into a full-screen
**carousel**, inspired by satisfyrunning / lululemon. It must include:

- A **slider-counter** styled like satisfyrunning — a thin elongated track with a
  progress fill that animates with autoplay.
- A **connected control pill** with prev / play-pause / next buttons.
- Horizontal slide transitions (lululemon-style smooth easing).
- Autoplay at 6s/slide, respecting `prefers-reduced-motion`.

## Decisions (locked)

| Topic | Decision |
|---|---|
| Slide data source | Map the **entire** `bannerVMs` array into slides (backend already returns an array; adapter currently drops all but `[0]`). |
| Transition | Horizontal slide (`translateX`), ~700ms `cubic-bezier` ease. No separate big progress bar. |
| Nav controls | `slider-counter` (left) + connected pill `◀ ⎯ ▶` with play/pause (right). |
| Counter style | satisfyrunning-style thin bar: `01  ▬▬▬▭▭▭  03`, fill animates 0→100% over 6s. |
| Autoplay | 6s/slide, looping; pauses under `prefers-reduced-motion`. |

## Data Layer

### `types/cms-section.ts`
- `HomeHero` keeps its current shape (eyebrow, title, subtitle, imageSrc,
  primaryCta, secondaryCta) — it already describes exactly one slide, so it is
  reused as the per-slide type. No new type needed.
- `HomePageData.hero: HomeHero` → `HomePageData.slides: HomeHero[]`.

### `services/adapters/home.adapter.ts`
- `mapHomeHero(raw?: RawBanner): HomeHero` — unchanged (maps one banner → one slide).
- `mapHomeData(raw?)` — map the **whole** `raw.bannerVMs ?? []` array through
  `mapHomeHero`, returning `{ slides: HomeHero[], products }`. Empty array → `slides: []`.

### `composables/useHomePage.ts`
- Replace the `hero` computed with `heroSlides: HomeHero[]` (default `[]`).
- `EMPTY_HERO` fallback is no longer needed at the composable level; empty slides
  is the natural empty state (see HeroSection empty handling).

### `services/mocks/home.fixture.json`
- Extend `bannerVMs` from 1 → 3 entries (distinct image / mainText / subText /
  linkUrl) so the carousel is visible in mock mode.

### Tests — `test/unit/adapters/home.adapter.test.ts`
- Update / add cases: multiple `bannerVMs` → multiple slides; empty `bannerVMs` →
  `slides: []`; field mapping per slide unchanged.

## Component Layer

### `components/sections/HeroSection.vue` (carousel container)
Props: `slides: HomeHero[]`.

**Markup**
- Outer `section.relative.min-h-screen.bg-[#1a1a1a]` (unchanged shell).
- A flex **track** (`display:flex; width:100%`) whose `transform:
  translateX(-currentIndex * 100%)` shifts slides; `transition: transform 700ms
  cubic-bezier(...)`.
- Each slide (`flex-shrink-0 w-full`) renders the existing markup: `NuxtImg`
  background + gradient overlay + content block (eyebrow / h1 / subtitle / two CTAs).
  Existing typography, spacing and overlay classes preserved verbatim.
- `HeroControls` rendered inside the container, below the CTA row. Hidden when
  `slides.length <= 1`.

**State / logic**
- `currentIndex` (ref), `isPlaying` (ref, default true).
- `DURATION = 6000` constant — single source for both the JS autoplay timer and
  the counter fill animation duration.
- Autoplay: `setInterval`/`setTimeout` advancing `currentIndex` (wrap with `%`),
  started in `onMounted`, cleared on unmount and when paused.
- `next()` / `prev()` wrap around and **reset** the autoplay timer (and thus the
  fill animation restart, via re-keying — see below).
- `toggle()` flips `isPlaying`, starting/stopping the timer.
- **reduced-motion**: detect with `matchMedia('(prefers-reduced-motion: reduce)')`
  in `onMounted`. When matched: do not start autoplay; disable the `transform`
  transition (instant switch); counter shows static fill, no animation.
- **LCP**: first slide's `NuxtImg` uses eager/`preload`; the rest lazy.

**Empty state**: `slides.length === 0` → render the dark `section` shell with no
content/controls.

### `components/sections/HeroControls.vue` (new, presentational)
Props: `current: number` (0-based or 1-based — pick 0-based, format in template),
`total: number`, `isPlaying: boolean`, `paused?: boolean` (reduced-motion flag to
disable fill animation). Emits: `prev`, `next`, `toggle`.

**Slider-counter (satisfy style)**
```
01  ▬▬▬▬▭▭▭▭▭▭  03
```
- Left: current number, zero-padded (`01`).
- Center: a thin track (`h-px`–`h-0.5`, fixed/responsive width) containing a
  `fill` element.
- Right: total number, zero-padded (`03`).
- Fill animation: CSS `@keyframes` `width: 0 → 100%`, `animation-duration` = same
  `DURATION` (6s), `animation-timing-function: linear`. Re-key the fill element on
  `current` change (`:key="current"`) so it restarts each slide.
- `animation-play-state` bound to `isPlaying` (paused state freezes the fill).
- Reduced-motion (`paused` true): no keyframe; static fill width = `(current+1)/total`.

**Connected control pill**
```
│ ◀ │ ∥ │ ▶ │
```
- Single rounded pill, three buttons separated by thin dividers (`border-l`).
- Prev `◀`, play/pause toggle (`▶` when paused / `∥` when playing), next `▶`.
- Icons via `@nuxt/ui` `<UIcon>`.

**Accessibility**
- Each button has an `aria-label` (`Previous slide`, `Play`/`Pause`, `Next slide`).
- Carousel root: `aria-roledescription="carousel"`.
- Counter text exposed via `aria-live="polite"`.

**Layout placement**: inside the hero `container`, on the row below the CTAs;
counter left, pill right (or grouped left on mobile — single row, wraps if tight).

## Out of Scope / YAGNI
- Hover-to-pause, drag/swipe gestures, dot navigation, keyboard arrow nav,
  per-slide independent durations. Not requested; can be added later.
- Backend changes — `bannerVMs` already returns an array; only the adapter and
  mock change.

## Backward Compatibility
- 1 slide → controls hidden, behaves like the current static hero.
- 0 slides → dark empty section, no crash.

## Files Touched
- `types/cms-section.ts`
- `services/adapters/home.adapter.ts`
- `composables/useHomePage.ts`
- `services/mocks/home.fixture.json`
- `test/unit/adapters/home.adapter.test.ts`
- `app/pages/index.vue` (`:slides="heroSlides"`)
- `components/sections/HeroSection.vue` (rewrite)
- `components/sections/HeroControls.vue` (new)
