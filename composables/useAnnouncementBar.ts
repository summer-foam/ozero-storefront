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
