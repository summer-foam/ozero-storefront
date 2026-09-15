import { findEnabledStorefrontMarket, type EnabledStorefrontMarket } from '~~/config/storefront-markets'
import { marketSwitchPath } from '~~/utils/market-path'

export interface MarketSwitchResult {
  status: 'switched' | 'unchanged' | 'navigation-failed' | 'cart-sync-failed' | 'busy' | 'invalid'
}

export function useMarketSwitch() {
  const route = useRoute()
  const router = useRouter()
  const cart = useCartStore()
  const { locale } = useI18n()
  const switching = useState('storefront-market-switching', () => false)
  async function reconcile(countryCode: EnabledStorefrontMarket['countryCode']): Promise<MarketSwitchResult> {
    try {
      return { status: await cart.ensureCurrentMarket(countryCode) ? 'switched' : 'cart-sync-failed' }
    } catch {
      return { status: 'cart-sync-failed' }
    }
  }

  async function switchMarket(target: unknown): Promise<MarketSwitchResult> {
    if (switching.value || cart.checkoutPending) return { status: 'busy' }
    if (typeof target !== 'string') return { status: 'invalid' }
    const next = findEnabledStorefrontMarket(target)
    if (!next) return { status: 'invalid' }
    if (next.locale === locale.value) return { status: 'unchanged' }
    switching.value = true
    cart.beginMarketSwitch()
    try {
      try {
        await cart.waitForCartWrites()
        // Vue Router resolves aborted navigation with a failure object.
        const failure = await router.push(marketSwitchPath(route.fullPath, next.locale))
        if (failure) return { status: 'navigation-failed' }
        await nextTick()
        if (locale.value !== next.locale) return { status: 'navigation-failed' }
      } catch {
        return { status: 'navigation-failed' }
      }
      // The new route remains authoritative even when cart recovery fails.
      return await reconcile(next.countryCode)
    } finally {
      cart.endMarketSwitch()
      switching.value = false
    }
  }
  async function retryCurrentMarket(): Promise<MarketSwitchResult> {
    if (switching.value || cart.checkoutPending) return { status: 'busy' }
    const current = findEnabledStorefrontMarket(locale.value)
    if (!current) return { status: 'invalid' }
    switching.value = true
    cart.beginMarketSwitch()
    try {
      await cart.waitForCartWrites()
      return await reconcile(current.countryCode)
    } catch {
      return { status: 'cart-sync-failed' }
    } finally {
      cart.endMarketSwitch()
      switching.value = false
    }
  }
  return { switching, switchMarket, retryCurrentMarket }
}
