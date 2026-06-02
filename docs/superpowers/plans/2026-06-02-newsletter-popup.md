# Newsletter Popup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement a first-visit newsletter popup with auto-show logic, two-column layout, email form, and reusable component architecture.

**Architecture:** A composable (`useNewsletterPopup`) owns the auto-show logic and localStorage persistence; a dumb `NewsletterPopup` component accepts v-model and media props and renders the overlay. The default layout mounts the popup globally. Pages can reuse the component directly with their own open state.

**Tech Stack:** Nuxt 4, Vue 3 Composition API, TypeScript, Tailwind v4, @nuxt/ui (UButton / UIcon), @vueuse/nuxt (useLocalStorage, useEventListener auto-imported), NuxtImg for images.

**Quality gate:** `pnpm build:dev` (no test suite exists yet — build is the current verification standard per CLAUDE.md).

---

## File Map

| File | Action | Responsibility |
|---|---|---|
| `composables/useNewsletterPopup.ts` | **Create** | Auto-show timer, localStorage persistence, open/close API |
| `components/marketing/NewsletterPopup.vue` | **Create** | Overlay render, two-column layout, media panel, email form |
| `app/layouts/default.vue` | **Modify** | Mount popup globally via composable |

---

## Task 1: Create the `useNewsletterPopup` composable

**Files:**
- Create: `composables/useNewsletterPopup.ts`

- [ ] **Step 1.1 — Create the file**

Create `composables/useNewsletterPopup.ts` with this exact content:

```ts
const STORAGE_KEY = 'newsletter_popup_closed'
const DELAY_MS = 2000

export function useNewsletterPopup() {
  const isOpen = ref(false)
  // useLocalStorage is auto-imported via @vueuse/nuxt
  const dismissed = useLocalStorage(STORAGE_KEY, false)

  function open() {
    isOpen.value = true
  }

  function close() {
    isOpen.value = false
    dismissed.value = true
  }

  onMounted(() => {
    if (!dismissed.value) {
      setTimeout(() => {
        isOpen.value = true
      }, DELAY_MS)
    }
  })

  return { isOpen, open, close }
}
```

> `ref`, `onMounted` are Nuxt auto-imports. `useLocalStorage` is auto-imported via `@vueuse/nuxt`.
> `dismissed.value = true` persists across tabs and page refreshes automatically.

- [ ] **Step 1.2 — Verify build**

```bash
pnpm build:dev
```

