# AnnouncementBar — Design

**Date:** 2026-06-16
**Status:** Approved (pending implementation plan)

## Goal

A site-wide announcement bar above the header for promotional, shipping, and
discount messages. Supports multiple rotating items, dismiss with
frequency memory, and an optional CTA link per item. Sourced from the
`获取头部广播` (`GET /api/Home/GetBroadcasts`) endpoint via the standard
adapter layer, with an env-flagged mock fixture for review. Built so a
Phase-2 CMS swap only repoints the API wrapper.

## Decisions

| Topic | Decision |
|---|---|
| Dismiss / frequency memory | Content-hash: remember the dismissed batch; new content re-shows automatically |
| Carousel | Auto-rotate (~5s, fade), pause on hover; single item → no rotation/controls |
| Sticky behavior | Bar in normal document flow (scrolls away); header keeps `sticky top-0` |
| Scope | `default` layout only; `checkout` layout untouched |
| CTA link type | Derive external-ness from URL (`^https?://`); `linkType` deferred until enum confirmed |

## Data flow & files

Follows the existing `page → composable → api → adapter → types → component`
flow plus the env-flagged mock pattern from `services/api/home.ts`.

```
types/announcement.ts                        # Announcement, AnnouncementCta (stable type)
services/api/announcement.ts                 # getBroadcasts() — mock toggle + GET /api/Home/GetBroadcasts
services/adapters/announcement.adapter.ts    # RawBroadcast → Announcement
services/mocks/announcements.fixture.json    # mock data (3 items)
composables/useAnnouncementBar.ts            # fetch + carousel + dismiss/frequency memory
components/layout/AnnouncementBar.vue        # presentation
app/layouts/default.vue                      # <AnnouncementBar /> above <AppHeader />
```

## Types (`types/announcement.ts`)

```ts
export interface AnnouncementCta {
  to: string
  external: boolean
}

export interface Announcement {
  id: string                    // stable key (index-derived)
  text: string                  // raw.title, fallback raw.mainText
  subText: string
  textColor: string             // raw.mainTextColor ('' = inherit)
  cta: AnnouncementCta | null   // null when no link
}
```

## API + adapter + mock

- **`services/api/announcement.ts`** — `getBroadcasts()` mirrors `getHomeData()`:
  `if (config.public.useMock) return fixture; else createApiClient()('/Home/GetBroadcasts')`.
  Returns `RawBroadcast[]`. Leave a TODO at the mock short-circuit and at the
  Bearer-auth assumption (home endpoints verify anonymous per
  `docs/api-availability.md`).
- **`services/adapters/announcement.adapter.ts`** — `RawBroadcast` interface +
  `mapAnnouncement(raw, index)`:
  - `text = raw.title || raw.mainText`, `subText = raw.subText`,
    `textColor = raw.mainTextColor ?? ''`.
  - `cta`: `null` when `linkUrl` empty; otherwise
    `{ to: linkUrl, external: /^https?:\/\//.test(linkUrl) }`.
  - `linkType` (undocumented numeric) kept out of the stable type; TODO to honor
    it once the enum is confirmed.
  - A `mapAnnouncements(raw[])` helper filters out items with no `text` and keeps
    only `positionKey === 'Top'` (the API tags position).
- **`services/mocks/announcements.fixture.json`** — 3 promo/shipping/discount
  items so the carousel is visible in mock mode.

## Composable (`composables/useAnnouncementBar.ts`)

- `useAsyncData('announcement-bar', …)` → `getBroadcasts()` → `mapAnnouncements`.
- **Dismiss / frequency memory (content-hash):** djb2 hash over each item's
  `text` + `cta.to`. localStorage key `ozero:announcement-dismissed` stores the
  last-dismissed hash. `onMounted`: if stored hash === current hash → `visible =
  false`. `dismiss()` writes current hash and sets `visible = false`. Different
  content → different hash → re-shows automatically. SSR renders the bar;
  `onMounted` reconciles the dismissed state. A previously-dismissed bar thus
  briefly renders then hides on load (a small layout shift) — an accepted Phase-1
  trade-off to keep the content SSR-rendered. TODO: move dismissal state to an
  SSR-readable cookie (`useCookie`) to eliminate the flash entirely in Phase 2.
- **Carousel:** `current` index, ~5s `setInterval` (client only), fade
  transition. `pause()` / `resume()` for hover. Single item → no timer, no
  controls. Interval cleared on `onBeforeUnmount` and whenever `visible` becomes
  false.
- Returns `{ items, current, visible, pending, dismiss, pause, resume }`.

Note: the bar is layout-global (not tied to a page), so `AnnouncementBar.vue`
consumes this composable directly. This still honors "components depend on
composables, not on services/api or backend fields" — it is a deliberate,
documented exception to the page-level data flow.

## Component (`components/layout/AnnouncementBar.vue`)

- Renders nothing if `!visible` or `items.length === 0` (no empty bar).
- Thin centered bar: `bg-neutral-950 text-white`, `text-xs` tracking matching
  the `TrustBar` tone. Per-item `textColor` applied inline when non-empty.
- `<Transition>` fade between items. Text wrapped in `<NuxtLink>` (internal) or
  `<a target="_blank" rel="noopener">` (external) when `cta` present.
- Close button (`i-lucide-x`, `aria-label="Dismiss announcement"`) on the right
  → `dismiss()`. Hover → `pause()/resume()`. `role="region"` + `aria-label`.
- Normal document flow (not sticky).

## Layout integration

`app/layouts/default.vue`: add `<AnnouncementBar />` as the first child, above
`<AppHeader />`. `app/layouts/checkout.vue` untouched.

## Testing

Per `docs/testing-roadmap.md` (pure adapter/util layer):
`test/unit/adapters/announcement.adapter.test.ts` — field mapping, empty-item
and non-`Top` filtering, internal vs external CTA derivation, empty-array input.
Carousel/dismiss are client-behavioral and out of the pure-unit scope (manual /
Phase-2).

## CMS-ready note

The adapter is the single normalization point, so the Phase-2 CMS swap only
repoints `getBroadcasts()`. TODOs left at: the mock short-circuit, `linkType`
handling, and the `GetBroadcasts` Bearer-auth assumption.
