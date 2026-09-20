import { defineEventHandler, getCookie, getQuery, sendRedirect } from 'h3'
import { verifyAuthState, customerLocalePath, customerReturnLocale, type AuthTransaction } from '~~/server/utils/shopify/customer-auth'
import { createCustomerClient } from '~~/services/shopify/customer'
import { isCustomerSessionRevoked } from '~~/server/utils/account-email/revocation'
import { customerConfig, customerStorage, privateCustomerResponse, setCustomerCookie, clearCustomerCookie, TRANSACTION_COOKIE, CUSTOMER_COOKIE, withCustomerLock } from '~~/server/utils/shopify/customer-session'

export default defineEventHandler(async (event) => {
  privateCustomerResponse(event)
  let returnTo = '/account/favorites'
  try {
    const id = getCookie(event, TRANSACTION_COOKIE) || ''
    const tx = await withCustomerLock(id, async () => {
      const storage = customerStorage()
      const value = await storage.read<AuthTransaction>(id)
      await storage.remove(id)
      return value
    })
    clearCustomerCookie(event, TRANSACTION_COOKIE)
    const query = getQuery(event)
    verifyAuthState(tx, query.state)
    returnTo = tx.returnTo
    if (query.error || typeof query.code !== 'string' || !query.code || query.code.length > 4096) throw new Error('Sign-in canceled')
    const session = await createCustomerClient(customerConfig()).exchange(query.code, tx)
    if (await isCustomerSessionRevoked(session)) throw new Error('Email changed during sign-in. Please start again.')
    const storage = customerStorage()
    const oldId = getCookie(event, CUSTOMER_COOKIE)
    if (oldId) await withCustomerLock(oldId, () => storage.remove(oldId))
    const sessionId = await storage.write(session)
    // The private transaction carries the explicit persistence choice through OAuth.
    setCustomerCookie(event, CUSTOMER_COOKIE, sessionId, tx.rememberMe === true ? 7 * 86400 : undefined)
    return sendRedirect(event, returnTo, 303)
  } catch {
    clearCustomerCookie(event, TRANSACTION_COOKIE)
    const login = customerLocalePath('/login', customerReturnLocale(returnTo))
    return sendRedirect(event, `${login}?error=signin&redirect=${encodeURIComponent(returnTo)}`, 303)
  }
})
