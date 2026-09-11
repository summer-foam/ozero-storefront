import { toValue, type MaybeRefOrGetter, type Ref } from 'vue'
import type { AnalyticsItem } from '~~/types/analytics'
import type { ProductCard } from '~~/types/product'
import { createVisibilityTimer } from '~~/services/analytics/visibility'

export interface AnalyticsListContext { id: string; name: string; viewKey?: string }

export function productAnalyticsItem(product: ProductCard): AnalyticsItem {
  return { productId: product.id, name: product.title, price: product.price, quantity: 1 }
}

export function useAnalyticsList(input: {
  element: Ref<HTMLElement | null>
  product: MaybeRefOrGetter<ProductCard>
  list: MaybeRefOrGetter<AnalyticsListContext | undefined>
  index: MaybeRefOrGetter<number>
}) {
  const analytics = useAnalytics()
  const page = useAnalyticsPage()
  let ratio = 0
  let observer: IntersectionObserver | undefined
  function payload() {
    const product = toValue(input.product)
    const list = toValue(input.list)
    return {
      currency: product.currency,
      items: [{ ...productAnalyticsItem(product), listId: list?.id, listName: list?.name, index: toValue(input.index) }],
    }
  }
  const timer = createVisibilityTimer(() => {
    const list = toValue(input.list)
    if (!list || !page.allowed.value || !page.ready.value || document.visibilityState === 'hidden') return
    analytics.trackOnce(`list:${list.id}:${list.viewKey ?? ''}:${toValue(input.product).id}`, 'view_item_list', payload(), 'list')
  })
  const update = () => timer.update(ratio, Boolean(toValue(input.list) && page.allowed.value && page.ready.value && document.visibilityState !== 'hidden'))
  onMounted(() => {
    if (!('IntersectionObserver' in window)) return
    watch(input.element, (element) => {
      observer?.disconnect(); ratio = 0; timer.reset()
      if (!element) return
      observer = new IntersectionObserver(entries => {
        ratio = entries[entries.length - 1]?.intersectionRatio ?? 0
        update()
      }, { threshold: [0, 0.5, 1] })
      observer.observe(element)
    }, { immediate: true })
    document.addEventListener('visibilitychange', update)
    watch([
      page.navigationId, page.allowed, page.ready,
      () => toValue(input.list)?.viewKey, () => toValue(input.list)?.id,
      () => toValue(input.product).id,
    ], () => { timer.reset(); update() })
  })
  onScopeDispose(() => {
    observer?.disconnect(); timer.dispose()
    if (import.meta.client) document.removeEventListener('visibilitychange', update)
  })
  return {
    select() {
      if (toValue(input.list)) analytics.track('select_item', payload())
    },
  }
}
