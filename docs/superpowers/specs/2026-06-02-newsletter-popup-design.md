

# Newsletter Popup — Design Spec
Date: 2026-06-02

## Overview

A first-visit newsletter opt-in popup for the OZERO storefront. Visually references lululemon's "New here? Get 15% Off" modal. Appears automatically on first visit after a 2-second delay, persists across page navigation via global layout, and can be reused on standalone pages (e.g., a future "New to Here" landing page).

---

## Goals

- Capture first-visit email signups with a compelling discount offer (15% off)
- Respect repeat visitors — never show twice (localStorage gate)
- Reusable component: layout auto-popup + manual page-level use both supported
- WCAG-compatible: keyboard nav, ARIA roles, focus trap, no body scroll

---

## Architecture

```
components/marketing/NewsletterPopup.vue   — display + form logic
composables/useNewsletterPopup.ts          — auto-show logic, localStorage, open/close
app/layouts/default.vue                    — mounts popup globally via composable
```

### Data Flow

```
default.vue
  └─ useNewsletterPopup()       → manages: isOpen ref, localStorage check, 2s timer
       └─ <NewsletterPopup v-model="isOpen" imageUrl="..." />
            ├─ Left panel: <video> or <img> (object-cover, full panel)
            └─ Right panel: form state machine (idle → submitted → success)
```

### Reuse on standalone page

```vue
<!-- app/pages/new-to-here.vue or similar -->
<script setup>
const show = ref(true)
</script>
<template>
  <NewsletterPopup v-model="show" imageUrl="..." />
</template>
```

The page controls `show` directly; the auto-popup composable is not involved.

---

## Component: `NewsletterPopup.vue`

### Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `modelValue` | `boolean` | required | v-model binding for open state |
| `imageUrl` | `string` | `''` | Fallback image when no video |
| `videoUrl` | `string` | `''` | Autoplay muted loop video; takes priority over image |

### Emits

- `update:modelValue` — standard v-model emit on close

### Internal state

- `email: string` — bound to input
- `emailError: string` — validation error message
- `submitted: boolean` — true after successful submission
- `submitting: boolean` — true during async submit (disables button)

### Form logic

1. On submit: validate with `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`
2. If invalid: set `emailError`, return
3. If valid: call `handleSubmit(email)` placeholder → set `submitted = true`
4. Success state: show "Thanks for signing up." message, close button remains

### Close behavior

- Clicking the X button → emit `update:modelValue(false)` → composable sets localStorage
- ESC key → same
- Clicking backdrop → **no close** (lululemon pattern)

### Accessibility

- Root element: `role="dialog" aria-modal="true" aria-labelledby="newsletter-title"`
- Close button: `aria-label="Close newsletter popup"`
- On open: `document.body.style.overflow = 'hidden'`; restore on close
- ESC handled via `useEventListener('keydown', handler)` from @vueuse/core

---

## Composable: `useNewsletterPopup.ts`

```ts
const STORAGE_KEY = 'newsletter_popup_closed'
const DELAY_MS = 2000

export function useNewsletterPopup() {
  const isOpen = ref(false)
  const closed = useLocalStorage(STORAGE_KEY, false)

  function open() { isOpen.value = true }
  function close() {
    isOpen.value = false
    closed.value = true
  }

  onMounted(() => {
    if (!closed.value) {
      setTimeout(() => { isOpen.value = true }, DELAY_MS)
    }
  })

  return { isOpen, open, close }
}
```

`useLocalStorage` from @vueuse/core (already installed via @vueuse/nuxt) handles JSON serialization and cross-tab sync automatically.

---

## Layout Integration

```vue
<!-- app/layouts/default.vue -->
<script setup>
const { isOpen, close } = useNewsletterPopup()
</script>

<template>
  <div class="min-h-screen bg-white text-neutral-950">
    <AppHeader />
    <main><slot /></main>
    <AppFooter />
    <NewsletterPopup
      v-model="isOpen"
      @update:model-value="(v) => !v && close()"
      image-url="..."
    />
  </div>
</template>
```

---

## Visual Design

Aligned with `docs/ozero-homepage-visual-prompt.md`.

### Dimensions

| Breakpoint | Layout | Width | Height |
|---|---|---|---|
| Desktop (md+) | Left 55% / Right 45% | max 1000px | 680px |
| Mobile (<md) | Top image / Bottom form | full screen | max 100dvh, scrollable |

### Overlay

- `fixed inset-0 bg-black/50 z-50`
- Center: `flex items-center justify-center p-4`

### Left panel (media)

- `relative overflow-hidden` — flex basis 55%
- `<video autoplay muted loop playsinline>` or `<NuxtImg>` — `object-cover w-full h-full absolute inset-0`
- On mobile: fixed height `h-60` (240px)

### Right panel (form)

- White background, padding `px-10 py-12`
- Close button: top-right absolute, `w-9 h-9 rounded-full bg-neutral-100 hover:bg-neutral-200`
- Text stack:
  - Eyebrow: `"New here?"` — `text-xs uppercase tracking-[0.12em] text-neutral-400`
  - Subtitle: `"Stretch the possibilities"` — `text-sm text-neutral-500 mt-1`
  - Headline: `"Get 15% Off*"` — `text-4xl font-light tracking-tight text-neutral-900 mt-3`
- Email input: full width, `border-b border-neutral-300` (underline style), no box border
- Legal text: `text-xs text-neutral-400`, links `underline`
- Submit button: `w-full bg-neutral-900 text-white text-xs uppercase tracking-[0.12em] py-4 rounded-full`
- Footnote: `text-[10px] text-neutral-400 mt-4`

---

## Files to Create / Modify

| File | Action |
|---|---|
| `components/marketing/NewsletterPopup.vue` | **Create** |
| `composables/useNewsletterPopup.ts` | **Create** |
| `app/layouts/default.vue` | **Modify** — add popup + composable |

---

## Out of Scope

- Real newsletter API integration (placeholder handler only)
- "Re-show popup" trigger on page/button
- A/B testing variants
- Animation (Transition can be added later)
