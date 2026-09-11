import { $fetch } from 'ofetch'
import { graphql, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { server } from '../../msw/server'
import { createShopifyAdminClient } from '../../../server/utils/shopify/admin'
import { subscribeShopifyNewsletter } from '../../../server/utils/shopify/newsletter'

const api = graphql.link('https://newsletter-test.myshopify.com/admin/api/2026-07/graphql.json')
const client = () => createShopifyAdminClient({ storeDomain: 'newsletter-test.myshopify.com', adminApiToken: 'test-private-token' }, $fetch)
let customer: null | { id: string; tags: string[]; defaultEmailAddress: { marketingState: string } }
let events: string[]
let receivedConsent: unknown
let failTag: boolean
let failConsent: boolean
let raceCreate: boolean

beforeEach(() => {
  customer = null
  events = []
  receivedConsent = null
  failTag = false
  failConsent = false
  raceCreate = false
  server.use(
    api.query('NewsletterCustomer', ({ variables, request }) => {
      expect(request.headers.get('x-shopify-access-token')).toBe('test-private-token')
      expect(variables.identifier).toEqual({ emailAddress: 'shopper@example.com' })
      events.push('lookup')
      return HttpResponse.json({ data: { customerByIdentifier: customer } })
    }),
    api.mutation('NewsletterCreate', ({ variables }) => {
      events.push('create')
      expect(variables.input.email).toBe('shopper@example.com')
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
