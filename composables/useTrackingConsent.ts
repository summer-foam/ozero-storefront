import { onScopeDispose, readonly, ref, shallowRef } from 'vue'
import type { PrivacyPermissions, TrackingPreferences } from '~~/types/analytics'

export function useTrackingConsent() {
  const { $shopifyPrivacy } = useNuxtApp()
  const permissions = shallowRef<PrivacyPermissions>($shopifyPrivacy?.getPermissions() ?? {
    ready: false,
    analytics: false,
    marketing: false,
    saleOfData: false,
  })
  const preferences = ref<TrackingPreferences>({ analytics: false, marketing: false, preferences: false })
  const preferencesOpen = ref(false)
  const saving = ref(false)
  const saveError = shallowRef<Error | null>(null)
  let active = true
  const pending = ref(false)
  const error = shallowRef<Error | null>(null)

  const unsubscribe = $shopifyPrivacy?.subscribe((next) => {
    permissions.value = next
  }) ?? (() => {})
  onScopeDispose(() => { active = false; unsubscribe() })

  async function showPreferences() {
    if (pending.value || saving.value) return
    pending.value = true
    error.value = null
    try {
      if (!$shopifyPrivacy) throw new Error('Shopify privacy is unavailable')
      const saved = await $shopifyPrivacy.getPreferences()
      if (!active) return
      preferences.value = { ...saved }
      saveError.value = null
      preferencesOpen.value = true
    }
    catch (cause) {
      error.value = cause instanceof Error ? cause : new Error('Unable to open Shopify privacy preferences')
    }
    finally {
      pending.value = false
    }
  }

  async function savePreferences() {
    if (saving.value || !preferencesOpen.value) return
    saving.value = true
    saveError.value = null
    try {
      if (!$shopifyPrivacy) throw new Error('Shopify privacy is unavailable')
      await $shopifyPrivacy.savePreferences({ ...preferences.value })
      if (active) preferencesOpen.value = false
    }
    catch (cause) {
      saveError.value = cause instanceof Error ? cause : new Error('Unable to save Shopify privacy preferences')
    }
    finally {
      saving.value = false
    }
  }

  return {
    preferences,
    preferencesOpen,
    saving: readonly(saving),
    saveError: readonly(saveError),
    savePreferences,
    permissions: readonly(permissions),
    pending: readonly(pending),
    error: readonly(error),
    showPreferences,
  }
}
