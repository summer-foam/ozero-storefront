import { toValue, type MaybeRefOrGetter } from 'vue'
import { historySession, recordHistoryVisit } from '~~/services/api/browsing-history'
import { isHistoryProductId } from '~~/utils/browsing-history'

export function useBrowsingHistoryTracking(productId: MaybeRefOrGetter<string | undefined>) {
  const failed = ref(false)
  const enabled = !useRuntimeConfig().public.useMock
  let mounted = false
  let generation = 0
  let busy = false

  async function record() {
    const id = toValue(productId)
    const current = ++generation
    failed.value = false
    if (!mounted || !enabled || !isHistoryProductId(id)) return
    busy = true
    try {
      const session = await historySession()
      if (!mounted || current !== generation || !session.user || !session.sessionKey) return
      await recordHistoryVisit(id, session.sessionKey)
    } catch {
      if (mounted && current === generation) failed.value = true
    } finally { if (current === generation) busy = false }
  }
  watch(() => toValue(productId), () => { busy = false; void record() })
  onMounted(() => { mounted = true; void record() })
  onBeforeUnmount(() => { mounted = false; generation++ })
  return { failed, retry: () => busy ? Promise.resolve() : record() }
}
