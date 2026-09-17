import { subscribeNewsletter } from '~~/services/api/newsletter'

interface NewsletterChallengeOptions {
  captchaProvider?: () => string
  executeChallenge?: () => Promise<string>
  resetChallenge?: () => void
}

export function useNewsletterSubscription(options: NewsletterChallengeOptions = {}) {
  const submitting = ref(false)
  async function subscribe(email: string) {
    if (submitting.value) return false
    submitting.value = true
    let resetChallenge = false
    try {
      const provider = String(options.captchaProvider?.() ?? 'none').trim()
      let captchaToken: string | undefined
      if (provider === 'turnstile') {
        resetChallenge = true
        if (!options.executeChallenge) throw new Error('Newsletter challenge is unavailable')
        captchaToken = (await options.executeChallenge()).trim()
        if (!captchaToken) throw new Error('Newsletter challenge is unavailable')
      }
      else if (provider !== 'none') {
        throw new Error('Newsletter challenge is unavailable')
      }

      if (captchaToken) await subscribeNewsletter(email, captchaToken)
      else await subscribeNewsletter(email)
      return true
    } finally {
      if (resetChallenge) options.resetChallenge?.()
      submitting.value = false
    }
  }
  return { submitting, subscribe }
}

