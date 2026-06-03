# OZERO Homepage — Brand-Aligned Visual Design Prompt

A reference prompt for recreating or extending the OZERO homepage visual language. Use this when generating mockups, writing AI image prompts, briefing designers, or building new page sections.

Source anchor: `Brand Book of Ozero / 品牌VI规范 / 2023.03`.

---

## Design Language Summary

**Brand position:** OZERO is a premium glove specialist . The homepage should feel technical, trustworthy, stable, and outdoor-capable, with the official OZERO visual identity applied consistently.

**Style:** Clean performance retail with strong brand discipline. Use generous whitespace, precise typography, restrained grids, and purposeful product imagery. The visual system should feel premium and engineered, but warmer and more ownable than a generic black-and-white outdoor brand.

**Mood:** Confident, stable, professional, and high-end. The orange brand color adds energy and recognition; black, white, and soft grays keep the page controlled and product-focused.

**Core rule:** Do not invent a new OZERO look. Use the official orange, MiSans typography, O-based logo/super-symbol logic, and approved black/white/gray support palette.

---

## Official Brand Anchors

### Logo

- The logo is the most important brand-identification element and is based on the letter `O` with a symmetrical design.
- Use the official logo artwork only. Do not redraw, stretch, recolor arbitrarily, rebuild from text, or alter its proportions.
- Logo construction reference: wordmark height `4.5X`, width `34X`, stroke thickness `1X`.
- Keep clear space around the logo equal to at least the vertical height of the full `O` letter.
- Minimum logo size: `14px` for digital media, `4mm` for print.

### Logo Color Usage

- Use the standard color logo or black logo on white/light backgrounds below 40% darkness.
- Use the white/reversed logo on black or dark backgrounds at 40% darkness or above.
- Always maintain strong contrast between logo and background.
- Approved logo modes: preferred standard color, monochrome, black reverse, brand-color logo, and white reverse.

### Super Symbol

- The super symbol is an OZERO memory asset derived from the same O-based brand logic.
- Use it as a stable, recognizable graphic element in campaigns, section backgrounds, packaging-inspired panels, icon-like moments, and brand dividers.
- Super symbol construction reference: height `15.8X`, width `18X`, stroke thickness `1X`.
- Do not redraw or mutate the super symbol. Scale proportionally and keep it secondary to product and logo recognition.

### Extended Graphics

- Extended graphics may adapt to media and layout needs, but must preserve the core brand value and remain visually connected to the OZERO symbol system.
- Use extended graphics as subtle large-scale crops, low-contrast background marks, packaging-style bands, or editorial framing devices.

---

## Color Palette

| Role | Value | Usage |
|---|---|---|
| Brand orange | `#FFA300` / RGB `255 163 0` / Pantone `1235C` | Primary brand accent, selected CTA, logo accent, key highlights, active states |
| Black | `#000000` | Primary text, deep backgrounds, dark footer, high-contrast logo use |
| White | `#ffffff` | Main page background, reversed text areas, product focus zones |
| Light gray | `#F4F4F4` | Soft section bands, product tile backgrounds, trust bar, subtle page rhythm |
| Mid gray | `#E2E2E2` | Dividers, borders, disabled states, image placeholders |
| Body gray | `#666666` to `#737373` | Secondary copy where softer contrast is needed |

**Color rules:**

- Orange is the only brand accent. Use it deliberately, not as decoration everywhere.
- Pair orange with black, white, and official grays for a consistent OZERO identity.
- Avoid unrelated accent colors such as forest green, slate blue, warm stone, neon tones, or colorful gradients.
- Avoid orange text on white for long copy; use orange for short labels, active states, or filled CTA backgrounds.
- Gradients, when needed, should be subtle black/gray or product-photo lighting. Do not create multi-color decorative gradients.

---

## Typography

**Primary font:** `MiSans`.

**Fallback stack:** `MiSans, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`.

The VI manual defines MiSans as the standard Chinese and English brand typeface. It supports multiple weights: Thin, ExtraLight, Light, Normal, Medium, and Bold.

| Element | Size | Weight | Letter-spacing | Case |
|---|---|---|---|---|
| Logo / wordmark asset | Official artwork | Official artwork | Do not typeset | Do not typeset |
| Nav links | `12px` | Medium | `0.06em` | UPPERCASE |
| Hero eyebrow | `12px` | Medium | `0.12em` | UPPERCASE |
| Hero headline | `60-96px` desktop / `40-56px` mobile | Bold | `0` | Title case or concise sentence case |
| Hero subtitle | `16-18px` | Normal | `0` | Sentence case |
| Section eyebrow | `12px` | Medium | `0.1em` | UPPERCASE |
| Section headline | `32-48px` | Bold | `0` | Title case |
| Product name | `14-16px` | Medium | `0` | Title case |
| Price | `14px` | Normal | `0` | `HKD 380` format |
| Trust bar text | `12px` | Medium | `0.06em` | ALL CAPS |
| Blog tag | `12px` | Medium | `0.1em` | UPPERCASE |
| Footer heading | `12px` | Bold | `0.1em` | UPPERCASE |

**Hierarchy guidance from VI manual:**

- Main title: `60-110px`, for brand names, large advertising text, signage, and major campaign headlines.
- Subtitle: `32-60px`, for campaign subheads and medium-size promotional text.
- Body text: `12-32px`, for product copy, descriptions, addresses, and supporting content.

