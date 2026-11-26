import { defineEventHandler } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient, type ShopifyAdminClient } from '~~/server/utils/shopify/admin'
import { GuestOrderError } from '~~/server/utils/shopify/guest-order'
import {
  clearReceiptCookie,
  readReceiptCookie,
  resolveReceiptSigningSecret,
  setReceiptResponseHeaders,
  verifyCheckoutReceiptOrder,
} from '~~/server/utils/shopify/checkout-receipt'
import type { CheckoutReceiptResponse } from '~~/types/checkout-kit'

let clientSignature = ''
let adminClient: ShopifyAdminClient | undefined

export default defineEventHandler(async (event): Promise<CheckoutReceiptResponse> => {
  setReceiptResponseHeaders(event)
  const config = useRuntimeConfig(event)
  const security = config.security as { rateLimitKey?: string } | undefined
  const siteUrl = String(config.public.siteUrl ?? '')
  const secret = resolveReceiptSigningSecret({
    security,
    customerSessionSecret: String(config.customerSessionSecret ?? ''),
    accountOrdersSecret: String(config.accountOrdersSecret ?? ''),
  })

  const token = readReceiptCookie(event, secret)
  if (!token) {
    clearReceiptCookie(event, siteUrl)
    return { status: 'unavailable', receipt: null }
  }

  const nextSignature = JSON.stringify([
    config.shopify.storeDomain,
    config.shopify.adminApiVersion,
    config.shopify.adminApiToken,
    config.shopify.adminClientId,
    config.shopify.adminClientSecret,
  ])
  if (!adminClient || nextSignature !== clientSignature) {
    try {
      adminClient = createShopifyAdminClient(config.shopify)
      clientSignature = nextSignature
    }
    catch {
      return { status: 'unavailable', receipt: null }
    }
  }

  try {
    return await verifyCheckoutReceiptOrder(
      { orderId: token.orderId, orderNumber: token.orderNumber, email: token.email },
      adminClient,
      Date.now(),
      { allowPendingOnNotFound: false },
    )
  }
  catch (error) {
    if (error instanceof GuestOrderError && error.statusCode === 404) {
      clearReceiptCookie(event, siteUrl)
    }
    return { status: 'unavailable', receipt: null }
  }
})
