# AnnouncementBar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a site-wide, dismissible, rotating announcement bar above the header, sourced from `GET /api/Home/GetBroadcasts` through the standard adapter/mock layers.

**Architecture:** `layout → composable → services/api → services/adapters → types → component`. The bar lives in `app/layouts/default.vue` above `<AppHeader/>`, in normal document flow (scrolls away; header stays sticky). `AnnouncementBar.vue` consumes the `useAnnouncementBar` composable for data + carousel + content-hash dismiss memory. A mock fixture serves data when `config.public.useMock` is on.

**Tech Stack:** Nuxt 4, Vue 3 `<script setup>`, `@nuxt/ui` (`UButton`), `@nuxt/image` (`NuxtImg`), Vitest. Auto-imports per `nuxt.config.ts` (`../components`, `../composables`, `../services/api`, `../services/adapters`, `../types`).

**Spec:** `docs/superpowers/specs/2026-06-16-announcement-bar-design.md`

---

## File Structure

- Create `types/announcement.ts` — stable `Announcement` / `AnnouncementCta` interfaces.
- Create `services/adapters/announcement.adapter.ts` — `RawBroadcast` → `Announcement`, with filtering.
- Create `test/unit/adapters/announcement.adapter.test.ts` — adapter unit tests.
- Create `services/api/announcement.ts` — `getBroadcasts()` with mock toggle.
- Create `services/mocks/announcements.fixture.json` — 3 mock items.
- Create `composables/useAnnouncementBar.ts` — fetch + carousel + dismiss memory.
- Create `components/layout/AnnouncementBar.vue` — presentation.
- Modify `app/layouts/default.vue` — mount `<AnnouncementBar/>` above `<AppHeader/>`.

---

## Task 1: Types + adapter (TDD)

**Files:**
- Create: `types/announcement.ts`
- Create: `services/adapters/announcement.adapter.ts`
- Test: `test/unit/adapters/announcement.adapter.test.ts`

- [ ] **Step 1: Write the stable types**

Create `types/announcement.ts`:

```ts
export interface AnnouncementCta {
  to: string
  external: boolean
}

export interface Announcement {
  id: string
  text: string
  subText: string
  textColor: string
  cta: AnnouncementCta | null
}
```

- [ ] **Step 2: Write the failing adapter test**

Create `test/unit/adapters/announcement.adapter.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { mapAnnouncement, mapAnnouncements } from '../../../services/adapters/announcement.adapter'

describe('mapAnnouncement', () => {
  it('maps a broadcast to the announcement shape with an internal CTA', () => {
    const a = mapAnnouncement(
      {
        title: '🎉 Free shipping over HKD 600',
        subText: 'Ends Sunday',
        mainTextColor: '#fff',
        linkUrl: '/collections/sale',
        positionKey: 'Top',
      },
      0,
    )
    expect(a).toEqual({
      id: 'announcement-0',
      text: '🎉 Free shipping over HKD 600',
      subText: 'Ends Sunday',
      textColor: '#fff',
      cta: { to: '/collections/sale', external: false },
    })
  })

  it('falls back to mainText when title is empty and flags external http links', () => {
    const a = mapAnnouncement(
      { title: '', mainText: 'Read our story', linkUrl: 'https://blog.ozero.com/x' },
      2,
    )
    expect(a.text).toBe('Read our story')
    expect(a.cta).toEqual({ to: 'https://blog.ozero.com/x', external: true })
  })

  it('yields a null CTA when there is no link', () => {
    expect(mapAnnouncement({ title: 'Just info' }, 0).cta).toBeNull()
  })
})

describe('mapAnnouncements', () => {
  it('drops empty-text and non-Top items', () => {
    const result = mapAnnouncements([
      { title: 'Keep me', positionKey: 'Top' },
      { title: '', mainText: '', positionKey: 'Top' },
      { title: 'Wrong position', positionKey: 'Footer' },
      { title: 'No position key defaults to keep' },
    ])
    expect(result.map((a) => a.text)).toEqual(['Keep me', 'No position key defaults to keep'])
  })

  it('returns an empty array for undefined input', () => {
    expect(mapAnnouncements(undefined)).toEqual([])
  })
})
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm test -- announcement.adapter`
Expected: FAIL — `mapAnnouncement`/`mapAnnouncements` not found.

