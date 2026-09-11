import type { Ref } from 'vue'
import { createSearchEvents } from '~~/services/analytics/search-events'

export function useAnalyticsSearch(keyword: Ref<string>, results: { pending: Ref<boolean>; initialError: Ref<string>; totalCount: Ref<number> }) {
  const page = useAnalyticsPage()
  const { track } = useAnalytics()
  const events = createSearchEvents(payload => { track('search', payload) })
  onMounted(() => {
    // Query pagination is deliberately absent from the semantic search identity.
    watch([keyword, results.pending, results.initialError, results.totalCount, page.ready], () => {
      if (!page.ready.value || results.pending.value) return
      const key = JSON.stringify([keyword.value, page.context.value.country, page.context.value.locale])
      events.result({ key, currentKey: key, term: keyword.value, count: results.totalCount.value, success: !results.initialError.value, allowed: page.allowed.value })
    }, { immediate: true, flush: 'post' })
  })
}
