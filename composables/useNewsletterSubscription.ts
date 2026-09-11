import { subscribeNewsletter } from '~~/services/api/newsletter'

export function useNewsletterSubscription() {
  const submitting = ref(false)
  async function subscribe(email: string) {
    if (submitting.value) return false
    submitting.value = true
    try {
      await subscribeNewsletter(email)
      return true
    } finally {
      submitting.value = false
    }
  }
  return { submitting, subscribe }
}