- [ ] **Step 4: Write the adapter**

Create `services/adapters/announcement.adapter.ts`:

```ts
import type { Announcement, AnnouncementCta } from '~~/types/announcement'

export interface RawBroadcast {
  title?: string
  image?: string
  mainText?: string
  subText?: string
  mainTextColor?: string
  subTextColor?: string
  // TODO: `linkType` is an undocumented numeric enum from the backend. We derive
  // external-ness from the URL for now; honour `linkType` once the enum is confirmed.
  linkType?: number
  linkUrl?: string
  pageKey?: string
  positionKey?: string
}

function toCta(linkUrl?: string): AnnouncementCta | null {
  const to = String(linkUrl ?? '').trim()
  if (!to) return null
  return { to, external: /^https?:\/\//i.test(to) }
}

export function mapAnnouncement(raw: RawBroadcast, index: number): Announcement {
  return {
    id: `announcement-${index}`,
    text: String(raw.title || raw.mainText || ''),
    subText: String(raw.subText ?? ''),
    textColor: String(raw.mainTextColor ?? ''),
    cta: toCta(raw.linkUrl),
  }
}

export function mapAnnouncements(raw?: RawBroadcast[]): Announcement[] {
  return (raw ?? [])
    // Only top-positioned items belong in the header bar; missing positionKey is kept.
    .filter((item) => item.positionKey == null || item.positionKey === 'Top')
    .map(mapAnnouncement)
    .filter((a) => a.text.length > 0)
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `pnpm test -- announcement.adapter`
Expected: PASS (all 5 cases).

- [ ] **Step 6: Commit**

```bash
git add types/announcement.ts services/adapters/announcement.adapter.ts test/unit/adapters/announcement.adapter.test.ts
git commit -m "feat(announcement-bar): add Announcement type and broadcast adapter"
```

---

## Task 2: API wrapper + mock fixture

**Files:**
- Create: `services/mocks/announcements.fixture.json`
- Create: `services/api/announcement.ts`

- [ ] **Step 1: Create the mock fixture**

Create `services/mocks/announcements.fixture.json`:

```json
[
  {
    "title": "🚚 Free shipping on orders over HKD 600",
    "image": "",
    "mainText": "",
    "subText": "",
    "mainTextColor": "",
    "subTextColor": "",
    "linkType": 1,
    "linkUrl": "/collections/sale",
    "pageKey": "Global",
    "positionKey": "Top"
  },
  {
    "title": "🎉 Post on socials, unlock exclusive discounts",
    "image": "",
    "mainText": "",
    "subText": "",
    "mainTextColor": "",
    "subTextColor": "",
    "linkType": 1,
    "linkUrl": "/blog",
    "pageKey": "Global",
    "positionKey": "Top"
  },
  {
    "title": "↩️ Free 30-day returns, no questions asked",
    "image": "",
    "mainText": "",
    "subText": "",
    "mainTextColor": "",
    "subTextColor": "",
    "linkType": 1,
    "linkUrl": "",
    "pageKey": "Global",
    "positionKey": "Top"
  }
]
```

- [ ] **Step 2: Create the API wrapper**

Create `services/api/announcement.ts` (mirrors `services/api/home.ts`; `config.public.apiBase` already includes `/api`, so the path is `/Home/GetBroadcasts`):

```ts
import type { RawBroadcast } from '~~/services/adapters/announcement.adapter'
import announcementsFixture from '~~/services/mocks/announcements.fixture.json'

