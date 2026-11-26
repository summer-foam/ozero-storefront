import { computed, getCurrentInstance, getCurrentScope, onMounted, onScopeDispose, ref, watch } from 'vue'
import { readShippingPolicy } from '~~/config/shipping-policy'
import { getShopifyShippingPolicy } from '~~/services/api/shipping'
import { calculateShippingProgress, emptyShippingEstimate, estimateFixedShipping } from '~~/utils/shipping'
import type { ShippingAddress, ShippingEstimate, ShippingPolicy } from '~~/types/shipping'
import type { useCartStore } from '~~/stores/cart'

const POLICY_TTL_MS = 5 * 60 * 1000

export function useCartShipping(store: ReturnType<typeof useCartStore>) {
  const runtime = useRuntimeConfig()
  const market = useStorefrontMarket()
  const useMock = computed(() => Boolean(runtime.public.useMock))
  const remotePolicies = useState<Record<string, { policy: ShippingPolicy; loadedAt: number }>>(
    'shopify-shipping-policies',
    () => ({}),
  )
  const fallbackPolicy = computed(() => readShippingPolicy(runtime.public))
  const policy = computed<ShippingPolicy>(() => {
    if (useMock.value) return fallbackPolicy.value
    const cached = remotePolicies.value[market.countryCode.value]
    return cached?.policy ?? fallbackPolicy.value
  })
  const blankAddress = (): ShippingAddress => ({ address1: '', city: '', provinceCode: '', zip: '', countryCode: market.countryCode.value })
  const address = ref<ShippingAddress>(blankAddress())
  const quote = ref<ShippingEstimate | null>(null)
  const estimating = ref(false)
  let revision = 0
  let disposed = false

  async function loadPolicy(countryCode = market.countryCode.value, force = false) {
    if (useMock.value || !countryCode) return
    const existing = remotePolicies.value[countryCode]
    if (!force && existing && Date.now() - existing.loadedAt < POLICY_TTL_MS) return
    try {
      const result = await getShopifyShippingPolicy(countryCode)
      if (disposed || !result?.policy || result.source !== 'shopify') return
      remotePolicies.value = {
        ...remotePolicies.value,
        [countryCode]: { policy: result.policy, loadedAt: Date.now() },
      }
    }
    catch {
      // Keep fallbackPolicy when Shopify shipping policy endpoint is unavailable.
    }
  }

  function invalidateEstimate() {
    revision++
    quote.value = null
  }

  watch(address, invalidateEstimate, { deep: true, flush: 'sync' })
  watch(() => JSON.stringify(policy.value), invalidateEstimate, { flush: 'sync' })
  if (getCurrentInstance()) {
    onMounted(() => {
      void loadPolicy(market.countryCode.value)
    })
    watch(() => market.countryCode.value, (countryCode) => {
      void loadPolicy(countryCode)
    })
  }
  watch(() => [store.cartId, store.invalidationRevision, market.countryCode.value], () => {
    address.value = blankAddress()
    invalidateEstimate()
  }, { flush: 'sync' })
  // A quote's own refreshed cart may change prices. Clear display here without cancelling
  // its request: the store separately guards against unrelated writes and identity changes.
  watch(() => JSON.stringify([store.items, store.discountCodes, store.discountTotal, store.subtotal, store.syncError, store.updating]), () => {
    quote.value = null
  }, { flush: 'sync' })
  if (getCurrentScope()) onScopeDispose(() => { disposed = true; revision++ })

  const estimate = computed<ShippingEstimate>(() => {
    const initial = estimateFixedShipping(policy.value, {
      count: store.count,
      currency: store.currency,
      countryCode: market.countryCode.value,
      subtotal: store.subtotal,
      discount: store.discountTotal,
    })
    if (initial.status === 'empty' || initial.reason === 'currency') return initial
    if (store.syncError || store.total == null || !store.marketReady) return emptyShippingEstimate('unavailable', 'stale')
    if (policy.value.mode !== 'dynamic') return initial
    if (estimating.value) return emptyShippingEstimate('loading')
    return quote.value ?? initial
  })

  const progress = computed(() => store.syncError || store.updating || store.total == null ? null : calculateShippingProgress(policy.value.freeShipping, {
    count: store.count, currency: store.currency, countryCode: market.countryCode.value,
    subtotal: store.subtotal, discount: store.discountTotal,
  }))

  async function estimateShipping() {
    if (estimating.value || policy.value.mode !== 'dynamic' || !store.count || store.updating
      || store.checkoutPending || store.itemActionPending || store.syncError || !store.marketReady) return
    const destination = { ...address.value }
    if (destination.countryCode !== market.countryCode.value || !destination.address1.trim() || !destination.city.trim()
      || !destination.zip.trim() || (['US', 'CA'].includes(destination.countryCode) && !destination.provinceCode?.trim())) {
      quote.value = emptyShippingEstimate('needs-address')
      return
    }
    const requestRevision = revision
    estimating.value = true
    quote.value = null
    try {
      const result = await store.requestShippingEstimate(destination)
      if (disposed || revision !== requestRevision) return
      quote.value = result?.estimate ?? emptyShippingEstimate('unavailable', 'request-failed')
    } finally { estimating.value = false }
  }

  return { policy, address, estimate, estimating, progress, estimateShipping, invalidateEstimate, loadPolicy }
}
