import { endShopifySession } from '~~/services/api/shopify-auth'

export function useShopifyLogout() {
  const submitting = ref(false)
  const failed = ref(false)
  function restoreButton(event: PageTransitionEvent) {
    if (event.persisted) submitting.value = false
  }
  onMounted(() => window.addEventListener('pageshow', restoreButton))
  onBeforeUnmount(() => window.removeEventListener('pageshow', restoreButton))

  async function signOut(locale: string) {
    if (submitting.value) return
    submitting.value = true
    failed.value = false
    try {
      const result = await endShopifySession(locale)
      await navigateTo(result.url, { external: true, replace: true })
    } catch {
      failed.value = true
      submitting.value = false
    }
  }
  return { submitting, failed, signOut }
}
