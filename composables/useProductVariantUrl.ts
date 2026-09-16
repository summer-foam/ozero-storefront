import type { ProductPurchase } from '~~/composables/useProductPurchase'
import type { ProductDetail } from '~~/types/product'

/** Keep back/forward and copied variant links in sync without changing the PDP route. */
export function useProductVariantUrl(product: MaybeRefOrGetter<ProductDetail | null | undefined>, purchase: ProductPurchase) {
  const route = useRoute()
  const router = useRouter()
  const market = useStorefrontMarket()
  let changingMarket = false
  const pendingWrites = new Set<string>()
  onMounted(() => {
    function restore() {
      const current = toValue(product)
      const variant = route.query.variant
      if (!current || current.slug !== route.params.slug) return
      if (typeof variant === 'string' && purchase.selectVariant(variant)) return
      purchase.selectedColor = current.colors[0]?.id ?? ''
      purchase.selectedSize = ''
    }
    watch([() => market.countryCode.value, () => market.language.value], () => {
      changingMarket = true
    }, { flush: 'sync' })
    watch(() => toValue(product), current => {
      if (!current || current.slug !== route.params.slug) return
      restore()
      changingMarket = false
    }, { flush: 'sync' })
    watch(() => route.query.variant, variant => {
      if (pendingWrites.has(typeof variant === 'string' ? variant : '')) return
      if (!changingMarket) restore()
    }, { immediate: true, flush: 'sync' })
    watch(() => purchase.selectedVariantId, variant => {
      const current = toValue(product)
      if (changingMarket || !current || current.slug !== route.params.slug) return
      // Mock identifiers must never leak into Shopify return links.
      if (variant && !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(variant)) return
      if ((route.query.variant || '') === variant) return
      const query = { ...route.query }
      if (variant) query.variant = variant
      else delete query.variant
      pendingWrites.add(variant)
      void router.replace({ path: route.path, query, hash: route.hash }).finally(() => pendingWrites.delete(variant))
    }, { flush: 'post' })
  })
}
