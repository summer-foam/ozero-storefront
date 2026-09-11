import { onScopeDispose, readonly, ref, shallowRef } from 'vue'
import type { PrivacyPermissions } from '~~/types/analytics'

export function useTrackingConsent() {
  const { $shopifyPrivacy } = useNuxtApp()
  const permissions = shallowRef<PrivacyPermissions>($shopifyPrivacy?.getPermissions() ?? {
    ready: false,
    analytics: false,
    marketing: false,
    saleOfData: false,
  })
  const pending = ref(false)
  const error = shallowRef<Error | null>(null)

  const unsubscribe = $shopifyPrivacy?.subscribe((next) => {
    permissions.value = next
  }) ?? (() => {})
  onScopeDispose(unsubscribe)

  async function showPreferences() {
    if (pending.value) return
    pending.value = true
    error.value = null
    try {
      if (!$shopifyPrivacy) throw new Error('Shopify privacy is unavailable')
      await $shopifyPrivacy.showPreferences()
    }
    catch (cause) {
      error.value = cause instanceof Error ? cause : new Error('Unable to open Shopify privacy preferences')
    }
    finally {
      pending.value = false
    }
  }

  return {
    permissions: readonly(permissions),
    pending: readonly(pending),
    error: readonly(error),
    showPreferences,
  }
}
