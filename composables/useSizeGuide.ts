import { getSizeGuide } from '~~/services/api/size-guide'
import type { SizeGuideResponse } from '~~/types/size-guide'

const CACHE_MS = 60_000

export function useSizeGuide() {
  const state = useAsyncData<SizeGuideResponse>('shopify-size-guide', getSizeGuide, {
    immediate: false,
    dedupe: 'defer',
  })
  function load() {
    if (state.data.value && !state.error.value && Date.now() - state.data.value.fetchedAt < CACHE_MS) return Promise.resolve()
    return state.execute({ dedupe: 'defer' })
  }
  return {
    groups: computed(() => state.data.value?.groups ?? []),
    loading: computed(() => state.status.value === 'pending'),
    error: computed(() => Boolean(state.error.value)),
    load,
    refresh: () => state.execute({ dedupe: 'defer' }),
  }
}
