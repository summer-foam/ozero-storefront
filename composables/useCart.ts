import type { CartDiscountCode, CartReconChange } from '~~/types/cart'
import type { ProductCard } from '~~/types/product'
import type { CouponValidationResult, ShippingEstimate } from '~~/services/mock/cart-api.mock'
import { getBestSellers } from '~~/services/mock/home-api.mock'
import { getShippingEstimate, reconcileCart, validateCoupon } from '~~/services/mock/cart-api.mock'
import { mapProductCard } from '~~/services/adapters/product.adapter'
import { getShopifyProducts } from '~~/services/api/shopify'
import { getShopifyCheckout } from '~~/services/api/shopify-cart'
import { buildCartAnalyticsPayload } from '~~/services/analytics/cart-events'
import { useCartShipping } from '~~/composables/useCartShipping'
import { shippingDisplayTotal } from '~~/utils/shipping'
import {
  calculateAmountToFreeShip,
  calculateCartDiscountTotal,
  calculateFreeShipProgress,
  calculateGrandTotal,
  calculateShippingFee,
} from '~~/utils/cart'

export function useCart() {
  const cartStore = useCartStore()
  const analytics = useAnalytics()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { format, currency } = useCurrency()
  const notify = useNotify()
  const { t } = useI18n()
  const market = useStorefrontMarket()
  const shippingFlow = useCartShipping(cartStore)
  const checkoutLoading = computed(() => cartStore.checkoutPending)
  const checkoutError = ref('')
  let marketRevision = 0

  const couponCode = ref('')
  const mockCoupon = ref<CouponValidationResult | null>(null)
  const couponError = ref('')
  const couponLoading = ref(false)
  const discountCodes = computed<CartDiscountCode[]>(() => useMock
    ? (mockCoupon.value?.code && cartStore.items.length ? [{ code: mockCoupon.value.code, applicable: mockCoupon.value.valid }] : [])
    : cartStore.discountCodes)
  const appliedCoupon = computed<CouponValidationResult | null>(() => {
    if (!useMock) {
      const entry = discountCodes.value.find(code => code.applicable)
      return entry ? { valid: true, code: entry.code } : null
    }
    const coupon = mockCoupon.value
    if (!coupon || !cartStore.items.length) return null
    const discountAmount = coupon.discountType === 'percent'
      ? cartStore.subtotal * (coupon.discountValue ?? 0) / 100
      : coupon.discountType === 'fixed' ? Math.min(cartStore.subtotal, coupon.discountValue ?? 0) : 0
    return { ...coupon, discountAmount }
  })

  const shipping = ref<ShippingEstimate | null>(null)
  const reconChanges = ref<CartReconChange[]>([])
  const recommendations = ref<ProductCard[]>([])
  const recommendationsLoading = ref(false)

  const couponDiscount = computed(() => useMock ? appliedCoupon.value?.discountAmount ?? 0
    : cartStore.discounts.filter(discount => discount.source === 'code' && discount.target === 'items').reduce((sum, discount) => sum + discount.amount, 0))
  const discountTotal = computed(() => useMock ? calculateCartDiscountTotal(cartStore.items, couponDiscount.value) : cartStore.discountTotal)
  const freeShipThreshold = computed(() => useMock ? shipping.value?.threshold ?? 0
    : shippingFlow.progress.value ? (shippingFlow.policy.value.freeShipping?.thresholdCents ?? 0) / 100 : 0)
  const amountToFreeShip = computed(() => useMock ? calculateAmountToFreeShip(cartStore.subtotal, freeShipThreshold.value)
    : (shippingFlow.progress.value?.remainingCents ?? 0) / 100)
  const freeShipProgress = computed(() => useMock ? calculateFreeShipProgress(cartStore.subtotal, freeShipThreshold.value)
    : shippingFlow.progress.value?.progress ?? 0)
  const shippingFee = computed(() => {
    if (!useMock) return shippingFlow.estimate.value.amountCents == null ? null : shippingFlow.estimate.value.amountCents / 100
    if (appliedCoupon.value?.discountType === 'free_shipping') return 0
    return calculateShippingFee(cartStore.subtotal, shipping.value)
  })
  const grandTotal = computed(() => useMock ? calculateGrandTotal({
    subtotal: cartStore.subtotal,
    discount: discountTotal.value,
    shipping: shippingFee.value ?? 0,
  }) : cartStore.total)
  // Display-only, pretax estimate. Keep grandTotal and the store's Shopify totals
  // intact for hosted checkout and existing consumers of authoritative amounts.
  const displayTotal = computed(() => {
    if (useMock) return grandTotal.value
    if (cartStore.total == null || !cartStore.marketReady || cartStore.syncError || cartStore.updating) return null
    return shippingDisplayTotal(cartStore.subtotal, discountTotal.value, shippingFlow.estimate.value.amountCents)
  })
  const merchandiseOnly = computed(() => !useMock && shippingFlow.estimate.value.amountCents == null)
  const checkoutReady = computed(() => useMock ? grandTotal.value != null
    : cartStore.total != null && Number.isFinite(cartStore.total) && cartStore.total >= 0
      && cartStore.marketReady && !cartStore.syncError && market.checkoutEnabled.value)

  async function applyCoupon() {
    if (couponLoading.value || cartStore.checkoutPending) return
    const code = couponCode.value.trim()
    couponError.value = ''
    if (!code) {
      couponError.value = t('commerce.cart.promo.empty')
      return
    }

    couponLoading.value = true
    try {
      if (!useMock) {
        if (!await cartStore.updateDiscountCode(code)) {
          couponError.value = t('commerce.cart.promo.unavailable')
          return
        }
        const applied = discountCodes.value.find(entry => entry.code.toUpperCase() === code.toUpperCase())
        if (!applied?.applicable) {
          couponError.value = t('commerce.cart.promo.invalid')
          return
        }
        couponCode.value = ''
        notify.success(t('commerce.cart.promo.applied', { code: applied.code }))
        return
      }
      const result = await validateCoupon(code, cartStore.subtotal)
      if (!result.valid) {
        couponError.value = t('commerce.cart.promo.invalid')
        return
      }

      mockCoupon.value = result
      couponCode.value = ''
      notify.success(t('commerce.cart.promo.applied', { code: result.code ?? code.toUpperCase() }))
    } catch {
      couponError.value = t('commerce.cart.promo.unavailable')
    } finally {
      couponLoading.value = false
    }
  }

  async function removeCoupon(code: string) {
    if (couponLoading.value || cartStore.checkoutPending) return
    couponError.value = ''
    couponLoading.value = true
    try {
      if (useMock) mockCoupon.value = null
      else if (!await cartStore.updateDiscountCode(code, true)
        || discountCodes.value.some(entry => entry.code.toUpperCase() === code.toUpperCase())) {
        couponError.value = t('commerce.cart.promo.unavailable')
        return
      }
      notify.success(t('commerce.cart.promo.removed', { code }))
    } catch {
      couponError.value = t('commerce.cart.promo.unavailable')
    } finally { couponLoading.value = false }
  }

  async function refreshCart() {
    couponError.value = ''
    checkoutError.value = ''
    await reconcile()
  }

  watch(() => market.countryCode.value, () => {
    marketRevision++
    recommendations.value = []
  }, { flush: 'sync' })

  watch(() => cartStore.items.length, (length) => {
    if (!length) mockCoupon.value = null
  })

  async function loadShipping() {
    shipping.value = useMock ? await getShippingEstimate(cartStore.subtotal) : null
  }

  async function reconcile() {
    if (!useMock) {
      if (cartStore.cartId) await cartStore.ensureCurrentMarket(market.countryCode.value)
      reconChanges.value = []
      return { changes: [], ok: !cartStore.syncError }
    }
    const result = await reconcileCart()
    const currentSkuIds = new Set(cartStore.items.map(item => item.skuId))
    const relevantChanges = result.changes.filter(change => currentSkuIds.has(change.skuId))
    reconChanges.value = relevantChanges

    for (const change of relevantChanges) {
      const item = cartStore.items.find(i => i.skuId === change.skuId)
      if (!item) continue

      if (change.type === 'removed') {
        cartStore.removeItem(change.skuId)
      } else if (change.type === 'price' && change.newPrice != null) {
        item.price = change.newPrice
      } else if (change.type === 'stock' && change.newStock != null) {
        item.maxQuantity = change.newStock
        cartStore.updateQuantity(change.skuId, Math.min(item.quantity, change.newStock))
      }
    }

    if (relevantChanges.length) {
      notify.warning('Your cart was updated', {
        description: 'Some item prices or availability changed.',
      })
    }

    return {
      ...result,
      changes: relevantChanges,
      ok: relevantChanges.length === 0,
    }
  }

  async function loadRecommendations() {
    const country = market.countryCode.value
    const language = market.language.value
    recommendationsLoading.value = true
    try {
      const products = useMock
        ? (await getBestSellers()).map(mapProductCard)
        : (await getShopifyProducts({ first: 8, sortKey: 'BEST_SELLING' }, {
            country,
            language,
          })).products
      if (market.countryCode.value !== country || market.language.value !== language) return
      const cartProductIds = new Set(cartStore.items.map(item => item.productId))
      recommendations.value = products
        .filter(product => product.available && !cartProductIds.has(product.id))
        .slice(0, 4)
    } finally {
      recommendationsLoading.value = false
    }
  }

  async function proceedToCheckout(present?: (url: string, cartId: string) => void | Promise<void>) {
    if (cartStore.checkoutPending || cartStore.itemActionPending) return false
    checkoutError.value = ''
    cartStore.checkoutPending = true
    const country = market.countryCode.value
    const context = { country, language: market.language.value }
    const revision = marketRevision
    try {
      if (useMock) { checkoutError.value = t('commerce.hostedCheckout.previewUnavailable'); return false }
      if (!market.checkoutEnabled.value) { checkoutError.value = t('commerce.market.checkoutUnavailable'); return false }
      if (!await cartStore.waitForCartWrites()) {
        checkoutError.value = t('commerce.hostedCheckout.cartChanged')
        if (cartStore.cartId) await cartStore.syncRemoteCart(cartStore.cartId)
        return false
      }
      if (!await cartStore.ensureCurrentMarket(country, true) || !cartStore.cartId || !await cartStore.waitForCartWrites()) throw new Error('Cart unavailable')
      const id = cartStore.cartId
      const cartRevision = cartStore.invalidationRevision
      const result = await getShopifyCheckout(id, context)
      if (cartStore.invalidationRevision !== cartRevision || marketRevision !== revision || cartStore.cartId !== id || market.countryCode.value !== country || result.cart.id !== id || !result.cart.items.length) throw new Error('Cart changed')
      if (result.cart.buyerCountryCode !== country || result.cart.currency !== 'USD' || result.cart.items.some(item => item.currency !== 'USD')) throw new Error('Cart context mismatch')
      // The server validates the exact shop host. Never use a persisted checkoutUrl.
      const target = new URL(result.checkoutUrl)
      if (target.protocol !== 'https:' || target.username || target.password || target.port) throw new Error('Invalid checkout')
      cartStore.replaceFromShopify(result.cart)
      try {
        const payload = buildCartAnalyticsPayload(result.cart.items)
        if (payload) analytics.track('checkout_redirect', payload)
      } catch { /* Tracking is optional; the validated checkout must still open. */ }
      if (present) await present(result.checkoutUrl, id)
      else await navigateTo(result.checkoutUrl, { external: true })
      return true
    } catch {
      checkoutError.value = t('commerce.hostedCheckout.unavailable')
      return false
    } finally {
      cartStore.checkoutPending = false
      if (!useMock && marketRevision !== revision && cartStore.cartId) await reconcile()
    }
  }

  return {
    cartStore,
    format,
    currency,
    couponCode,
    appliedCoupon,
    discountCodes,
    refreshCart,
    couponError,
    couponLoading,
    applyCoupon,
    removeCoupon,
    shipping,
    shippingFlow,
    loadShipping,
    freeShipThreshold,
    amountToFreeShip,
    freeShipProgress,
    couponDiscount,
    discountTotal,
    shippingFee,
    grandTotal,
    displayTotal,
    merchandiseOnly,
    checkoutReady,
    reconChanges,
    reconcile,
    recommendations,
    recommendationsLoading,
    loadRecommendations,
    proceedToCheckout,
    checkoutLoading,
    checkoutError,
  }
}
