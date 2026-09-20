import { onMounted, onScopeDispose, readonly, ref, shallowRef } from 'vue'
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
  const bannerVisible = ref(false)
  const saving = ref(false)
  const saveError = shallowRef<Error | null>(null)
  let active = true
  let mounted = false
  const pending = ref(false)
  const error = shallowRef<Error | null>(null)

  function refreshBanner() {
    if (active && mounted && !saving.value) {
      bannerVisible.value = $shopifyPrivacy?.hasConsent() !== true
    }
  }

  const unsubscribe = $shopifyPrivacy?.subscribe((next) => {
    permissions.value = next
    refreshBanner()
  }) ?? (() => {})
  onScopeDispose(() => { active = false; unsubscribe() })

  onMounted(async () => {
    mounted = true
    try {
      await $shopifyPrivacy?.initialize()
    }
    catch {
      // Keep a visible retry entry; opening or saving retries SDK initialization.
    }
    refreshBanner()
  })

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
      if (active) error.value = cause instanceof Error ? cause : new Error('Unable to open Shopify privacy preferences')
    }
    finally {
      if (active) pending.value = false
    }
  }

  async function persistPreferences(choices: TrackingPreferences) {
    if (saving.value || pending.value) return
    saving.value = true
    saveError.value = null
    error.value = null
    try {
      if (!$shopifyPrivacy) throw new Error('Shopify privacy is unavailable')
      await $shopifyPrivacy.savePreferences({ ...choices })
      if (active) {
        preferencesOpen.value = false
        bannerVisible.value = false
      }
    }
    catch (cause) {
      if (active) saveError.value = cause instanceof Error ? cause : new Error('Unable to save Shopify privacy preferences')
    }
    finally {
      if (active) saving.value = false
    }
  }

  async function savePreferences() {
    if (preferencesOpen.value) await persistPreferences(preferences.value)
  }

  function acceptAll() {
    return persistPreferences({ analytics: true, marketing: true, preferences: true })
  }

  function rejectAll() {
    return persistPreferences({ analytics: false, marketing: false, preferences: false })
  }

  return {
    preferences,
    preferencesOpen,
    bannerVisible: readonly(bannerVisible),
    acceptAll,
    rejectAll,
    saving: readonly(saving),
    saveError: readonly(saveError),
    savePreferences,
    permissions: readonly(permissions),
    pending: readonly(pending),
    error: readonly(error),
    showPreferences,
  }
}
