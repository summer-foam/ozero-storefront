import { beginShopifySignIn } from '~~/services/api/shopify-auth'

export function useShopifyLogin() {
  const route = useRoute()
  const localePath = useLocalePath()
  const useMock = useRuntimeConfig().public.useMock
  const submitting = ref(false)
  const submitFailed = ref(false)
  const failed = computed(() => submitFailed.value || route.query.error === 'signin')
  // A back navigation from Shopify can restore the disabled form from BFCache.
  function restoreForm(event: PageTransitionEvent) {
    if (event.persisted) submitting.value = false
  }
  onMounted(() => window.addEventListener('pageshow', restoreForm))
  onBeforeUnmount(() => window.removeEventListener('pageshow', restoreForm))
  async function continueWithEmail(email: string) {
    if (submitting.value) return
    submitting.value = true
    submitFailed.value = false
    try {
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : localePath('/account/orders')
      const result = await beginShopifySignIn(email, redirect)
      await navigateTo(result.url, { external: true })
    } catch {
      submitFailed.value = true
      submitting.value = false
    }
  }
  return { useMock, submitting, failed, continueWithEmail }
}
