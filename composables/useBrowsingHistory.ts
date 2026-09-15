import { changeBrowsingHistory, loadBrowsingHistory } from '~~/services/api/browsing-history'
import type { BrowsingHistoryChange } from '~~/types/browsing-history'

export function useBrowsingHistory() {
  const market = useStorefrontMarket()
  const account = useCustomerAccount(api => loadBrowsingHistory(api, market.countryCode.value, market.language.value))
  const change = (body: BrowsingHistoryChange) => account.submit(api => changeBrowsingHistory(api, body))
  const reload = () => { if (!account.busy.value) void account.load() }
  onMounted(() => { reload(); window.addEventListener('focus', reload) })
  onBeforeUnmount(() => window.removeEventListener('focus', reload))
  watch(market.market, () => {
    // A route change invalidates the in-flight load even while a history write is pending.
    account.data.value = null
    void account.load()
  }, { flush: 'sync' })
  return reactive({ ...account, remove: (productId: string) => change({ action: 'remove', productId }), clear: () => change({ action: 'clear' }) })
}
