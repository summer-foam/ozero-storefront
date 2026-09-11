import { defineEventHandler, getCookie, readRawBody } from 'h3'
import { authorizationUrl, createAuthTransaction, parseSignInInput, CustomerAuthError } from '~~/server/utils/shopify/customer-auth'
import { createCustomerClient } from '~~/services/shopify/customer'
import { assertCustomerOrigin, customerConfig, customerStorage, privateCustomerResponse, setCustomerCookie, TRANSACTION_COOKIE, customerRouteError } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  try {
    assertCustomerOrigin(event)
    const body = await readRawBody(event)
    if (!body || body.length > 4096) throw new CustomerAuthError(400, 'Invalid sign-in request.')
    let parsed: unknown
    try { parsed = JSON.parse(body) } catch { throw new CustomerAuthError(400, 'Invalid sign-in request.') }
    const input = parseSignInInput(parsed)
    const config = customerConfig()
    const client = createCustomerClient(config)
    const endpoints = await client.discovery()
    const tx = createAuthTransaction(input.redirect)
    const storage = customerStorage()
    await storage.remove(getCookie(event, TRANSACTION_COOKIE))
    const id = await storage.write(tx)
    setCustomerCookie(event, TRANSACTION_COOKIE, id, 600)
    // The email is only a hint. Identity still comes from Shopify's verified callback.
    return { url: authorizationUrl(endpoints.authorization_endpoint, config.customerAccountClientId, client.callback, tx, input.email) }
  } catch (error) { customerRouteError(error) }
})
