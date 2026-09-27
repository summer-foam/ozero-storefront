import { createServer, type Server } from 'node:http'
import { createApp, createError, defineEventHandler, getRequestHeader, setResponseHeader, toNodeListener } from 'h3'
import { $fetch } from 'ofetch'
import { graphql, http, HttpResponse, passthrough } from 'msw'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../msw/server'
import { createShopifyAdminClient } from '../../../server/utils/shopify/admin'
import { subscribeShopifyNewsletter as subscribeShopifyNewsletterWithFlag } from '../../../server/utils/shopify/newsletter'
import { TURNSTILE_SITEVERIFY_URL } from '../../../server/utils/security/turnstile'

const runtime = vi.hoisted(() => ({
  public: { siteUrl: 'https://www.ozero.com' },
  security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: 'cf-connecting-ip' },
  newsletterCaptchaProvider: 'none',
  turnstileInvisibleSecret: '',
  turnstileHostnames: 'www.ozero.com',
  shopify: { storeDomain: 'newsletter-test.myshopify.com', adminApiVersion: '2026-07', adminApiToken: 'test-private-token', adminClientId: '', adminClientSecret: '' },
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
let newsletterHandler: Awaited<typeof import('../../../server/api/shopify/newsletter.post')>['default']

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', defineEventHandler)
  vi.stubGlobal('getRequestHeader', getRequestHeader)
  vi.stubGlobal('setResponseHeader', setResponseHeader)
  vi.stubGlobal('createError', createError)
  vi.stubGlobal('useRuntimeConfig', () => runtime)
  vi.stubGlobal('$fetch', $fetch)
  newsletterHandler = (await import('../../../server/api/shopify/newsletter.post')).default
})
afterAll(() => vi.unstubAllGlobals())

const api = graphql.link('https://newsletter-test.myshopify.com/admin/api/2026-07/graphql.json')
const client = () => createShopifyAdminClient({ storeDomain: 'newsletter-test.myshopify.com', adminApiToken: 'test-private-token' }, $fetch)
const subscribeShopifyNewsletter = (input: unknown, shopifyClient: ReturnType<typeof client>) =>
  subscribeShopifyNewsletterWithFlag(input, shopifyClient, true)
let customer: null | { id: string; tags: string[]; defaultEmailAddress: { marketingState: string } }
let events: string[]
let receivedConsent: unknown
let failTag: boolean
let failConsent: boolean
let raceCreate: boolean
let expectedEmail: string

beforeEach(() => {
  customer = null
  events = []
  receivedConsent = null
  failTag = false
  failConsent = false
  raceCreate = false
  expectedEmail = 'shopper@example.com'
  server.use(
    api.query('NewsletterCustomer', ({ variables, request }) => {
      expect(request.headers.get('x-shopify-access-token')).toBe('test-private-token')
      expect(variables.identifier).toEqual({ emailAddress: expectedEmail })
      events.push('lookup')
      return HttpResponse.json({ data: { customerByIdentifier: customer } })
    }),
    api.mutation('NewsletterCreate', ({ variables }) => {
      events.push('create')
      expect(variables.input.email).toBe(expectedEmail)
      expect(variables.input.tags).toBeUndefined()
      receivedConsent = variables.input.emailMarketingConsent
      customer = { id: 'gid://shopify/Customer/1', tags: ['existing-tag'], defaultEmailAddress: { marketingState: 'SUBSCRIBED' } }
      return HttpResponse.json({ data: { customerCreate: raceCreate
        ? { customer: null, userErrors: [{ field: ['email'], message: 'Email has already been taken' }] }
        : { customer, userErrors: [] } } })
    }),
    api.mutation('NewsletterConsent', ({ variables }) => {
      events.push('consent')
      receivedConsent = variables.input.emailMarketingConsent
      if (!failConsent) customer!.defaultEmailAddress.marketingState = 'SUBSCRIBED'
      return HttpResponse.json({ data: { customerEmailMarketingConsentUpdate: {
        customer, userErrors: failConsent ? [{ message: 'Invalid consent', field: ['input'] }] : [],
      } } })
    }),
    api.mutation('NewsletterTag', ({ variables }) => {
      events.push('tag')
      expect(customer!.defaultEmailAddress.marketingState).toBe('SUBSCRIBED')
      if (!failTag) customer!.tags.push(...variables.tags)
      return HttpResponse.json({ data: { tagsAdd: {
        node: failTag ? null : { id: customer!.id }, userErrors: failTag ? [{ message: 'Try again', field: ['tags'] }] : [],
      } } })
    }),
  )
})

