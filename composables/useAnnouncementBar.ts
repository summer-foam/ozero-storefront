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

/**
 * Data + behaviour for the site-wide announcement bar: fetches broadcasts,
 * rotates multiple items, and remembers dismissal by content hash.
 *
 * SSR renders the bar by default (`visible` starts `true`). On the client,
 * `onMounted` hides it if the stored dismissed-hash matches the current content.
 * This means a previously-dismissed bar briefly renders then hides on load — an
 * accepted trade-off to keep the data SSR-rendered; do not change the `true`
 * default without an SSR-readable dismissal store.
 */
export function useAnnouncementBar() {
  const storefront = useStorefrontMarket()
  const dismissalKey = computed(() => `${DISMISS_KEY}:${storefront.market.value.locale}`)
  const { data, pending } = useAsyncData(() => storefront.cacheKey('announcement-bar'), async () => {
    const raw = await getBroadcasts()
    return mapAnnouncements(raw)
  }, { watch: [storefront.market] })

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
    current.value = 0
    stop()
    if (import.meta.client) {
      try {
        localStorage.setItem(dismissalKey.value, hashItems(items.value))
      } catch {
        // localStorage unavailable (private mode) — bar simply re-shows next load.
      }
    }
  }

  onMounted(() => {
    try {
      if (localStorage.getItem(dismissalKey.value) === hashItems(items.value)) {
        visible.value = false
        return
      }
    } catch {
      // ignore storage errors; default to showing the bar
    }
    start()
  })

  // If items resolve after mount (client-only navigation), start rotation then.
  const stopWatch = watch(items, (list) => {
    if (visible.value && list.length > 1 && !timer) start()
  })

  onBeforeUnmount(() => {
    stop()
    stopWatch()
  })

  return { items, current, visible, pending, dismiss, pause, resume }
}
