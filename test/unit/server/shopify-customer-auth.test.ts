import { describe, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { safeReturnPath, createAuthTransaction, authorizationUrl, verifyAuthState, encryptSession, decryptSession, parseSignInInput } from '~~/server/utils/shopify/customer-auth'

describe('Shopify customer authentication boundaries', () => {
  it.each([undefined, false, true])('requests reauthentication for a new login regardless of persistence: %s', rememberMe => {
    const tx = { ...createAuthTransaction('/account'), rememberMe }
    const url = new URL(authorizationUrl('https://shopify.com/oauth/authorize?prompt=none', 'client', 'https://shop.test/api/shopify/auth/callback', tx, 'buyer@example.com'))
    expect(url.searchParams.getAll('prompt')).toEqual(['login'])
    expect(url.searchParams.get('login_hint')).toBe('buyer@example.com')
    expect(url.searchParams.get('state')).toBe(tx.state)
    expect(url.searchParams.get('nonce')).toBe(tx.nonce)
  })

  it.each(['/ko', '/ko?source=email', '/ko/account/settings#email'])('keeps Korean OAuth language for %s', path => {
    const tx = createAuthTransaction(path)
    const url = new URL(authorizationUrl('https://shopify.com/oauth/authorize', 'client', 'https://shop.test/api/shopify/auth/callback', tx))
    expect(tx.returnTo).toBe(path)
    expect(url.searchParams.get('locale')).toBe('ko')
  })
  it.each(['/ko/login', '/ko/register', '/ko/forgot-password', '/ko/api/shopify/auth/login', '/ko/%6cogin', '/ko/../login'])('rejects Korean authentication loops: %s', path => {
    expect(safeReturnPath(path)).toBe('/account/favorites')
  })
  it('passes a validated email hint without changing the OAuth callback or security parameters', () => {
    const input = parseSignInInput({ email: ' Shopper+saved@example.com ', redirect: '/ja/account/favorites' })
    expect(input.email).toBe('Shopper+saved@example.com')
    const tx = createAuthTransaction(input.redirect)
    const url = new URL(authorizationUrl('https://shopify.com/oauth/authorize', 'client', 'https://shop.test/api/shopify/auth/callback', tx, input.email))
    expect(url.searchParams.get('login_hint')).toBe(input.email)
    expect(url.searchParams.get('state')).toBe(tx.state)
    expect(url.searchParams.get('locale')).toBe('ja')
    expect(url.searchParams.get('redirect_uri')).toBe('https://shop.test/api/shopify/auth/callback')
    expect(tx).not.toHaveProperty('email')
    expect(parseSignInInput({ email: input.email, redirect: '//evil.test' }).redirect).toBe('/account/favorites')
  })
  it.each([null, {}, { email: '' }, { email: ['shopper@example.com'] }, { email: 'bad' }, { email: 'a@example.com\r\nheader' }, { email: 'x'.repeat(255) + '@example.com' }])('rejects invalid sign-in input: %j', (body) => {
    expect(() => parseSignInInput(body)).toThrow()
  })
  it('accepts local localized paths and rejects external or encoded redirects', () => {
    expect(safeReturnPath('/ja/product/glove?size=m')).toBe('/ja/product/glove?size=m')
    for (const value of ['//evil.test', '/\\evil.test', '/%2f%2fevil.test', 'https://evil.test', '/api/shopify/auth/login', '/login', '/ja/register', '/a\nheader']) {
      expect(safeReturnPath(value)).toBe('/account/favorites')
    }
  })
  it('creates independent cryptographic state, nonce and S256 PKCE values', () => {
    const tx = createAuthTransaction('/ja/account/favorites')
    const url = new URL(authorizationUrl('https://shopify.com/authentication/1/oauth/authorize', 'client', 'https://shop.test/api/shopify/auth/callback', tx))
    expect(tx.state).not.toBe(tx.nonce)
    expect(tx.verifier.length).toBeGreaterThanOrEqual(43)
    expect(url.searchParams.get('code_challenge')).toBe(createHash('sha256').update(tx.verifier).digest('base64url'))
    expect(url.searchParams.get('nonce')).toBe(tx.nonce)
    expect(url.searchParams.get('redirect_uri')).toBe('https://shop.test/api/shopify/auth/callback')
    expect(() => verifyAuthState(tx, 'forged')).toThrow()
    expect(() => verifyAuthState({ ...tx, expiresAt: 0 }, tx.state)).toThrow()
    expect(() => verifyAuthState(tx, tx.state)).not.toThrow()
  })
  it('encrypts session data, rejects tampering/wrong keys and expired records', () => {
    const secret = 's'.repeat(48)
    const record = { accessToken: 'private-token', expiresAt: Date.now() + 10000 }
    const sealed = encryptSession(record, secret)
    expect(sealed).not.toContain('private-token')
    expect(decryptSession(sealed, secret)).toEqual(record)
    expect(decryptSession(sealed, 'x'.repeat(48))).toBeNull()
    expect(decryptSession(`x${sealed}`, secret)).toBeNull()
    expect(decryptSession(encryptSession({ expiresAt: 1 }, secret), secret)).toBeNull()
    expect(() => encryptSession(record, '')).toThrow()
  })
  it.each([undefined, false, true])('normalizes persistence %s and stores it in the login transaction', (rememberMe) => {
    const input = parseSignInInput({ email: 'buyer@example.com', rememberMe })
    expect(input.rememberMe).toBe(rememberMe === true)
    expect(createAuthTransaction('/account', input.rememberMe).rememberMe).toBe(rememberMe === true)
  })
  it.each(['true', 'false', 1, null, [], {}])('rejects a non-boolean rememberMe: %j', rememberMe => {
    expect(() => parseSignInInput({ email: 'buyer@example.com', rememberMe })).toThrow()
  })

})
