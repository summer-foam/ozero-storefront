import { createHash, randomBytes, createCipheriv, createDecipheriv, timingSafeEqual } from 'node:crypto'

export class CustomerAuthError extends Error {
  constructor(public statusCode: number, message: string) { super(message) }
}

export interface AuthTransaction {
  state: string; nonce: string; verifier: string; returnTo: string; expiresAt: number; issuedAt?: number; rememberMe?: boolean
}

export function customerLocale(value: unknown): 'en' | 'ja' | 'ko' {
  return value === 'ja' || value === 'ko' ? value : 'en'
}

export function customerReturnLocale(path: string): 'en' | 'ja' | 'ko' {
  return customerLocale(/^\/(ja|ko)(?:[/?#]|$)/.exec(path)?.[1])
}

export function customerLocalePath(path: string, locale: unknown): string {
  const language = customerLocale(locale)
  return language === 'en' ? path : `/${language}${path}`
}

export function safeReturnPath(value: unknown): string {
  const fallback = '/account/favorites'
  if (typeof value !== 'string' || value.length > 2048 || !value.startsWith('/') || /[\\\s]/.test(value)) return fallback
  try {
    const decoded = decodeURIComponent(value)
    if (decoded.startsWith('//') || /[\\\s]/.test(decoded)) return fallback
    const url = new URL(decoded, 'https://local.invalid')
    if (url.origin !== 'https://local.invalid' || /^\/(?:(?:ja|ko)\/)?(?:api|login|register|forgot-password)(?:\/|$)/i.test(url.pathname)) return fallback
    return value
  } catch { return fallback }
}

export function createAuthTransaction(returnTo: unknown, rememberMe = false): AuthTransaction {
  return { state: randomBytes(32).toString('base64url'), nonce: randomBytes(32).toString('base64url'), verifier: randomBytes(48).toString('base64url'), returnTo: safeReturnPath(returnTo), rememberMe, expiresAt: Date.now() + 10 * 60_000, issuedAt: Date.now() }
}

export function parseSignInInput(value: unknown): { email: string; redirect: string; rememberMe: boolean } {
  const body = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  const email = typeof body.email === 'string' ? body.email.trim() : ''
  if (!email || email.length > 254 || /[\r\n]/.test(String(body.email)) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new CustomerAuthError(400, 'Please enter a valid email address.')
  }
  if (body.rememberMe !== undefined && typeof body.rememberMe !== 'boolean') {
    throw new CustomerAuthError(400, 'Invalid sign-in request.')
  }
  return { email, redirect: safeReturnPath(body.redirect), rememberMe: body.rememberMe === true }
}

export function authorizationUrl(endpoint: string, clientId: string, callback: string, tx: AuthTransaction, email?: string): string {
  const url = new URL(endpoint)
  url.search = new URLSearchParams({
    client_id: clientId, response_type: 'code', redirect_uri: callback,
    scope: 'openid email customer-account-api:full', state: tx.state, nonce: tx.nonce,
    // Persistence only controls our cookie. Every new OAuth login requests fresh authentication.
    prompt: 'login',
    code_challenge: createHash('sha256').update(tx.verifier).digest('base64url'), code_challenge_method: 'S256',
    locale: customerReturnLocale(tx.returnTo),
  }).toString()
  if (email) url.searchParams.set('login_hint', email)
  return url.toString()
}

export function verifyAuthState(tx: AuthTransaction | null, state: unknown): asserts tx is AuthTransaction {
  if (!tx || tx.expiresAt <= Date.now() || typeof state !== 'string' || Buffer.byteLength(state) !== Buffer.byteLength(tx.state)
    || !timingSafeEqual(Buffer.from(state), Buffer.from(tx.state))) throw new CustomerAuthError(400, 'Invalid or expired sign-in request.')
}

function encryptionKey(secret: string): Buffer {
  if (secret.length < 32) throw new CustomerAuthError(503, 'Customer sessions are not configured.')
  return createHash('sha256').update(secret).digest()
}

export function encryptSession(value: { expiresAt: number }, secret: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(secret), iv)
  const body = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()])
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64url')
}

export function decryptSession<T extends { expiresAt: number }>(value: string, secret: string): T | null {
  const key = encryptionKey(secret)
  try {
    const buffer = Buffer.from(value, 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', key, buffer.subarray(0, 12))
    decipher.setAuthTag(buffer.subarray(12, 28))
    const data = JSON.parse(Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]).toString('utf8')) as T
    return Number.isFinite(data.expiresAt) && data.expiresAt > Date.now() ? data : null
  } catch { return null }
}