export async function getBroadcasts(): Promise<RawBroadcast[]> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=true to use the real endpoint).
  if (config.public.useMock) return announcementsFixture as unknown as RawBroadcast[]
  // TODO: GetBroadcasts is flagged Bearer-required in Apifox, but Home endpoints
  // verify anonymous live (docs/api-availability.md). Add token injection if it 401s.
  return createApiClient()('/Home/GetBroadcasts') as unknown as Promise<RawBroadcast[]>
}
```

- [ ] **Step 3: Run the test suite to verify nothing broke**

Run: `pnpm test`
Expected: PASS (existing suites + Task 1 adapter tests).

- [ ] **Step 4: Commit**

```bash
git add services/mocks/announcements.fixture.json services/api/announcement.ts
git commit -m "feat(announcement-bar): add broadcasts API wrapper and mock fixture"
```

---

## Task 3: Composable (fetch + carousel + dismiss memory)

**Files:**
- Create: `composables/useAnnouncementBar.ts`

- [ ] **Step 1: Write the composable**

Create `composables/useAnnouncementBar.ts`:

```ts
import type { Announcement } from '~~/types/announcement'

const DISMISS_KEY = 'ozero:announcement-dismissed'
const ROTATE_MS = 5000

// djb2 — small, stable content fingerprint so a new batch of announcements
// re-shows the bar even after a prior dismissal.
function hashItems(items: Announcement[]): string {
  const source = items.map((a) => `${a.text}|${a.cta?.to ?? ''}`).join('~')
  let hash = 5381
  for (let i = 0; i < source.length; i++) {
    hash = ((hash << 5) + hash + source.charCodeAt(i)) | 0
  }
  return String(hash >>> 0)
}

export function useAnnouncementBar() {
  const { data, pending } = useAsyncData('announcement-bar', async () => {
    const raw = await getBroadcasts()
    return mapAnnouncements(raw)
  })

  const items = computed<Announcement[]>(() => data.value ?? [])
  const visible = ref(true)
  const current = ref(0)

  let timer: ReturnType<typeof setInterval> | null = null
  let paused = false

  function stop() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function start() {
    stop()
    if (items.value.length <= 1) return
    timer = setInterval(() => {
      if (!paused) current.value = (current.value + 1) % items.value.length
    }, ROTATE_MS)
  }

  function pause() {
    paused = true
  }

  function resume() {
    paused = false
  }

  function dismiss() {
    visible.value = false
    stop()
    if (import.meta.client) {
      try {
        localStorage.setItem(DISMISS_KEY, hashItems(items.value))
      } catch {
        // localStorage unavailable (private mode) — bar simply re-shows next load.
      }
    }
  }

  onMounted(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === hashItems(items.value)) {
        visible.value = false
        return
      }
    } catch {
      // ignore storage errors; default to showing the bar
    }
    start()
  })

  onBeforeUnmount(stop)

  return { items, current, visible, pending, dismiss, pause, resume }
}
```

- [ ] **Step 2: Type-check via build**

Run: `pnpm build:dev`
Expected: builds without TypeScript errors. (Composable is auto-imported; `getBroadcasts`/`mapAnnouncements` resolve via auto-import paths.)

- [ ] **Step 3: Commit**

```bash
git add composables/useAnnouncementBar.ts
git commit -m "feat(announcement-bar): add useAnnouncementBar composable with carousel and content-hash dismiss"
```

---

## Task 4: Component

**Files:**
- Create: `components/layout/AnnouncementBar.vue`

- [ ] **Step 1: Write the component**

Create `components/layout/AnnouncementBar.vue`:

```vue
<template>
  <div
    v-if="visible && items.length"
    class="bg-neutral-950 text-white"
    role="region"
    aria-label="Site announcements"
    @mouseenter="pause"
    @mouseleave="resume"
  >
    <div class="container relative flex h-9 items-center justify-center">
      <Transition name="ab-fade" mode="out-in">
        <component
          :is="active.cta ? (active.cta.external ? 'a' : resolveLink) : 'span'"
          :key="active.id"
          v-bind="linkProps(active)"
          class="text-center text-xs tracking-[0.08em]"
          :style="active.textColor ? { color: active.textColor } : undefined"
        >
          {{ active.text }}<template v-if="active.subText"> — {{ active.subText }}</template>
        </component>
      </Transition>

      <UButton
        icon="i-lucide-x"
        variant="ghost"
        size="xs"
        aria-label="Dismiss announcement"
        class="absolute right-0 !text-white hover:!bg-white/10"
        @click="dismiss"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { resolveComponent } from 'vue'
