import { toValue, type MaybeRefOrGetter } from 'vue'
import { isVipCampaignPath } from '~~/config/vip-campaign'
import { NEWSLETTER_PROMOTION_ENABLED, newsletterOffer } from '~~/config/newsletter-offer'
import type { NewsletterAnalyticsPayload, NewsletterOffer, NewsletterPopupTrigger } from '~~/types/newsletter'

const CLOSED_UNTIL_KEY = 'newsletter_popup_closed_until'
const SUBSCRIBED_KEY = 'newsletter_popup_subscribed'
const SEEN_SESSION_KEY = 'newsletter_popup_seen_session'
const COUPON_COPIED_KEY = 'newsletter_coupon_copied'
const DELAY_MS = 8000
const CLOSE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000
const DESKTOP_MIN_WIDTH = 1024

export function markNewsletterSubscribed() {
  if (!import.meta.client) return
  localStorage.setItem(SUBSCRIBED_KEY, 'true')
}

export function useNewsletterPopup(
  enabled: MaybeRefOrGetter<boolean> = NEWSLETTER_PROMOTION_ENABLED,
  offer: MaybeRefOrGetter<NewsletterOffer> = newsletterOffer,
) {
  const isEnabled = computed(() => Boolean(toValue(enabled)))
  const activeOffer = computed(() => toValue(offer))
  const isOpen = ref(false)
  const trigger = ref<NewsletterPopupTrigger | null>(null)
  const route = useRoute()
  const { track } = useAnalytics()
  const { $shopifyPrivacy } = useNuxtApp()
  let unsubscribePrivacy: (() => void) | undefined
  let delayTimer: number | null = null
  let listenersActive = false

  function analyticsPayload(activeTrigger: NewsletterPopupTrigger | null): NewsletterAnalyticsPayload {
    return {
      trigger: activeTrigger,
      offerCode: activeOffer.value.code,
      offerLabel: activeOffer.value.label,
    }
  }

  function isBlockedRoute() {
    const path = route.path || ''
    return isVipCampaignPath(path) || path === '/checkout' || path.startsWith('/checkout/') || path === '/payment' || path.startsWith('/payment/')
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
    return isEnabled.value
      && $shopifyPrivacy?.hasConsent() === true
      && !isBlockedRoute()
      && !isSubscribed()
      && !hasSeenThisSession()
      && !isInCloseCooldown()
      && !hasOverlayConflict()
  }

  function open(nextTrigger: NewsletterPopupTrigger = 'manual') {
    if (!isEnabled.value) return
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
    markNewsletterSubscribed()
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

  function scheduleAfterConsent() {
    if (delayTimer !== null || isOpen.value || !canAutoOpen()) return
    delayTimer = window.setTimeout(() => {
      delayTimer = null
      open('delay')
    }, DELAY_MS)
  }

  function teardownListeners() {
    unsubscribePrivacy?.()
    unsubscribePrivacy = undefined
    if (delayTimer) {
      window.clearTimeout(delayTimer)
      delayTimer = null
    }
    if (listenersActive && import.meta.client) {
      document.removeEventListener('mouseleave', onExitIntent)
    }
    listenersActive = false
  }

  function activateListeners() {
    if (listenersActive || !import.meta.client) return
    listenersActive = true
    // Give the consent banner priority over automatic promotional overlays.
    scheduleAfterConsent()
    unsubscribePrivacy = $shopifyPrivacy?.subscribe(scheduleAfterConsent)
    document.addEventListener('mouseleave', onExitIntent)
  }

  onMounted(() => {
    if (isEnabled.value) activateListeners()
    watch(isEnabled, (nextEnabled) => {
      if (nextEnabled) {
        activateListeners()
      }
      else {
        teardownListeners()
        isOpen.value = false
      }
    })
  })

  onUnmounted(() => {
    teardownListeners()
  })

  return { isOpen, trigger, open, close, markSubscribed, markCouponCopied }
}