**Rule:** Use letter spacing only for small uppercase labels. Do not apply tight or negative tracking to large MiSans headlines.

---

## Layout

**Max-width container:** `min(100% - 2rem, 1200px)` centered.

**Section vertical rhythm:** `py-16` to `py-20` for standard sections. Hero may use `min-h-screen`, but must leave a hint of the next section visible on common desktop and mobile viewports.

**Horizontal dividers:** Use `#E2E2E2` or `#F4F4F4` for separators. Keep borders fine and functional.

**Brand-space rule:** Give logo, symbol, hero headline, and key product imagery enough breathing room. OZERO should feel precise and confident, not crowded.

### Grid Systems

| Section | Desktop | Tablet | Mobile |
|---|---|---|---|
| Category Tiles | 3 columns | 3 columns | 1 column |
| Product Grid | 4 columns | 2 columns | 2 columns |
| Editorial Banner | 50/50 split | 50/50 split | 1 column |
| Blog Preview | 3 columns | 3 columns | 1 column |
| Footer | 4 columns | 2 columns | 2 columns |

**Gap:** `24px` for product/blog grids. Use tighter gaps only in dense product UI; use broader spacing for brand/editorial areas.

---

## Components

### Header

- Sticky, `z-50`, 56px height.
- White or black header depending on hero contrast; use the correct logo color version.
- Logo left, nav center, utility icons right.
- Mobile: logo left, menu icon right.
- Use official logo asset; never typeset `OZERO` as a substitute when the logo is intended.
- Icon buttons should be simple ghost controls with search, user, shopping bag, and menu icons.

### Hero Section

- First viewport should clearly signal OZERO through product, logo, orange accent, or super-symbol presence.
- Use a strong glove-focused photograph, not an abstract atmosphere-only background.
- Preferred composition: product action or studio product detail with negative space for copy.
- Use black/white/gray foundation with one orange brand accent.
- CTA style: square or minimally rounded, `12px` uppercase label, MiSans Medium/Bold.
- Primary CTA may use black fill, white fill on dark backgrounds, or brand orange fill when the surrounding design is restrained.

### Trust Bar

- Narrow strip on `#F4F4F4` or white.
- Use three concise proof points such as warmth, grip, durability, or weather resistance.
- Text should be small, uppercase, and neutral; orange may mark icons or check symbols only.

### Category Tiles

- Each tile: tall product/category image area with clean label treatment.
- Use `#F4F4F4` or `#E2E2E2` placeholder backgrounds when images are absent.
- Orange should appear only as a small active indicator, underline, badge, or hover cue.
- Avoid card shadows and decorative rounded blocks.

### Product Grid

- Image first, product information second.
- Use clean product photography or light gray product containers.
- No heavy borders or shadows. Let whitespace, alignment, and typography create hierarchy.
- Product price format: `HKD XXX`.

### Editorial Banner

- Use one side for product/action imagery and the other for precise copy.
- A large cropped super symbol or orange rule may be used as a brand device.
- Copy stack: eyebrow, headline, short body, text link or CTA.
- Keep the layout disciplined; avoid marketing clutter.

### Blog Preview

- Section title: `Stories & Guides` or a product-education equivalent.
- Use real glove-use scenarios: winter commute, cycling, ski, touchscreen use, outdoor work, grip testing.
- Cards should remain flat and editorial, with no heavy container effects.

### Footer

- Dark footer: black background with white text.
- Use orange sparingly for logo accent, hover state, or divider.
- Include brand description, shop/help/company columns, and copyright.

---

## Interactive States

- Links/buttons: subtle opacity, underline, or orange accent transition.
- Product/category imagery: `scale(1.03-1.05)` on hover with smooth easing.
- Active navigation and selected filters: use `#FFA300`.
- Disabled or inactive UI: use `#E2E2E2` with clear contrast.
- All transitions: `duration-300` or `duration-500`; no flashy motion.

---

## Spacing Tokens

| Token | Value | Used for |
|---|---|---|
| `py-16` | 64px | Standard section vertical padding |
| `py-20` | 80px | Brand/editorial section vertical padding |
| `mb-2` | 8px | Small stacks |
| `mb-4` | 16px | Eyebrow to heading |
| `mb-6` | 24px | Heading to body |
| `mb-8` | 32px | Body to CTA |
| `gap-6` | 24px | Product/blog grid gutters |
| `gap-3` | 12px | CTA button group |
| `h-14` | 56px | Header height |
| `pb-16` | 64px | Hero content bottom padding |

---

## AI Image Generation Prompt

> Premium OZERO glove product photograph for a high-end outdoor performance homepage. A person wearing technical thermal gloves performs a precise grip action, such as cycling, skiing, climbing, commuting in winter, or handling outdoor equipment. Clean black, white, and light gray visual environment with one controlled OZERO orange accent (#FFA300). Sharp product detail, confident engineered mood, generous negative space for homepage copy, no unrelated branding, no visible competing logos, no colorful decorative gradients. MiSans-inspired modern Chinese/English retail typography will be added separately. Aspect ratio 16:9 for hero or 3:4 for category/product editorial.

---

## What This Is Not

- Not a generic black-and-white placeholder brand.
- Not playful, colorful, loud, or neon.
- No arbitrary accent colors beyond official orange.
- No redrawn, stretched, recolored, or typeset substitute logo.
- No decorative multi-color gradients.
- No heavy card shadows or rounded marketing blocks.
- No abstract hero that hides the glove product.
- No crowded logo placement; always preserve clear space.
