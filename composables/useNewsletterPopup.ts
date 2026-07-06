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
  const { allowsMarketing } = useCookieConsent()
  let delayTimer: number | null = null
  let seenInMemory = false
  let closedUntilInMemory = 0
  let subscribedInMemory = false

  function getPagePath() {
    return route.fullPath || route.path || '/'
  }

  function canUseMarketingStorage() {
    return import.meta.client && allowsMarketing()
  }

  function safeLocalStorageGet(key: string) {
    try {
      return canUseMarketingStorage() ? localStorage.getItem(key) : null
    }
    catch {
      return null
    }
  }

  function safeLocalStorageSet(key: string, value: string) {
    if (!canUseMarketingStorage()) return
    try {
      localStorage.setItem(key, value)
    }
    catch {
      // Storage unavailable — keep the popup functional without persistence.
    }
  }

  function safeSessionStorageGet(key: string) {
    try {
      return canUseMarketingStorage() ? sessionStorage.getItem(key) : null
    }
    catch {
      return null
    }
  }

  function safeSessionStorageSet(key: string, value: string) {
    if (!canUseMarketingStorage()) return
    try {
      sessionStorage.setItem(key, value)
    }
    catch {
      // Storage unavailable — keep the popup functional without persistence.
    }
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
    return subscribedInMemory || safeLocalStorageGet(SUBSCRIBED_KEY) === 'true'
  }

  function hasSeenThisSession() {
    return seenInMemory || safeSessionStorageGet(SEEN_SESSION_KEY) === 'true'
  }

  function isInCloseCooldown() {
    const persistedClosedUntil = Number(safeLocalStorageGet(CLOSED_UNTIL_KEY) || 0)
    const closedUntil = Math.max(closedUntilInMemory, persistedClosedUntil)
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
    seenInMemory = true
    safeSessionStorageSet(SEEN_SESSION_KEY, 'true')
    track('newsletter_popup_view', analyticsPayload(nextTrigger))
  }

  function close() {
    if (!isOpen.value) return

    const activeTrigger = trigger.value
    isOpen.value = false
    closedUntilInMemory = Date.now() + CLOSE_COOLDOWN_MS
    safeLocalStorageSet(CLOSED_UNTIL_KEY, String(closedUntilInMemory))
    track('newsletter_popup_close', analyticsPayload(activeTrigger))
  }

  function markSubscribed() {
    subscribedInMemory = true
    safeLocalStorageSet(SUBSCRIBED_KEY, 'true')
  }

  function markCouponCopied() {
    safeLocalStorageSet(COUPON_COPIED_KEY, 'true')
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

  return {
    isOpen,
    trigger,
    open,
    close,
    markSubscribed,
    markCouponCopied,
  }
}
