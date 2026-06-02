# OZERO Homepage — Visual Design Prompt

A reference prompt for recreating or extending the OZERO placeholder homepage visual language. Use this when generating mockups, writing AI image prompts, briefing designers, or building new page sections.

---

## Design Language Summary

**Style:** White-minimal editorial. Clean, aspirational, and functional — inspired by premium outdoor/activewear DTC brands (lululemon, Arc'teryx, Satisfy). The aesthetic communicates precision engineering without sterile coldness.

**Mood:** Quiet confidence. Lots of white space. Typography does the heavy lifting. Color is used sparingly for contrast and hierarchy, never for decoration.

---

## Color Palette

| Role | Value | Usage |
|---|---|---|
| Background | `#ffffff` white | All section backgrounds |
| Primary text | `#171717` neutral-900 | Headings, body |
| Secondary text | `#737373` neutral-500 | Subheadings, labels, nav links |
| Muted text | `#a3a3a3` neutral-400 | Eyebrow caps, dates, tags |
| Hero background | `#1a1a1a` near-black | Full-screen hero only |
| Hero gradient | `from-neutral-800 to-neutral-950` | Subtle depth on hero |
| Divider | `#e5e5e5` neutral-200 | Between sections |
| Placeholder tile | `bg-gradient-to-br from-neutral-200 to-neutral-300` | Category image placeholders |

No brand accent color is defined yet. When introduced, it should be a single restrained tone — warm stone, deep forest, or slate.

---

## Typography

**Font stack:** System sans-serif (`ui-sans-serif, system-ui`). No custom fonts in the placeholder build.

| Element | Size | Weight | Letter-spacing | Case |
|---|---|---|---|---|
| Logo / wordmark | `text-sm` (14px) | Bold | `tracking-[0.18em]` | ALL CAPS |
| Nav links | `text-xs` (12px) | Normal | `tracking-[0.06em]` | UPPERCASE |
| Hero eyebrow | `text-xs` (12px) | Normal | `tracking-[0.2em]` | UPPERCASE |
| Hero headline | `text-4xl / md:text-5xl` | Bold | `tracking-tight` | Title case |
| Hero subtitle | `text-sm` | Normal | default | Sentence case |
| Section eyebrow | `text-xs` | Normal | `tracking-[0.12em]` | UPPERCASE |
| Section headline | `text-3xl` | Bold | `tracking-tight` | Title case |
| Product name | `text-sm` | Semibold | default | Title case |
| Price | `text-sm` | Normal | default | `HKD 380` format |
| Trust bar text | `text-xs` | Normal | `tracking-[0.06em]` | ALL CAPS |
| Blog tag | `text-xs` | Normal | `tracking-[0.12em]` | UPPERCASE |
| Blog title | `text-sm` | Bold | default | Title case |
| Footer heading | `text-xs` | Bold | `tracking-[0.1em]` | UPPERCASE |
| Footer link | `text-sm` | Normal | default | Title case |

**Rule:** All uppercase text uses wide letter-spacing (`tracking-[0.06em]` minimum). Never use tight spacing with uppercase.

---

## Layout

**Max-width container:** `min(100% - 2rem, 1200px)` centered.

**Section vertical rhythm:** `py-16` (64px) standard. Hero is full-screen (`min-h-screen`).

**Horizontal dividers:** `border-neutral-200` between all sections except hero→trust bar.

### Grid Systems

| Section | Desktop | Tablet | Mobile |
|---|---|---|---|
| Category Tiles | 3 columns | 3 columns | 1 column (stacked) |
| Product Grid | 4 columns | 2 columns | 2 columns |
| Editorial Banner | 50/50 split | 50/50 split | 1 column (text below) |
| Blog Preview | 3 columns | 3 columns | 1 column (stacked) |
| Footer | 4 columns | 2 columns | 2 columns |

**Gap:** `gap-6` (24px) for product/blog grids. `gap-0` for editorial 50/50 (edge-to-edge split).

---

## Components

### Header
- Sticky, `z-50`, 56px height (`h-14`)
- `border-b border-neutral-200` separator
- Logo left · Nav center (hidden on mobile) · Icons right
- Mobile: logo left · hamburger right
- Icon buttons: ghost variant, small size (Lucide icons: search, user, shopping-bag, menu)

### Hero Section
- Full viewport height (`min-h-screen`)
- Dark near-black background with subtle gradient
- Content pinned to **bottom-left** (`items-end`, `pb-16`)
- Two CTAs side-by-side: primary (white fill) + secondary (white outline)
- CTA style: `px-8 py-3 text-xs font-semibold uppercase tracking-[0.12em]` — no border-radius (square corners)

### Trust Bar
- Narrow strip, `py-3`, neutral-50 background
- Three items centered with `·` dividers
- Text: checkmark + phrase in small caps, `text-neutral-500`

### Category Tiles
- Section title left + "View All" link right
- Each tile: tall aspect ratio (`aspect-[3/4]`), gradient placeholder background, text overlay bottom-left
- Hover: image scales up slightly (`group-hover:scale-105`), transition smooth

### Product Grid (Best Sellers)
- Section title left + "Shop All" link right
- Each card: image placeholder top (aspect-square, `bg-neutral-100`) · product name · price in `HKD XXX` format
- No borders, no shadows — pure whitespace separation

### Editorial Banner
- Full-bleed, no container padding on the split
- Left half: large gradient/image placeholder
- Right half: white background, content centered vertically, generous padding
- Text stack: eyebrow → headline (large, `text-3xl md:text-4xl`) → body → CTA link (underline style)

### Blog Preview
- Section title "Stories & Guides" left + "All Articles" link right
- Each card: image placeholder (aspect-video) · tag · title · date
- No card borders or shadows

### Footer
- `bg-neutral-950 text-white` dark footer
- Brand description blurb top-left
- 3 link columns: Shop · Help · Company
- Bottom bar: `© 2026 OZERO. All rights reserved.`

---

## Interactive States

- **Links/buttons:** `hover:opacity-80` or `hover:text-neutral-900` transition — subtle, never flashy
- **Category tile images:** `group-hover:scale-105 transition-transform duration-500 ease-out`
- **Blog card titles:** `group-hover:underline`
- **All transitions:** `duration-300` or `duration-500` ease — no instant snaps

---

## Spacing Tokens (Tailwind)

| Token | Value | Used for |
|---|---|---|
| `py-16` | 64px | Section vertical padding |
| `mb-2` | 8px | Small stacks (tag → title) |
| `mb-4` | 16px | Medium stacks (eyebrow → heading) |
| `mb-5` | 20px | Hero heading → subtitle |
| `mb-8` | 32px | Hero subtitle → CTAs |
| `gap-6` | 24px | Grid gutters |
| `gap-3` | 12px | CTA button group |
| `h-14` | 56px | Header height |
| `pb-16` | 64px | Hero content bottom padding |

---

## AI Image Generation Prompt (for real hero photos)

> Lifestyle product photograph, ultra-minimal white studio or outdoor winter scene. A person wearing sleek thermal gloves performing a precise grip action — climbing, cycling, or handling equipment. Shot on medium format film, desaturated palette, lots of negative space on the left third for text overlay. No face visible or face partially obscured. Mood: quiet, confident, engineered precision. Aspect ratio 16:9 or portrait 3:4. No branding visible.

---

## What This Is Not

- Not playful, colorful, or loud
- No gradients on text
- No drop shadows on cards
- No rounded corners on CTAs (square)
- No background patterns or textures (except subtle gradient on hero)
- No hero carousel/slider — single impactful static image
