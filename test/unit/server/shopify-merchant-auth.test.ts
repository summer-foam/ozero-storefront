import { SignJWT } from 'jose'
import { describe, expect, it, vi } from 'vitest'
import { authenticateMerchant } from '~~/server/utils/shopify/merchant-auth'

const config = { storeDomain: 'ozero-test.myshopify.com', adminClientId: 'app-id', adminClientSecret: 'test-secret', adminApiVersion: '2026-07' }
async function token(overrides: Record<string, unknown> = {}) {
  return new SignJWT({ dest: 'https://ozero-test.myshopify.com', sid: 'staff-session', ...overrides })
    .setProtectedHeader({ alg: 'HS256' }).setIssuer('https://ozero-test.myshopify.com/admin')
    .setAudience('app-id').setSubject('42').setIssuedAt().setNotBefore('0s').setExpirationTime('1m')
    .sign(new TextEncoder().encode('test-secret'))
}
describe('Shopify merchant authorization', () => {
  it('rejects a customer cookie or invalid bearer without exchanging credentials', async () => {
    const fetcher = vi.fn()
    await expect(authenticateMerchant('customer-session', config, fetcher as unknown as typeof $fetch)).rejects.toMatchObject({ statusCode: 401 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('rejects a validly signed token for another shop before token exchange', async () => {
    const fetcher = vi.fn()
    await expect(authenticateMerchant(await token({ dest: 'https://other.myshopify.com' }), config, fetcher as unknown as typeof $fetch)).rejects.toMatchObject({ statusCode: 401 })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('uses a staff-scoped online token and preserves upstream permission denial', async () => {
    const requests: Array<{url:string,options: { body: URLSearchParams; headers: Record<string, string> }}> = []
    const fetcher = async (url:string, options: { body: URLSearchParams; headers: Record<string, string> }) => {
      requests.push({url, options})
      if (url.endsWith('/access_token')) return { access_token:'online-private', expires_in:3600, associated_user:{id:42}, associated_user_scope:'read_orders,write_orders' }
      throw { statusCode:403, data:{secret:'must-not-leak'} }
    }
    const client = await authenticateMerchant(await token(), config, fetcher as unknown as typeof $fetch)
    await expect(client.request('query { shop { id } }')).rejects.toMatchObject({ statusCode:403 })
    expect(requests[0]?.options.body.get('requested_token_type')).toBe('urn:shopify:params:oauth:token-type:online-access-token')
    expect(requests[1]?.options.headers['X-Shopify-Access-Token']).toBe('online-private')
  })
  it('rejects a token exchange response for a different staff identity', async () => {
    const fetcher = async () => ({ access_token:'other-user-token', expires_in:3600, associated_user:{id:99} })
    await expect(authenticateMerchant(await token(), config, fetcher as unknown as typeof $fetch)).rejects.toMatchObject({statusCode:401})
  })
})
