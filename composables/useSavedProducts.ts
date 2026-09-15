import { getShopifyWishlistProducts } from '~~/services/api/wishlist'
import type { WishlistProducts } from '~~/types/wishlist'

export function useSavedProducts() {
  const wishlist = useWishlist()
  const storefront = useStorefrontMarket()
  const products = ref<WishlistProducts>({ products: [], unavailableIds: [] })
  const loading = ref(false)
  const loadError = ref(false)
  let generation = 0
  async function reload() {
    if (import.meta.server) return
    const current = ++generation
    products.value = { products: [], unavailableIds: [] }
    loadError.value = false
    loading.value = false
    if (!wishlist.store.ready || !wishlist.store.savedIds.length) return
    loading.value = true
    try {
      const ids = [...wishlist.store.savedIds]
      const context = { country: storefront.countryCode.value, language: storefront.language.value }
      // An overflow merge may temporarily show both a full account and guest list.
      const result: WishlistProducts = { products: [], unavailableIds: [] }
      for (let index = 0; index < ids.length; index += 128) {
        const page = await getShopifyWishlistProducts(ids.slice(index, index + 128), context)
        if (current !== generation) return
        result.products.push(...page.products)
        result.unavailableIds.push(...page.unavailableIds)
      }
      if (current === generation) products.value = result
    } catch { if (current === generation) loadError.value = true }
    finally { if (current === generation) loading.value = false }
  }
  onMounted(() => { void reload() })
  watch(() => [wishlist.store.ready, wishlist.store.user?.id, wishlist.store.savedIds.join(','), storefront.countryCode.value, storefront.language.value], reload, { flush: 'sync' })
  onScopeDispose(() => { generation++ })
  return { ...wishlist, products, loading, loadError, reload }
}
