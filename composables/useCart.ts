import type { CartReconChange } from '~~/types/cart'
import type { ProductCard } from '~~/types/product'
import type { CouponValidationResult, ShippingEstimate } from '~~/services/api/cart'
import { getBestSellers } from '~~/services/api/home'
import { getShippingEstimate, reconcileCart, validateCoupon } from '~~/services/api/cart'
import { mapProductCard } from '~~/services/adapters/product.adapter'
import { getShopifyProducts } from '~~/services/api/shopify'
import {
  calculateAmountToFreeShip,
  calculateCartDiscountTotal,
  calculateFreeShipProgress,
  calculateGrandTotal,
  calculateShippingFee,
} from '~~/utils/cart'

export function useCart() {
  const cartStore = useCartStore()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const { format, currency } = useCurrency()
  const visitorId = useVisitorId()
  const notify = useNotify()
  const localePath = useLocalePath()

  const couponCode = ref('')
  const appliedCoupon = ref<CouponValidationResult | null>(null)
  const couponError = ref('')
  const couponLoading = ref(false)

  const shipping = ref<ShippingEstimate | null>(null)
  const reconChanges = ref<CartReconChange[]>([])
  const recommendations = ref<ProductCard[]>([])
  const recommendationsLoading = ref(false)

  const couponDiscount = computed(() => appliedCoupon.value?.discountAmount ?? 0)
  const discountTotal = computed(() => calculateCartDiscountTotal(cartStore.items, couponDiscount.value))
  const freeShipThreshold = computed(() => shipping.value?.threshold ?? 0)
  const amountToFreeShip = computed(() => calculateAmountToFreeShip(cartStore.subtotal, freeShipThreshold.value))
  const freeShipProgress = computed(() => calculateFreeShipProgress(cartStore.subtotal, freeShipThreshold.value))
  const shippingFee = computed(() => {
    if (appliedCoupon.value?.discountType === 'free_shipping') return 0
    return calculateShippingFee(cartStore.subtotal, shipping.value)
  })
  const grandTotal = computed(() => calculateGrandTotal({
    subtotal: cartStore.subtotal,
    discount: discountTotal.value,
    shipping: shippingFee.value,
  }))

  async function applyCoupon() {
    const code = couponCode.value.trim()
    couponError.value = ''
    if (!code) {
      couponError.value = 'Enter a promo code.'
      return
    }

    couponLoading.value = true
    try {
      if (!useMock) {
        couponError.value = 'Promo codes are not enabled for this launch.'
        return
      }
      const result = await validateCoupon(code, cartStore.subtotal)
      if (!result.valid) {
        appliedCoupon.value = null
        couponError.value = result.message ?? 'Enter a valid promo code.'
        return
      }

      appliedCoupon.value = result
      couponCode.value = result.code ?? code.toUpperCase()
      notify.success(result.message ?? `${couponCode.value} applied.`)
    } finally {
      couponLoading.value = false
    }
  }

  function removeCoupon() {
    appliedCoupon.value = null
    couponError.value = ''
    couponCode.value = ''
  }

  async function loadShipping() {
    shipping.value = useMock ? await getShippingEstimate(cartStore.subtotal) : null
  }

  async function reconcile() {
    if (!useMock) {
      if (cartStore.cartId) await cartStore.syncRemoteCart(cartStore.cartId)
      reconChanges.value = []
      return { changes: [], ok: true }
    }
    const result = await reconcileCart(cartStore.items, visitorId.value)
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
    recommendationsLoading.value = true
    try {
      const products = useMock
        ? (await getBestSellers()).map(mapProductCard)
        : (await getShopifyProducts({ first: 8, sortKey: 'BEST_SELLING' }, {
            country: useStorefrontMarket().countryCode.value,
            language: useStorefrontMarket().language.value,
          })).products
      const cartProductIds = new Set(cartStore.items.map(item => item.productId))
      recommendations.value = products
        .filter(product => product.available && !cartProductIds.has(product.id))
        .slice(0, 4)
    } finally {
      recommendationsLoading.value = false
    }
  }

  async function proceedToCheckout() {
    if (!useMock) {
      if (cartStore.cartId && !cartStore.checkoutUrl) await cartStore.syncRemoteCart(cartStore.cartId)
      if (!cartStore.checkoutUrl) return false
      await navigateTo(cartStore.checkoutUrl, { external: true })
      return true
    }
    const result = await reconcile()
    if (!result.ok) return false
    await navigateTo(localePath('/checkout'))
    return true
  }

  return {
    cartStore,
    format,
    currency,
    couponCode,
    appliedCoupon,
    couponError,
    couponLoading,
    applyCoupon,
    removeCoupon,
    shipping,
    loadShipping,
    freeShipThreshold,
    amountToFreeShip,
    freeShipProgress,
    couponDiscount,
    discountTotal,
    shippingFee,
    grandTotal,
    reconChanges,
    reconcile,
    recommendations,
    recommendationsLoading,
    loadRecommendations,
    proceedToCheckout,
  }
}