Expected: build completes without errors. (The composable is not yet consumed so it's just a declaration check.)

- [ ] **Step 1.3 — Commit**

```bash
git add composables/useNewsletterPopup.ts
git commit -m "feat: add useNewsletterPopup composable with localStorage persistence"
```

---

## Task 2: Create `NewsletterPopup.vue` component

**Files:**
- Create: `components/marketing/NewsletterPopup.vue`

- [ ] **Step 2.1 — Create the component file**

Create `components/marketing/NewsletterPopup.vue` with this exact content:

```vue
<template>
  <Teleport to="body">
    <Transition
      enter-active-class="transition-opacity duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-300"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="modelValue"
        class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="newsletter-title"
      >
        <!-- Dialog panel -->
        <div class="relative flex w-full max-w-[1000px] flex-col overflow-hidden bg-white md:h-[680px] md:flex-row">

          <!-- Left: media panel -->
          <div class="relative h-60 shrink-0 md:h-auto md:flex-[0_0_55%]">
            <video
              v-if="videoUrl"
              :src="videoUrl"
              autoplay
              muted
              loop
              playsinline
              class="absolute inset-0 h-full w-full object-cover"
            />
            <NuxtImg
              v-else-if="imageUrl"
              :src="imageUrl"
              alt=""
              aria-hidden="true"
              class="absolute inset-0 h-full w-full object-cover"
            />
            <div
              v-else
              class="absolute inset-0 bg-gradient-to-br from-neutral-200 to-neutral-300"
            />
          </div>

          <!-- Right: form panel -->
          <div class="relative flex flex-1 flex-col justify-center overflow-y-auto px-10 py-12">

            <!-- Close button: plain button + UIcon avoids Nuxt UI override complexity -->
            <button
              type="button"
              class="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-neutral-100 transition-colors hover:bg-neutral-200"
              aria-label="Close newsletter popup"
              @click="handleClose"
            >
              <UIcon name="i-lucide-x" class="h-4 w-4 text-neutral-500" />
            </button>

            <!-- Success state -->
            <div v-if="submitted" class="py-8 text-center">
              <p class="text-sm text-neutral-600 tracking-wide">Thanks for signing up.</p>
            </div>

            <!-- Default state -->
            <template v-else>
              <p class="text-xs uppercase tracking-[0.12em] text-neutral-400">New here?</p>
              <p class="mt-1 text-sm text-neutral-500">Stretch the possibilities</p>
              <h2
                id="newsletter-title"
                class="mt-3 text-4xl font-light tracking-tight text-neutral-900"
              >
                Get 15% Off*
              </h2>

              <form class="mt-8" @submit.prevent="onSubmit">
                <!-- Email input — underline style -->
                <div class="border-b border-neutral-300 pb-1 focus-within:border-neutral-900 transition-colors">
                  <input
                    v-model="email"
                    type="email"
                    placeholder="Email address"
                    autocomplete="email"
                    class="w-full bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 outline-none"
                  />
                </div>
                <p v-if="emailError" class="mt-1 text-xs text-red-500">{{ emailError }}</p>

                <p class="mt-4 text-xs leading-relaxed text-neutral-400">
                  By signing up, you agree to our
                  <NuxtLink to="/policies/terms-of-use" class="underline hover:text-neutral-600 transition-colors" @click="handleClose">Terms of Use</NuxtLink>
                  and
                  <NuxtLink to="/policies/privacy-policy" class="underline hover:text-neutral-600 transition-colors" @click="handleClose">Privacy Policy</NuxtLink>.
                </p>

                <button
                  type="submit"
                  :disabled="submitting"
                  class="mt-5 w-full rounded-full bg-neutral-900 py-4 text-xs uppercase tracking-[0.12em] text-white transition-opacity hover:opacity-80 disabled:opacity-50"
                >
                  Email Me 15% Off
                </button>
              </form>

              <p class="mt-5 text-[10px] leading-relaxed text-neutral-400">
                *Discount is valid online for 14 days. Additional terms and conditions apply.
              </p>
            </template>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean
  imageUrl?: string
  videoUrl?: string
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
}>()

const email = ref('')
const emailError = ref('')
const submitted = ref(false)
const submitting = ref(false)

function handleClose() {
  emit('update:modelValue', false)
}

function validateEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

async function onSubmit() {
  emailError.value = ''

  if (!email.value.trim()) {
    emailError.value = 'Please enter your email address.'
    return
  }
  if (!validateEmail(email.value)) {
    emailError.value = 'Please enter a valid email address.'
    return
  }

  submitting.value = true
  try {
    // Placeholder: replace with real API call when backend is ready
    await new Promise(resolve => setTimeout(resolve, 500))
    submitted.value = true
  }
  finally {
    submitting.value = false
  }
}

// Body scroll lock
watch(() => props.modelValue, (open) => {
  if (import.meta.client) {
    document.body.style.overflow = open ? 'hidden' : ''
  }
}, { immediate: true })

// ESC key closes the popup — useEventListener is auto-imported via @vueuse/nuxt
useEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key === 'Escape' && props.modelValue) {
    handleClose()
  }
})

// Restore scroll on component unmount in case popup is destroyed while open
onUnmounted(() => {
  if (import.meta.client) {
    document.body.style.overflow = ''
  }
})
</script>
```

- [ ] **Step 2.2 — Verify build**

```bash
pnpm build:dev
```

Expected: build completes without errors. The component is declared but not yet used.

- [ ] **Step 2.3 — Commit**

```bash
git add components/marketing/NewsletterPopup.vue
git commit -m "feat: add NewsletterPopup component with two-column layout and email form"
```

---

## Task 3: Wire popup into the default layout

**Files:**
- Modify: `app/layouts/default.vue`

- [ ] **Step 3.1 — Update `app/layouts/default.vue`**

Replace the entire file content with:

```vue
<template>
  <div class="min-h-screen bg-white text-neutral-950">
    <AppHeader />
    <main>
      <slot />
    </main>
    <AppFooter />
    <NewsletterPopup
      :model-value="isOpen"
      image-url="https://images.unsplash.com/photo-1480358074177-c2f76f7e00d3?w=1200&q=80&fit=crop&auto=format"
      @update:model-value="(v: boolean) => { if (!v) close() }"
    />
  </div>
</template>

<script setup lang="ts">
const { isOpen, close } = useNewsletterPopup()
</script>
```

> `useNewsletterPopup` is auto-imported from `composables/` per nuxt.config.ts.
> `NewsletterPopup` is auto-imported from `components/` per nuxt.config.ts.
> The `@update:model-value` handler calls `close()` (not just updating the ref) so that localStorage is written when the user dismisses.

- [ ] **Step 3.2 — Verify build**

```bash
pnpm build:dev
```

Expected: build completes without errors.

- [ ] **Step 3.3 — Commit**

```bash
git add app/layouts/default.vue
git commit -m "feat: mount NewsletterPopup globally in default layout"
```

---

## Task 4: Manual smoke test

Start the dev server and verify the popup behaves correctly end-to-end.

- [ ] **Step 4.1 — Start dev server**

```bash
pnpm dev
```

Open `http://localhost:3000`.

- [ ] **Step 4.2 — Verify auto-show**

Wait ~2 seconds after page load. Popup should appear with:
- Semi-transparent black overlay
- Left panel showing the Unsplash image (object-cover)
- Right panel with "New here?" / "Get 15% Off*" copy
- Close button (X) top-right of the form panel

- [ ] **Step 4.3 — Verify close behaviors**

1. Click X → popup closes
2. Reload page → popup does **not** appear (localStorage key `newsletter_popup_closed = true`)
3. Clear localStorage in DevTools → reload → popup reappears after 2s
4. Open popup → press ESC → popup closes
5. Click the dark overlay → popup does **not** close (intentional)

- [ ] **Step 4.4 — Verify form validation**

1. Submit with empty email → error "Please enter your email address."
2. Submit with `notanemail` → error "Please enter a valid email address."
3. Submit with `test@example.com` → "Thanks for signing up." message appears

- [ ] **Step 4.5 — Verify responsive layout**

In DevTools, switch to mobile viewport (< 768px):
- Image/media panel is on top (240px height)
- Form panel is below
- Content scrolls if viewport is short

- [ ] **Step 4.6 — Commit final verification**

```bash
git add -A
git commit -m "chore: verify newsletter popup smoke test passes"
```

---

## Reuse Reference (for future "New to Here" page)

When building a page that always shows the popup (e.g., `/new-to-here`), skip the composable and control the state directly:

```vue
<script setup lang="ts">
const show = ref(true)
</script>

<template>
  <NewsletterPopup
    v-model="show"
    image-url="/image/new-to-here-hero.jpg"
  />
</template>
```

The popup component has no auto-popup logic of its own — all auto-show behavior lives in the composable.
