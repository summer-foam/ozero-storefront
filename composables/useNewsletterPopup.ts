import { newsletterOffer } from '~~/config/newsletter-offer'
import { useVisitorStore } from '~~/stores/visitor'
import type { NewsletterAnalyticsPayload, NewsletterPopupTrigger } from '~~/types/newsletter'

const CLOSED_UNTIL_KEY = 'newsletter_popup_closed_until'
const SUBSCRIBED_KEY = 'newsletter_popup_subscribed'
const SEEN_SESSION_KEY = 'newsletter_popup_seen_session'
const COUPON_COPIED_KEY = 'newsletter_coupon_copied'
const DELAY_MS = 8000
const CLOSE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000
const DESKTOP_MIN_WIDTH = 1024

export function useNewsletterPopup() {
  const isOpen = ref(false)
  const trigger = ref<NewsletterPopupTrigger | null>(null)
  const route = useRoute()
  const { track } = useAnalytics()
  let delayTimer: ReturnType<typeof window.setTimeout> | null = null

  function getPagePath() {
    return route.fullPath || route.path || '/'
  }

  function getVisitorId() {
    try {
      return useVisitorStore().id || undefined
    }
    catch {
      return undefined
    }
  }

  function analyticsPayload(activeTrigger: NewsletterPopupTrigger | null): NewsletterAnalyticsPayload {
    const visitorId = getVisitorId()
    return {
      trigger: activeTrigger,
      offerCode: newsletterOffer.code,
      offerLabel: newsletterOffer.label,
      pagePath: getPagePath(),
      ...(visitorId ? { visitorId } : {}),
    }
  }

  function isBlockedRoute() {
    const path = route.path || ''
    return path === '/checkout' || path.startsWith('/checkout/') || path === '/payment' || path.startsWith('/payment/')
  }

  function isSubscribed() {
    return import.meta.client && localStorage.getItem(SUBSCRIBED_KEY) === 'true'
  }

  function hasSeenThisSession() {
    return import.meta.client && sessionStorage.getItem(SEEN_SESSION_KEY) === 'true'
  }

  function isInCloseCooldown() {
    if (!import.meta.client) return false
    const closedUntil = Number(localStorage.getItem(CLOSED_UNTIL_KEY) || 0)
    return Number.isFinite(closedUntil) && closedUntil > Date.now()
  }

  function hasOverlayConflict() {
    try {
      const ui = useUiStore()
      const cart = useCartStore()
      return ui.isSearchOpen || cart.isOpen
    }
    catch {
      return false
    }
  }

  function canAutoOpen() {
    return !isBlockedRoute()
      && !isSubscribed()
      && !hasSeenThisSession()
      && !isInCloseCooldown()
      && !hasOverlayConflict()
  }

  function open(nextTrigger: NewsletterPopupTrigger = 'manual') {
    if (nextTrigger !== 'manual' && !canAutoOpen()) return
    if (isOpen.value) return

    trigger.value = nextTrigger
    isOpen.value = true
    if (import.meta.client) {
      sessionStorage.setItem(SEEN_SESSION_KEY, 'true')
    }
    track('newsletter_popup_view', analyticsPayload(nextTrigger))
  }

  function close() {
    if (!isOpen.value) return

    const activeTrigger = trigger.value
    isOpen.value = false
    if (import.meta.client) {
      localStorage.setItem(CLOSED_UNTIL_KEY, String(Date.now() + CLOSE_COOLDOWN_MS))
    }
    track('newsletter_popup_close', analyticsPayload(activeTrigger))
  }

  function markSubscribed() {
    if (!import.meta.client) return
    localStorage.setItem(SUBSCRIBED_KEY, 'true')
  }

  function markCouponCopied() {
    if (!import.meta.client) return
    localStorage.setItem(COUPON_COPIED_KEY, 'true')
  }

  function onExitIntent(event: MouseEvent) {
    if (window.innerWidth < DESKTOP_MIN_WIDTH) return
    if (event.clientY > 0) return
    open('exit_intent')
  }

  onMounted(() => {
    delayTimer = window.setTimeout(() => {
      open('delay')
    }, DELAY_MS)
    document.addEventListener('mouseleave', onExitIntent)
  })

  onUnmounted(() => {
    if (delayTimer) window.clearTimeout(delayTimer)
    document.removeEventListener('mouseleave', onExitIntent)
  })

  return { isOpen, trigger, open, close, markSubscribed, markCouponCopied }
}