describe('Shopify newsletter subscription', () => {
  it('subscribes without issuing the disabled welcome offer', async () => {
    expect(await subscribeShopifyNewsletterWithFlag({ email: 'shopper@example.com', consent: true }, client()))
      .toEqual({ message: 'Thanks for signing up.' })
    expect(events).toEqual(['lookup', 'create'])
    expect(customer!.tags).toEqual(['existing-tag'])
  })

  it('creates a directly subscribed customer before adding the welcome tag, preserving existing tags', async () => {
    expect(await subscribeShopifyNewsletter({ email: ' Shopper@Example.com ', consent: true }, client()))
      .toEqual({ message: 'Thanks for signing up.' })
    expect(events).toEqual(['lookup', 'create', 'tag'])
    expect(receivedConsent).toMatchObject({ marketingState: 'SUBSCRIBED', marketingOptInLevel: 'SINGLE_OPT_IN' })
    expect(Number.isNaN(Date.parse((receivedConsent as { consentUpdatedAt: string }).consentUpdatedAt))).toBe(false)
    expect(customer!.tags).toEqual(['existing-tag', 'ozero-newsletter-welcome-v1'])
  })
  it.each(['UNSUBSCRIBED', 'NOT_SUBSCRIBED', 'PENDING'])('records explicit opt-in for an existing %s customer', async (state) => {
    customer = { id: 'gid://shopify/Customer/1', tags: ['vip'], defaultEmailAddress: { marketingState: state } }
    await subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())
    expect(events).toEqual(['lookup', 'consent', 'tag'])
    expect(customer.tags).toEqual(['vip', 'ozero-newsletter-welcome-v1'])
  })
  it('does not update consent or enqueue another welcome for a repeated subscription', async () => {
    await subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())
    events = []
    await expect(subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client()))
      .resolves.toEqual({ message: 'Thanks for signing up.' })
    expect(events).toEqual(['lookup'])
  })
  it('does not resend the welcome when a previously welcomed customer opts in again', async () => {
    customer = { id: 'gid://shopify/Customer/1', tags: ['ozero-newsletter-welcome-v1'], defaultEmailAddress: { marketingState: 'UNSUBSCRIBED' } }
    await subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())
    expect(events).toEqual(['lookup', 'consent'])
  })
  it('recovers when a concurrent request creates the same customer', async () => {
    raceCreate = true
    await subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())
    expect(events).toEqual(['lookup', 'create', 'lookup', 'tag'])
  })
  it('does not enqueue a welcome when Shopify rejects consent', async () => {
    customer = { id: 'gid://shopify/Customer/1', tags: [], defaultEmailAddress: { marketingState: 'UNSUBSCRIBED' } }
    failConsent = true
    await expect(subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())).rejects.toThrow()
    expect(events).toEqual(['lookup', 'consent'])
    expect(customer.tags).toEqual([])
  })
  it('reports a failed welcome tag and completes it on retry without creating another customer', async () => {
    failTag = true
    await expect(subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())).rejects.toThrow()
    failTag = false
    events = []
    await subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client())
    expect(events).toEqual(['lookup', 'tag'])
  })
  it.each([null, {}, { email: 'bad', consent: true }, { email: 'shopper@example.com' }, { email: 'shopper@example.com', consent: 'true' }, { email: `${'x'.repeat(250)}@example.com`, consent: true }])('rejects invalid input before contacting Shopify: %j', async (input) => {
    await expect(subscribeShopifyNewsletter(input, client())).rejects.toMatchObject({ name: 'NewsletterInputError' })
    expect(events).toEqual([])
  })
  it('rejects GraphQL errors without leaking upstream details', async () => {
    server.use(api.query('NewsletterCustomer', () => HttpResponse.json({ errors: [{ message: 'sensitive Shopify detail' }] })))
    await expect(subscribeShopifyNewsletter({ email: 'shopper@example.com', consent: true }, client()))
      .rejects.toThrow('Shopify newsletter is temporarily unavailable')
  })
})

