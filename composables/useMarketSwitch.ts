import {
  findEnabledStorefrontMarket,
  type EnabledStorefrontLocaleCode,
} from '~~/config/storefront-markets'
import { marketSwitchPath } from '~~/utils/market-path'

export interface MarketSwitchResult {
  status: 'switched' | 'unchanged' | 'navigation-failed' | 'cart-sync-failed' | 'busy' | 'invalid'
}

export interface MarketSwitchSelection {
  countryCode?: string
  locale?: string
}

export function useMarketSwitch() {
  const route = useRoute()
  const router = useRouter()
  const cart = useCartStore()
  const { locale } = useI18n()
  const storefront = useStorefrontMarket(locale)
  const switching = useState('storefront-market-switching', () => false)

  async function reconcile(countryCode: string): Promise<MarketSwitchResult> {
    try {
      return { status: await cart.ensureCurrentMarket(countryCode) ? 'switched' : 'cart-sync-failed' }
    }
    catch {
      return { status: 'cart-sync-failed' }
    }
  }

  function resolveTarget(target: unknown): { countryCode: string; locale: EnabledStorefrontLocaleCode } | null {
    if (typeof target === 'string') {
      const legacyMarket = findEnabledStorefrontMarket(target)
      if (legacyMarket) {
        return { countryCode: legacyMarket.countryCode, locale: legacyMarket.locale }
      }
      const upper = target.trim().toUpperCase()
      if (/^[A-Z]{2}$/.test(upper) && storefront.allowedCountryCodes.value.has(upper)) {
        return { countryCode: upper, locale: storefront.locale.value }
      }
      return null
    }

    if (!target || typeof target !== 'object' || Array.isArray(target)) return null
    const selection = target as MarketSwitchSelection
    const localeMarket = selection.locale !== undefined
      ? findEnabledStorefrontMarket(selection.locale)
      : findEnabledStorefrontMarket(locale.value)
    if (!localeMarket) return null

    const nextCountry = selection.countryCode !== undefined
      ? String(selection.countryCode).trim().toUpperCase()
      : storefront.countryCode.value
    if (!/^[A-Z]{2}$/.test(nextCountry) || !storefront.allowedCountryCodes.value.has(nextCountry)) {
      return null
    }

    return {
      countryCode: nextCountry,
      locale: localeMarket.locale,
    }
  }

  async function switchMarket(target: unknown): Promise<MarketSwitchResult> {
    if (switching.value || cart.checkoutPending) return { status: 'busy' }
    const next = resolveTarget(target)
    if (!next) return { status: 'invalid' }

    const currentLocale = locale.value
    const currentCountry = storefront.countryCode.value
    if (next.locale === currentLocale && next.countryCode === currentCountry) {
      return { status: 'unchanged' }
    }

    switching.value = true
    cart.beginMarketSwitch()
    try {
      await cart.waitForCartWrites()
      if (next.locale !== currentLocale) {
        try {
          // Vue Router resolves aborted navigation with a failure object.
          const failure = await router.push(marketSwitchPath(route.fullPath, next.locale))
          if (failure) return { status: 'navigation-failed' }
          await nextTick()
          if (locale.value !== next.locale) return { status: 'navigation-failed' }
        }
        catch {
          return { status: 'navigation-failed' }
        }
      }

      // Persist the chosen country explicitly so navigating between locales never resets it.
      if (!storefront.setCountry(next.countryCode)) {
        return { status: 'invalid' }
      }

      // The new route/country remains authoritative even when cart recovery fails.
      return await reconcile(next.countryCode)
    }
    finally {
      cart.endMarketSwitch()
      switching.value = false
    }
  }

  async function retryCurrentMarket(): Promise<MarketSwitchResult> {
    if (switching.value || cart.checkoutPending) return { status: 'busy' }
    const currentCountry = storefront.countryCode.value
    if (!storefront.allowedCountryCodes.value.has(currentCountry)) return { status: 'invalid' }

    switching.value = true
    cart.beginMarketSwitch()
    try {
      await cart.waitForCartWrites()
      return await reconcile(currentCountry)
    }
    catch {
      return { status: 'cart-sync-failed' }
    }
    finally {
      cart.endMarketSwitch()
      switching.value = false
    }
  }

  return { switching, switchMarket, retryCurrentMarket }
}
