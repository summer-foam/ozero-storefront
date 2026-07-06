import {
  CONSENT_COOKIE_MAX_AGE,
  CONSENT_COOKIE_NAME,
  CONSENT_VERSION,
} from '~~/config/consent'
import type {
  ConsentCategory,
  ConsentCategoryState,
  ConsentPreferencesInput,
  ConsentSource,
  CookieConsentState,
} from '~~/types/consent'

const EMPTY_CATEGORIES: ConsentCategoryState = {
  necessary: true,
  preferences: false,
  analytics: false,
  marketing: false,
}

const ALL_CATEGORIES: ConsentCategoryState = {
  necessary: true,
  preferences: true,
  analytics: true,
  marketing: true,
}

function cloneCategories(categories: ConsentCategoryState): ConsentCategoryState {
  return { ...categories, necessary: true }
}

function isValidConsentState(value: unknown): value is CookieConsentState {
  if (!value || typeof value !== 'object') return false
  const candidate = value as CookieConsentState
  return candidate.version === CONSENT_VERSION
    && typeof candidate.updatedAt === 'string'
    && typeof candidate.doNotSellOrShare === 'boolean'
    && !!candidate.categories
    && candidate.categories.necessary === true
    && typeof candidate.categories.preferences === 'boolean'
    && typeof candidate.categories.analytics === 'boolean'
    && typeof candidate.categories.marketing === 'boolean'
}

function getGlobalPrivacyControl() {
  if (!import.meta.client) return false
  return Boolean((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl)
}

function createConsentState(
  categories: ConsentCategoryState,
  source: ConsentSource,
  doNotSellOrShare = false,
): CookieConsentState {
  const shouldDisableMarketing = doNotSellOrShare || getGlobalPrivacyControl()
  return {
    version: CONSENT_VERSION,
    updatedAt: new Date().toISOString(),
    categories: {
      ...cloneCategories(categories),
      marketing: shouldDisableMarketing ? false : categories.marketing,
    },
    doNotSellOrShare: shouldDisableMarketing,
    source: getGlobalPrivacyControl() && shouldDisableMarketing ? 'gpc' : source,
  }
}

function notifyConsentUpdated(state: CookieConsentState | null) {
  if (!import.meta.client) return
  window.dispatchEvent(new CustomEvent('ozero:consent-updated', { detail: state }))
}

export function useCookieConsent() {
  const isPreferenceCenterOpen = useState('ozero-cookie-preference-center-open', () => false)
  const consent = useCookie<CookieConsentState | null>(CONSENT_COOKIE_NAME, {
    default: () => null,
    sameSite: 'lax',
    maxAge: CONSENT_COOKIE_MAX_AGE,
  })
  const consentState = useState<CookieConsentState | null>('ozero-cookie-consent-state', () => {
    return isValidConsentState(consent.value) ? consent.value : null
  })

  if (!consentState.value && isValidConsentState(consent.value)) {
    consentState.value = consent.value
  }

  const currentConsent = computed(() => {
    return isValidConsentState(consentState.value) ? consentState.value : null
  })

  const categories = computed<ConsentCategoryState>(() => {
    return currentConsent.value?.categories ?? EMPTY_CATEGORIES
  })

  const doNotSellOrShare = computed(() => {
    return currentConsent.value?.doNotSellOrShare ?? getGlobalPrivacyControl()
  })

  const needsConsentBanner = computed(() => !currentConsent.value)

  function setConsent(state: CookieConsentState) {
    consentState.value = state
    consent.value = state
    notifyConsentUpdated(state)
  }

  function acceptAll() {
    setConsent(createConsentState(ALL_CATEGORIES, 'banner'))
    isPreferenceCenterOpen.value = false
  }

  function rejectNonEssential() {
    setConsent(createConsentState(EMPTY_CATEGORIES, 'banner', getGlobalPrivacyControl()))
    isPreferenceCenterOpen.value = false
  }

  function savePreferences(input: ConsentPreferencesInput) {
    const nextDoNotSellOrShare = Boolean(input.doNotSellOrShare) || getGlobalPrivacyControl()
    setConsent(createConsentState({
      necessary: true,
      preferences: input.preferences,
      analytics: input.analytics,
      marketing: nextDoNotSellOrShare ? false : input.marketing,
    }, 'preference_center', nextDoNotSellOrShare))
    isPreferenceCenterOpen.value = false
  }

  function openPreferenceCenter() {
    isPreferenceCenterOpen.value = true
  }

  function closePreferenceCenter() {
    isPreferenceCenterOpen.value = false
  }

  function hasConsent(category: ConsentCategory) {
    if (category === 'necessary') return true
    return Boolean(categories.value[category])
  }

  function allowsMarketing() {
    return hasConsent('marketing') && !doNotSellOrShare.value
  }

  return {
    consent,
    currentConsent,
    categories,
    doNotSellOrShare,
    needsConsentBanner,
    isPreferenceCenterOpen,
    acceptAll,
    rejectNonEssential,
    savePreferences,
    openPreferenceCenter,
    closePreferenceCenter,
    hasConsent,
    allowsMarketing,
  }
}