import type { Announcement } from '~~/types/announcement'

const { items, current, visible, dismiss, pause, resume } = useAnnouncementBar()

const resolveLink = resolveComponent('NuxtLink')

const active = computed<Announcement>(
  () => items.value[current.value] ?? items.value[0] ?? { id: 'empty', text: '', subText: '', textColor: '', cta: null },
)

function linkProps(item: Announcement) {
  if (!item.cta) return {}
  return item.cta.external
    ? { href: item.cta.to, target: '_blank', rel: 'noopener', class: 'underline-offset-2 hover:underline' }
    : { to: item.cta.to, class: 'underline-offset-2 hover:underline' }
}
</script>

<style scoped>
.ab-fade-enter-active,
.ab-fade-leave-active {
  transition: opacity 0.4s ease;
}
.ab-fade-enter-from,
.ab-fade-leave-to {
  opacity: 0;
}
</style>
```

- [ ] **Step 2: Build to verify it compiles**

Run: `pnpm build:dev`
Expected: builds without errors.

- [ ] **Step 3: Commit**

```bash
git add components/layout/AnnouncementBar.vue
git commit -m "feat(announcement-bar): add AnnouncementBar presentation component"
```

---

## Task 5: Layout integration + manual verification

**Files:**
- Modify: `app/layouts/default.vue`

- [ ] **Step 1: Mount the bar above the header**

In `app/layouts/default.vue`, add `<AnnouncementBar />` as the first child of the root `<div>`, above `<AppHeader />`:

```vue
<template>
  <div class="min-h-screen bg-white text-neutral-950">
    <AnnouncementBar />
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
```

(Leave the `<script setup>` block unchanged.)

- [ ] **Step 2: Run the full test suite**

Run: `pnpm test`
Expected: PASS.

- [ ] **Step 3: Build gate**

Run: `pnpm build:dev`
Expected: builds without errors.

- [ ] **Step 4: Manual verification**

Run: `pnpm dev`, open the homepage, and confirm:
- Bar shows above the header with the 3 mock items rotating ~every 5s (fade).
- Hovering the bar pauses rotation; leaving resumes.
- The first item links to `/collections/sale` (internal nav); the third has no link.
- Clicking ✕ hides the bar; reloading keeps it hidden (same content hash).
- Editing a `title` in `services/mocks/announcements.fixture.json` and reloading re-shows the bar (hash changed).
- Scrolling down: the bar scrolls away while the header stays sticky at the top.
- The bar does **not** appear on the checkout page (checkout layout).

- [ ] **Step 5: Commit**

```bash
git add app/layouts/default.vue
git commit -m "feat(announcement-bar): mount AnnouncementBar above the site header"
```

---

## Self-Review notes

- **Spec coverage:** types (Task 1), adapter + filtering + CTA derivation (Task 1), API + mock toggle (Task 2), composable carousel + content-hash dismiss memory (Task 3), component presentation + a11y + CTA rendering (Task 4), `default`-layout-only integration + sticky behavior (Task 5), adapter unit tests (Task 1). All spec sections mapped.
- **Type consistency:** `Announcement`/`AnnouncementCta` field names (`id`, `text`, `subText`, `textColor`, `cta.to`, `cta.external`) are identical across types, adapter, composable, and component. `getBroadcasts`/`mapAnnouncements`/`mapAnnouncement` names match across api/adapter/composable. `useAnnouncementBar` return keys (`items`, `current`, `visible`, `pending`, `dismiss`, `pause`, `resume`) match the component's destructure.
- **No placeholders:** every code/command step is concrete. Backend-uncertainty TODOs (`linkType`, Bearer auth, mock removal) are intentional in-code markers per project convention, not plan gaps.
