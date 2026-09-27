import { mapShopifyNewsletterCustomer, type ShopifyNewsletterCustomer } from '~~/services/adapters/shopify-newsletter.adapter'
import { NEWSLETTER_PROMOTION_ENABLED } from '~~/config/newsletter-offer'
import type { NewsletterSubscribeResult } from '~~/types/newsletter'
import { NewsletterServiceError, type ShopifyAdminClient } from './admin'

export const NEWSLETTER_WELCOME_TAG = 'ozero-newsletter-welcome-v1'
const CUSTOMER_FIELDS = 'id tags defaultEmailAddress { marketingState }'
export const NEWSLETTER_CUSTOMER_QUERY = `query NewsletterCustomer($identifier: CustomerIdentifierInput!) {
  customerByIdentifier(identifier: $identifier) { ${CUSTOMER_FIELDS} }
}`
export const NEWSLETTER_CREATE_MUTATION = `mutation NewsletterCreate($input: CustomerInput!) {
  customerCreate(input: $input) { customer { ${CUSTOMER_FIELDS} } userErrors { field message } }
}`
export const NEWSLETTER_CONSENT_MUTATION = `mutation NewsletterConsent($input: CustomerEmailMarketingConsentUpdateInput!) {
  customerEmailMarketingConsentUpdate(input: $input) { customer { ${CUSTOMER_FIELDS} } userErrors { field message } }
}`
export const NEWSLETTER_TAG_MUTATION = `mutation NewsletterTag($id: ID!, $tags: [String!]!) {
  tagsAdd(id: $id, tags: $tags) { node { id } userErrors { field message } }
}`

export class NewsletterInputError extends Error {
  constructor() {
    super('A valid email and marketing consent are required.')
    this.name = 'NewsletterInputError'
  }
}

export function parseNewsletterInput(input: unknown): string {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new NewsletterInputError()
  const { email, consent } = input as Record<string, unknown>
  if (typeof email !== 'string' || consent !== true) throw new NewsletterInputError()
  const normalized = email.trim().toLowerCase()
  const hasControlCharacter = [...normalized].some(character => character.charCodeAt(0) < 32 || character.charCodeAt(0) === 127)
  if (normalized.length > 254 || hasControlCharacter || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new NewsletterInputError()
  }
  return normalized
}

interface CustomerMutationResult {
  customer?: ShopifyNewsletterCustomer | null
  userErrors?: Array<{ field?: string[] | null; message: string }>
}

export async function subscribeShopifyNewsletter(input: unknown, client: ShopifyAdminClient, promotionEnabled = NEWSLETTER_PROMOTION_ENABLED): Promise<NewsletterSubscribeResult> {
  const email = parseNewsletterInput(input)
  const lookup = async () => {
    const data = await client.request<{ customerByIdentifier: ShopifyNewsletterCustomer | null }>(
      NEWSLETTER_CUSTOMER_QUERY, { identifier: { emailAddress: email } },
    )
    if (!('customerByIdentifier' in data)) throw new NewsletterServiceError()
    return mapShopifyNewsletterCustomer(data.customerByIdentifier)
  }
  let customer = await lookup()
  const emailMarketingConsent = {
    marketingState: 'SUBSCRIBED',
    marketingOptInLevel: 'SINGLE_OPT_IN',
    consentUpdatedAt: new Date().toISOString(),
  }
  if (!customer) {
    const data = await client.request<{ customerCreate: CustomerMutationResult }>(
      NEWSLETTER_CREATE_MUTATION, { input: { email, emailMarketingConsent } },
    )
    if (data.customerCreate?.userErrors?.length) {
      // A concurrent request may have created the email after our exact lookup.
      if (!data.customerCreate.userErrors.some(error => error.field?.includes('email'))) throw new NewsletterServiceError()
      customer = await lookup()
    } else {
      customer = mapShopifyNewsletterCustomer(data.customerCreate?.customer)
    }
    if (!customer) throw new NewsletterServiceError()
  }
  if (!customer.subscribed) {
    const data = await client.request<{ customerEmailMarketingConsentUpdate: CustomerMutationResult }>(
      NEWSLETTER_CONSENT_MUTATION, { input: { customerId: customer.id, emailMarketingConsent } },
    )
    if (data.customerEmailMarketingConsentUpdate?.userErrors?.length) throw new NewsletterServiceError()
    customer = mapShopifyNewsletterCustomer(data.customerEmailMarketingConsentUpdate?.customer)
    if (!customer?.subscribed) throw new NewsletterServiceError()
  }
  if (promotionEnabled && !customer.tags.includes(NEWSLETTER_WELCOME_TAG)) {
    // Separate mutation AFTER consent is stored so Flow observes an opted-in customer.
    const data = await client.request<{ tagsAdd: { node?: { id: string } | null; userErrors?: unknown[] } }>(
      NEWSLETTER_TAG_MUTATION, { id: customer.id, tags: [NEWSLETTER_WELCOME_TAG] },
    )
    if (data.tagsAdd?.userErrors?.length || !data.tagsAdd?.node?.id) throw new NewsletterServiceError()
  }
  // Same response for new and existing customers; never expose membership or PII.
  return { message: 'Thanks for signing up.' }
}
