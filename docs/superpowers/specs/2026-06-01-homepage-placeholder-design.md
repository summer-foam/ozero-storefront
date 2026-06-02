# Homepage Placeholder Design Spec

**Date:** 2026-06-01  
**Status:** Approved  
**Scope:** `app/pages/index.vue` + related Section components  

---

## Goal

Build a lululemon.com.hk–inspired placeholder homepage for the OZERO overseas DTC storefront. No real API data; all content is static placeholder text and grey-box image placeholders. The result must look polished enough to validate layout and brand direction with stakeholders.

---

## Visual Design Language

| Token | Value |
|---|---|
| Background | `#ffffff` |
| Primary text | `#111111` |
| Secondary text | `#555555` |
| Muted / label | `#888888` |
| Border | `#e5e5e5` |
| Surface (subtle) | `#f8f8f8` / `#fafafa` |
| Image placeholder | `#f0f0f0` gradient fills |
| Hero background | `#1a1a1a` (dark, full bleed) |

**Typography:**  
- Headings: bold, tight letter-spacing (`tracking-tight`), large scale (hero: ~2.8rem, section titles: ~1.4rem)  
- Body: 0.9rem, line-height 1.6–1.7  
- Labels / nav / CTA: uppercase, wide letter-spacing (0.08–0.2em), 0.7–0.8rem  

**Buttons:**  
- `btn-primary`: solid white/black fill, no border-radius, uppercase small caps  
- `btn-outline`: transparent bg, 1px border, same caps treatment  

**Spacing:** Generous — section padding `py-16` (`4rem`), section gap `1.5rem`, container max-width `1200px`.

---

## Page Section Anatomy

Sections render top-to-bottom in `app/pages/index.vue`:

```
AppHeader (sticky)
├── HeroSection            ← full-viewport dark hero, text overlay + 2 CTAs
├── TrustBar               ← single-row icon strip (free shipping / returns / rating)
├── CategoryTiles          ← 3-column image-link grid
├── ProductGridSection     ← 4-column product card grid ("Best Sellers")
├── EditorialBanner        ← 50/50 image + text panel
├── BlogPreview            ← 3-column blog card grid
AppFooter (4-column)
```

### ① AppHeader (overwrite `components/layout/AppHeader.vue`)

- Sticky, `height: 56px`, `border-bottom`
- Left: OZERO wordmark (uppercase bold, wide tracking)
- Center: nav links — Women / Men / Sport / Sale / Blog
- Right: Search icon · Account icon · Cart icon with count badge

### ② HeroSection (overwrite `components/sections/HeroSection.vue`)

- Full viewport height (`min-h-screen`), dark background (`bg-[#1a1a1a]`)
- Background: `div` with gradient fill (placeholder for real image via `<NuxtImg>` later)
- Content pinned bottom-left:
  - Eyebrow label ("New Season")  
  - `<h1>` two-line headline  
  - Sub-copy sentence  
  - Two CTA buttons (Shop Now · Explore All)
- Props: `eyebrow`, `title`, `subtitle`, `primaryCta { label, to }`, `secondaryCta { label, to }`

### ③ TrustBar (new: `components/sections/TrustBar.vue`)

- Thin horizontal strip, `border-bottom`
- Three items: Free Shipping threshold · Free Returns · Star rating + review count
- Static strings for now; no props needed

### ④ CategoryTiles (new: `components/sections/CategoryTiles.vue`)

- 3-column grid, `aspect-ratio: 3/4` tiles
- Each tile: background gradient placeholder, bottom-left label + sub-label
- Section header: "Shop by Category" + "View All" link
- Props: `items: { label, sublabel, slug, bgClass }[]`

### ⑤ ProductGridSection (overwrite `components/sections/ProductGridSection.vue`)

- 4-column product card grid
- Section header: title prop + "Shop All" link
- Uses existing `ProductCard` component — extend card to show price
- Placeholder data: 4 items with grey-box image, name, HKD price
- Props: `title`, `viewAllTo`

### ⑥ EditorialBanner (new: `components/sections/EditorialBanner.vue`)

- 50/50 split: left image placeholder, right text panel
- Right: eyebrow · `<h2>` · body copy · CTA button
- Background: `#f8f8f8`
- Props: `eyebrow`, `title`, `body`, `cta { label, to }`, `imageAlt`

### ⑦ BlogPreview (new: `components/sections/BlogPreview.vue`)

- 3-column grid of `BlogCard` (already exists at `components/blog/BlogCard.vue`)
- Section header: "Stories & Guides" + "All Articles" link
- Placeholder: 3 static blog items (tag, title, date)
- Props: `posts: BlogCard[]` (uses existing `types/blog.ts`)

### ⑧ AppFooter (overwrite `components/layout/AppFooter.vue`)

- 4-column layout: brand blurb · Shop links · Help links · Company links
- `background: #fafafa`, `border-top`
- Copyright bar below

---

## Component File Plan

| File | Action |
|---|---|
| `components/layout/AppHeader.vue` | Overwrite |
| `components/layout/AppFooter.vue` | Overwrite |
| `components/sections/HeroSection.vue` | Overwrite |
| `components/sections/TrustBar.vue` | New |
| `components/sections/CategoryTiles.vue` | New |
| `components/sections/ProductGridSection.vue` | Overwrite |
| `components/sections/EditorialBanner.vue` | New |
| `components/sections/BlogPreview.vue` | New |
| `app/pages/index.vue` | Overwrite |

---

## Styling Conventions

- Use Tailwind utility classes via `@nuxt/ui` first
- Custom color values not in Tailwind default palette: use inline `style` or `app/assets/css/main.css`
- No `<img>` tags — use `<NuxtImg>` with `src=""` for now (renders as grey box)
- No external icon library; use Unicode or `i-lucide-*` from `@nuxt/ui`'s icon set

---

## Deliverable: Visual Design Prompt

After all components are implemented, generate a concise visual design prompt summarising the OZERO homepage visual language and save it to:

```
docs/ozero-homepage-visual-prompt.md
```

The prompt should capture: color palette, typography scale, spacing principles, section structure, and tone — written so a future AI or designer can recreate the aesthetic from scratch.

---

## Mobile Responsive Breakpoints

Desktop-first. Apply `md:` (768px) and `sm:` (640px) breakpoints at minimum:

| Element | Mobile behavior |
|---|---|
| Header nav | Hidden; show hamburger icon placeholder (no drawer needed) |
| Hero title | Scale down to ~2rem |
| Category tiles | 1-column stack |
| Product grid | 2-column (`grid-cols-2`) |
| Editorial banner | Stack vertically (image top, text bottom) |
| Blog grid | 1-column stack |
| Footer columns | 2-column on `sm`, 1-column on `xs` |

No mobile nav drawer or off-canvas menu — just hide the links and show a static icon.

---

## Out of Scope

- Real API integration (Phase 1 wires data later)
- Image assets (placeholder divs only)
- i18n / Chinese locale (English placeholder text throughout)
- Mobile nav drawer / off-canvas menu interaction
- Cart drawer / search modal interaction
