import type { Readable } from 'node:stream'
import { NewsletterInputError } from './newsletter'

export class NewsletterRequestError extends Error {
  constructor(readonly statusCode: number, message: string) {
    super(message)
  }
}

export function validateNewsletterRequest(contentType?: string, fetchSite?: string) {
  if (fetchSite === 'cross-site') throw new NewsletterRequestError(403, 'Cross-site requests are not allowed.')
  if (contentType?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new NewsletterRequestError(415, 'JSON is required.')
  }
}

export async function readNewsletterBody(stream: Readable, contentLength?: string): Promise<unknown> {
  const rejectOversized = () => {
    stream.resume()
    throw new NewsletterRequestError(413, 'Subscription request is too large.')
  }
  if (Number(contentLength) > 2048) rejectOversized()
  const chunks: Buffer[] = []
  let size = 0
  // Preserve the socket on early rejection so Nitro can return an HTTP 413.
  for await (const value of stream.iterator({ destroyOnReturn: false })) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
    size += chunk.length
    if (size > 2048) rejectOversized()
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new NewsletterInputError() }
}

export function createNewsletterRateLimiter() {
  const attempts = new Map<string, { count: number; until: number }>()
  return (key: string, now = Date.now()) => {
    for (const [id, entry] of attempts) {
      if (entry.until <= now) attempts.delete(id)
    }
    const entry = attempts.get(key)
    if (entry) {
      if (entry.count >= 10) return false
      entry.count++
    } else {
      if (attempts.size >= 10_000) return false
      attempts.set(key, { count: 1, until: now + 15 * 60 * 1000 })
    }
    return true
  }
}
