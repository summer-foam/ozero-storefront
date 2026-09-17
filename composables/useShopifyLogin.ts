import { beginShopifySignIn } from '~~/services/api/shopify-auth'

interface LoginChallengeOptions {
  captchaProvider?: () => string
  executeChallenge?: () => Promise<string>
  resetChallenge?: () => void
}

export function useShopifyLogin(options: LoginChallengeOptions = {}) {
  const route = useRoute()
  const localePath = useLocalePath()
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
    let resetChallenge = false
    try {
      const provider = String(options.captchaProvider?.() ?? 'none').trim()
      let captchaToken: string | undefined
      if (provider === 'turnstile') {
        resetChallenge = true
        if (!options.executeChallenge) throw new Error('Login challenge is unavailable')
        captchaToken = await options.executeChallenge()
      }
      else if (provider !== 'none') {
        throw new Error('Login challenge is unavailable')
      }
      const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : localePath('/account/orders')
      const result = captchaToken
        ? await beginShopifySignIn(email, redirect, captchaToken)
        : await beginShopifySignIn(email, redirect)
      await navigateTo(result.url, { external: true })
    } catch {
      submitFailed.value = true
      submitting.value = false
    } finally {
      if (resetChallenge) options.resetChallenge?.()
    }
  }
  return { submitting, failed, continueWithEmail }
}