describe('Shopify newsletter HTTP endpoint', () => {
  let nodeServer: Server
  let url: string
  let ipSequence = 0

  beforeEach(async () => {
    runtime.public.siteUrl = 'https://www.ozero.com'
    runtime.security.rateLimitKey = 'test-only-private-hmac-key'
    runtime.security.trustedClientIpHeader = 'cf-connecting-ip'
    runtime.newsletterCaptchaProvider = 'none'
    runtime.turnstileInvisibleSecret = ''
    runtime.turnstileHostnames = 'www.ozero.com'
    runtime.shopify.adminApiToken = 'test-private-token'
    const app = createApp()
    app.use('/api/shopify/newsletter', newsletterHandler)
    nodeServer = createServer(toNodeListener(app))
    await new Promise<void>(resolve => nodeServer.listen(0, '127.0.0.1', resolve))
    url = `http://127.0.0.1:${(nodeServer.address() as { port: number }).port}/api/shopify/newsletter`
    server.use(http.post(url, () => passthrough()))
  })

  afterEach(async () => {
    nodeServer.closeAllConnections()
    await new Promise<void>(resolve => nodeServer.close(() => resolve()))
  })

  const post = (input: unknown, headers: Record<string, string> = {}, raw = false) => {
    ipSequence += 1
    if (!raw && input && typeof input === 'object' && typeof (input as { email?: unknown }).email === 'string') {
      expectedEmail = (input as { email: string }).email.trim().toLowerCase()
    }
    return fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://www.ozero.com',
        'sec-fetch-site': 'same-origin',
        'cf-connecting-ip': `198.51.100.${ipSequence}`,
        ...headers,
      },
      body: raw ? String(input) : JSON.stringify(input),
    })
  }

  it('verifies the invisible newsletter action before contacting Shopify', async () => {
    runtime.newsletterCaptchaProvider = 'turnstile'
    runtime.turnstileInvisibleSecret = 'invisible-newsletter-secret'
    let verifications = 0
    server.use(http.post(TURNSTILE_SITEVERIFY_URL, async ({ request }) => {
      verifications++
      expect(events).toEqual([])
      const form = new URLSearchParams(await request.text())
      expect(form.get('secret')).toBe('invisible-newsletter-secret')
      expect(form.get('response')).toBe('newsletter-token')
      return HttpResponse.json({ success: true, action: 'newsletter', hostname: 'www.ozero.com' })
    }))

    const response = await post({ email: 'turnstile@example.com', consent: true, captchaToken: 'newsletter-token' })

    expect(response.status).toBe(200)
    expect(verifications).toBe(1)
    expect(events).toEqual(['lookup', 'create'])
  })

  it('fails closed before Shopify when invisible Turnstile configuration is missing', async () => {
    runtime.newsletterCaptchaProvider = 'turnstile'
    const response = await post({ email: 'turnstile@example.com', consent: true, captchaToken: 'newsletter-token' })
    expect(response.status).toBe(503)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(events).toEqual([])
  })

  it('fails closed before Shopify when the CAPTCHA provider is blank', async () => {
    runtime.newsletterCaptchaProvider = ''
    const response = await post({ email: 'blank-provider@example.com', consent: true })
    expect(response.status).toBe(503)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(events).toEqual([])
  })

  it('rejects a missing newsletter challenge before Shopify', async () => {
    runtime.newsletterCaptchaProvider = 'turnstile'
    runtime.turnstileInvisibleSecret = 'invisible-newsletter-secret'
    const response = await post({ email: 'turnstile@example.com', consent: true })
    expect(response.status).toBe(403)
    expect(events).toEqual([])
  })

  it('rejects envelope failures before Shopify and gives them precedence over a missing limiter key', async () => {
    runtime.security.rateLimitKey = ''
    const invalid = await post({ email: 'route@example.com', consent: true }, { 'content-type': 'text/plain' })
    expect(invalid.status).toBe(415)
    expect(await invalid.json()).toMatchObject({ statusMessage: 'JSON is required.' })
    expect(invalid.headers.get('cache-control')).toBe('no-store')
    const missingOrigin = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': 'same-origin', 'cf-connecting-ip': '198.51.100.201' },
      body: JSON.stringify({ email: 'route@example.com', consent: true }),
    })
    expect(missingOrigin.status).toBe(403)
    expect(await missingOrigin.json()).toMatchObject({ statusMessage: 'Cross-site requests are not allowed.' })
    const valid = await post({ email: 'route@example.com', consent: true })
    expect(valid.status).toBe(503)
    expect(await valid.json()).toMatchObject({ statusMessage: 'Shopify newsletter is not configured' })
    expect(valid.headers.get('cache-control')).toBe('no-store')
    expect(events).toEqual([])
  })

  it('enforces the 2,048-byte limit using actual UTF-8 bytes before Shopify', async () => {
    const body = JSON.stringify({ email: 'bytes@example.com', consent: true, padding: '雪'.repeat(680) })
    expect(body.length).toBeLessThan(2_048)
    expect(Buffer.byteLength(body)).toBeGreaterThan(2_048)
    const response = await post(body, {}, true)
    expect(response.status).toBe(413)
    expect(await response.json()).toMatchObject({ statusMessage: 'Subscription request is too large.' })
    expect(events).toEqual([])
  })

  it('maps malformed JSON to the existing newsletter input response before Shopify', async () => {
    const response = await post('{', {}, true)
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      statusMessage: 'A valid email and marketing consent are required.',
    })
    expect(events).toEqual([])
  })

  it('limits ingress to 20 attempts per IP with an accurate Retry-After before Shopify', async () => {
    for (let count = 0; count < 20; count += 1) {
      expect((await post('{', { 'cf-connecting-ip': '192.0.2.20' }, true)).status).toBe(400)
    }
    const denied = await post('{', { 'cf-connecting-ip': '192.0.2.20' }, true)
    expect(denied.status).toBe(429)
    expect(await denied.json()).toMatchObject({ statusMessage: 'Please try again later.' })
    expect(denied.headers.get('retry-after')).toBe('900')
    expect(events).toEqual([])
  })

  it('shares the 10-attempt business limit across normalized email spellings', async () => {
    runtime.shopify.adminApiToken = ''
    for (let count = 0; count < 10; count += 1) {
      const email = count % 2 ? ' Limit@Example.com ' : 'limit@example.com'
      expect((await post({ email, consent: true }, { 'cf-connecting-ip': `203.0.113.${count + 30}` })).status).toBe(503)
    }
    const denied = await post({ email: ' LIMIT@example.COM ', consent: true }, { 'cf-connecting-ip': '203.0.113.50' })
    expect(denied.status).toBe(429)
    expect(denied.headers.get('retry-after')).toBe('900')
    expect(events).toEqual([])
    expect((await post({ email: 'other-limit@example.com', consent: true }, { 'cf-connecting-ip': '203.0.113.51' })).status).toBe(503)
  })
})
