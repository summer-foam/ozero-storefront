import { defineEventHandler, readRawBody } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { privateCustomerResponse, requireWishlistSession, assertCustomerOrigin, customerRouteError } from '~~/server/utils/shopify/customer-session'
import { CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { createConfiguredStorefrontGraphqlClient } from '~~/services/shopify/storefront.client'
import { resolveCustomerVariantOptions } from '~~/services/shopify/customer-variant-options'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    await requireWishlistSession(event)
    const raw = await readRawBody(event)
    if (!raw || raw.length > 12000) throw new CustomerAuthError(400, 'Invalid product options request.')
    let input: unknown
    try { input = JSON.parse(raw) } catch { throw new CustomerAuthError(400, 'Invalid product options request.') }
    const client = createConfiguredStorefrontGraphqlClient(useRuntimeConfig().shopify, (url, options) => $fetch<unknown>(url, { ...options, retry: 0, timeout: 10_000, redirect: 'error' }))
    return await resolveCustomerVariantOptions(input, client)
  } catch (error) { customerRouteError(error) }
})
