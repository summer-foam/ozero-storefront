import { ref } from 'vue'
import type { MerchantOrderDecision, OrderRequest } from '~~/types/customer-order'

type TokenGetter = () => Promise<string>
const root = '/api/shopify/merchant/requests'
const inProgress = new Set(['approved', 'executing', 'uncertain'])

export function createMerchantRequestsController(getToken: TokenGetter, fetcher: typeof $fetch = $fetch) {
  const requests = ref<OrderRequest[]>([])
  const loading = ref(false)
  const busyId = ref('')
  const error = ref('')
  const requiresReopen = ref(false)
  const blocked = ref(new Set<string>())
  const pageInfo = ref<{ hasNextPage: boolean; endCursor: string | null }>({ hasNextPage: false, endCursor: null })
  const needsReconciliation = (id: string) => blocked.value.has(id) || inProgress.has(requests.value.find(item => item.id === id)?.status || '')
  function fail(cause: unknown, decision = false) {
    const status = (cause as { statusCode?: number; status?: number })?.statusCode ?? (cause as { status?: number })?.status
    if (status === 401 || status === 403) { requests.value = []; requiresReopen.value = true }
    error.value = status === 401 ? 'Open this app again from Shopify admin to verify your staff session.'
      : status === 403 ? 'Your Shopify staff permissions do not allow access to these requests.'
        : decision ? 'The decision could not be confirmed. Reconcile its status before trying another action.'
          : 'Requests could not be loaded. Refresh to try again.'
  }
  async function authenticated<T>(path: string, decision?: MerchantOrderDecision): Promise<T> {
    const token = await getToken()
    if (!token) throw { statusCode: 401 }
    return await fetcher<T>(path, { method: decision ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}` },
      ...(decision ? { body: decision } : {}), retry: 0, timeout: 25_000, credentials: 'omit', redirect: 'error' }) as T
  }
  async function load(append = false) {
    if (loading.value || busyId.value) return
    loading.value = true; error.value = ''
    try {
      const suffix = append && pageInfo.value.endCursor ? `?after=${encodeURIComponent(pageInfo.value.endCursor)}` : ''
      const result = await authenticated<{ requests: OrderRequest[]; pageInfo?: { hasNextPage: boolean; endCursor: string | null } }>(root + suffix)
      if (!Array.isArray(result.requests)) throw new Error('Invalid response')
      requests.value = append ? [...new Map([...requests.value, ...result.requests].map(item => [item.id, item])).values()] : result.requests
      pageInfo.value = result.pageInfo || { hasNextPage: false, endCursor: null }
      requiresReopen.value = false
    } catch (cause) { fail(cause) } finally { loading.value = false }
  }
  async function decide(id: string, decision: MerchantOrderDecision): Promise<boolean> {
    if (busyId.value || loading.value || requiresReopen.value) return false
    const request = requests.value.find(item => item.id === id)
    if (!request || (decision.decision !== 'reconcile' && (request.status !== 'pending' || needsReconciliation(id)))) return false
    if (decision.decision === 'reconcile' && !needsReconciliation(id)) return false
    busyId.value = id; error.value = ''
    try {
      const result = await authenticated<OrderRequest>(`${root}/${encodeURIComponent(id)}/decision`, decision)
      if (result.id !== id || result.orderId !== request.orderId || !['pending', 'approved', 'executing', 'uncertain', 'completed', 'rejected'].includes(result.status)) throw new Error('Invalid response')
      requests.value = requests.value.map(item => item.id === id ? { ...item, ...result, merchantContext: result.merchantContext || item.merchantContext } : item)
      blocked.value.delete(id)
      return true
    } catch (cause) { blocked.value.add(id); fail(cause, true); return false } finally { busyId.value = '' }
  }
  async function loadMore() { if (pageInfo.value.hasNextPage && pageInfo.value.endCursor) await load(true) }
  return { requests, loading, busyId, error, requiresReopen, needsReconciliation, pageInfo, load: () => load(false), loadMore, decide }
}

/** App Bridge owns the staff session; fetch a fresh token for every same-origin request. */
export async function merchantIdToken(): Promise<string> {
  if (typeof window === 'undefined' || window.self === window.top) throw { statusCode: 401 }
  const browser = window as Window & { shopify?: { idToken(): Promise<string> } }
  const started = Date.now()
  while (!browser.shopify?.idToken && Date.now() - started < 10_000) await new Promise(resolve => setTimeout(resolve, 100))
  if (!browser.shopify?.idToken) throw { statusCode: 401 }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([browser.shopify.idToken(), new Promise<never>((_, reject) => { timer = setTimeout(() => reject({ statusCode: 401 }), 10_000) })])
  } finally { if (timer) clearTimeout(timer) }
}

export function useMerchantRequests() { return createMerchantRequestsController(merchantIdToken) }
