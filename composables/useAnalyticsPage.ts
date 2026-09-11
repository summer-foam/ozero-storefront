import { computed, onScopeDispose, shallowRef } from 'vue'
import type { AnalyticsContext } from '~~/types/analytics'

/** Reactive, sanitized context shared by all views in this Nuxt app. */
export function useAnalyticsPage() {
  const runtime = import.meta.client ? tryUseNuxtApp()?.$analytics : undefined
  const snapshot = shallowRef(runtime?.getState())
  const unsubscribe = runtime?.subscribe(() => { snapshot.value = runtime.getState() })
  onScopeDispose(() => unsubscribe?.())
  const context = computed<AnalyticsContext>(() => snapshot.value?.context ?? {
    pageLocation: '', pageTitle: '', pageReferrer: '', locale: 'en', country: 'US', navigationId: 0,
  })
  return {
    context,
    navigationId: computed(() => context.value.navigationId),
    ready: computed(() => Boolean(context.value.pageLocation && !context.value.pageLocation.endsWith('/private'))),
    allowed: computed(() => Boolean(snapshot.value?.enabled && snapshot.value.permissions.ready && snapshot.value.permissions.analytics)),
  }
}
