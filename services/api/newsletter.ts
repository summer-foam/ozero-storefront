import type { NewsletterSubscribeResponse, NewsletterSubscribeResult } from '~~/types/newsletter'
import { createApiClient } from './client'

const FALLBACK_MESSAGE = 'Thanks for signing up.'

export async function subscribeNewsletter(email: string): Promise<NewsletterSubscribeResult> {
  const raw = await createApiClient()<NewsletterSubscribeResponse>('/Home/Subscribe', {
    method: 'POST',
    query: { email },
  })

  return {
    message: raw?.msg || FALLBACK_MESSAGE,
  }
}
