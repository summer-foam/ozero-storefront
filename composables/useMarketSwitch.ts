import { findEnabledStorefrontMarket } from '~~/config/storefront-markets'
import { marketSwitchPath } from '~~/utils/market-path'

export function useMarketSwitch() {
  const route = useRoute()
  const router = useRouter()
  const cart = useCartStore()
  const { locale } = useI18n()
  const switching = useState('storefront-market-switching', () => false)
  async function switchMarket(target: unknown) {
    if (switching.value || cart.checkoutPending || typeof target !== 'string') return
    const next = findEnabledStorefrontMarket(target)
    if (!next || next.locale === locale.value) return
    switching.value = true
    cart.beginMarketSwitch()
    try {
      await cart.waitForCartWrites()
      // Route is the desired context. The cart store owns remote reconciliation.
      await router.push(marketSwitchPath(route.fullPath, next.locale))
      await nextTick()
      await cart.ensureCurrentMarket(next.countryCode)
    } finally {
      cart.endMarketSwitch()
      switching.value = false
    }
  }
  return { switching, switchMarket }
}
