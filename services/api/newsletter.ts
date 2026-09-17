import type { NewsletterSubscribeResult } from '~~/types/newsletter'

export async function subscribeNewsletter(email: string, captchaToken?: string): Promise<NewsletterSubscribeResult> {
  return $fetch<NewsletterSubscribeResult>('/api/shopify/newsletter', {
    method: 'POST', retry: 0,
    body: { email, consent: true, ...(captchaToken ? { captchaToken } : {}) },
  })
}
