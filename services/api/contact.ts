import type { ContactSubmission, ContactSubmitResponse } from '~~/types/contact'

export function sendContactMessage(body: ContactSubmission): Promise<ContactSubmitResponse> {
  return $fetch<ContactSubmitResponse>('/api/contact', {
    method: 'POST', body, retry: 0, timeout: 30_000, cache: 'no-store',
  })
}
