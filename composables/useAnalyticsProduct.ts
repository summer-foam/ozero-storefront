import { toValue, type MaybeRefOrGetter } from 'vue'
import type { ProductDetail } from '~~/types/product'
import { productAnalyticsItem } from './useAnalyticsList'

export function useAnalyticsProduct(product: MaybeRefOrGetter<ProductDetail | null | undefined>, slug: MaybeRefOrGetter<string>, loaded: MaybeRefOrGetter<boolean>) {
  const page = useAnalyticsPage()
  const { trackOnce } = useAnalytics()
  onMounted(() => {
    watch([() => toValue(product), () => toValue(loaded), page.context, page.allowed], () => {
      const current = toValue(product)
      if (!page.allowed.value || !page.ready.value || !toValue(loaded) || !current || current.slug !== toValue(slug)) return
      trackOnce(`product:${current.id}`, 'view_item', { currency: current.currency, items: [productAnalyticsItem(current)] })
    }, { immediate: true, flush: 'post' })
  })
}
