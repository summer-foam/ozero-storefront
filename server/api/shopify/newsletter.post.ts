import type { ShopifyRuntimeConfig } from '~~/config/shopify-runtime'
import { createShopifyAdminClient, NewsletterConfigurationError, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { NewsletterInputError, parseNewsletterInput, subscribeShopifyNewsletter } from '~~/server/utils/shopify/newsletter'
import { createNewsletterRateLimiter, NewsletterRequestError, readNewsletterBody, validateNewsletterRequest } from '~~/server/utils/shopify/newsletter-guard'

const allowRequest = createNewsletterRateLimiter()
let cachedConfig = ''
let cachedClient: ShopifyAdminClient | undefined

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'cache-control', 'no-store')
  try {
    validateNewsletterRequest(getRequestHeader(event, 'content-type'), getRequestHeader(event, 'sec-fetch-site'))
    const input = await readNewsletterBody(event.node.req, getRequestHeader(event, 'content-length'))
    const email = parseNewsletterInput(input)
    // Email-based backoff works behind shared proxies. Apply cross-email abuse limits at ingress.
    if (!allowRequest(email)) {
      setResponseHeader(event, 'retry-after', 900)
      throw new NewsletterRequestError(429, 'Please try again later.')
    }
    const config = useRuntimeConfig(event).shopify as ShopifyRuntimeConfig
    const signature = JSON.stringify([config.storeDomain, config.adminApiVersion, config.adminApiToken, config.adminClientId, config.adminClientSecret])
    if (!cachedClient || signature !== cachedConfig) {
      cachedClient = createShopifyAdminClient(config)
      cachedConfig = signature
    }
    return await subscribeShopifyNewsletter(input, cachedClient)
  } catch (error) {
    if (error instanceof NewsletterRequestError) {
      throw createError({ statusCode: error.statusCode, statusMessage: error.message })
    }
    if (error instanceof NewsletterInputError) {
      throw createError({ statusCode: 400, statusMessage: error.message })
    }
    if (error instanceof NewsletterConfigurationError) {
      throw createError({ statusCode: 503, statusMessage: error.message })
    }
    throw createError({ statusCode: 502, statusMessage: 'Shopify newsletter is temporarily unavailable' })
  }
})
