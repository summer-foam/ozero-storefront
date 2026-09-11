import { describe, expect, it } from 'vitest'
import { Readable } from 'node:stream'
import { createNewsletterRateLimiter, readNewsletterBody, validateNewsletterRequest } from '../../../server/utils/shopify/newsletter-guard'

describe('newsletter request guard', () => {
  it('accepts same-origin JSON and rejects browser cross-site form submissions', () => {
    expect(() => validateNewsletterRequest('application/json; charset=utf-8', 'same-origin')).not.toThrow()
    expect(() => validateNewsletterRequest('application/json', 'cross-site')).toThrow()
    expect(() => validateNewsletterRequest('application/x-www-form-urlencoded', undefined)).toThrow()
  })
  it('bounds attempts per email without blocking different shoppers and resets after expiry', () => {
    const allow = createNewsletterRateLimiter()
    for (let n = 0; n < 10; n++) expect(allow('client-a', 0)).toBe(true)
    expect(allow('client-a', 1)).toBe(false)
    expect(allow('client-b', 1)).toBe(true)
    expect(allow('client-a', 15 * 60 * 1000)).toBe(true)
  })
  it('parses a JSON body split across byte chunks', async () => {
    await expect(readNewsletterBody(Readable.from([Buffer.from('{"email":"shopper@'), Buffer.from('example.com","consent":true}')])) )
      .resolves.toEqual({ email: 'shopper@example.com', consent: true })
  })
  it('rejects oversized Content-Length without consuming a request body', async () => {
    const source = Readable.from([Buffer.alloc(1)])
    await expect(readNewsletterBody(source, '2049')).rejects.toMatchObject({ statusCode: 413 })
    source.destroy()
  })
  it('rejects oversized chunked bytes before waiting for the end of the request', async () => {
    const source = new Readable({ read() {} })
    source.push(Buffer.alloc(2048))
    source.push(Buffer.from('x'))
    await expect(readNewsletterBody(source)).rejects.toMatchObject({ statusCode: 413 })
    source.destroy()
  })
  it('rejects malformed JSON', async () => {
    await expect(readNewsletterBody(Readable.from([Buffer.from('{')]))).rejects.toMatchObject({ name: 'NewsletterInputError' })
  })
})
