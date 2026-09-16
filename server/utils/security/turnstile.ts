import { Buffer } from 'node:buffer'

export const TURNSTILE_SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const TURNSTILE_TIMEOUT_MS = 10_000
const TURNSTILE_MAX_TOKEN_LENGTH = 2_048
const USER_RESPONSE_ERROR_CODES = new Set([
  'missing-input-response',
  'invalid-input-response',
  'timeout-or-duplicate',
])
const PROVIDER_ERROR_CODES = new Set([
  'missing-input-secret',
  'invalid-input-secret',
  'bad-request',
  'internal-error',
  'sitekey-secret-mismatch',
])

export type TurnstileAction = 'contact' | 'guest_order_lookup' | 'newsletter' | 'login'

export interface TurnstileVerification {
  provider: string
  token: unknown
  secret: string | undefined
  hostnames: string | undefined
  action: TurnstileAction
  remoteIp?: string
}

export interface TurnstileDependencies {
  fetch?: typeof globalThis.fetch
  timeoutSignal?: (milliseconds: number) => AbortSignal
}

export class TurnstileError extends Error {
  override readonly name = 'TurnstileError'

  constructor(readonly statusCode: 403 | 503) {
    super('Turnstile verification failed')
  }
}

function unavailable(): never {
  throw new TurnstileError(503)
}

function forbidden(): never {
  throw new TurnstileError(403)
}

export async function verifyTurnstile(
  verification: TurnstileVerification,
  dependencies: TurnstileDependencies = {},
): Promise<void> {
  const provider = verification.provider.trim()
  if (provider === 'none') return
  if (provider !== 'turnstile') unavailable()

  const secret = verification.secret
  const hostnames = new Set((verification.hostnames ?? '').split(',').map(value => value.trim()).filter(Boolean))
  if (!secret?.trim() || hostnames.size === 0) unavailable()

  const token = verification.token
  if (typeof token !== 'string' || !token.trim()
    || token.length > TURNSTILE_MAX_TOKEN_LENGTH
    || Buffer.byteLength(token, 'utf8') > TURNSTILE_MAX_TOKEN_LENGTH) forbidden()

  const form = new URLSearchParams({ secret, response: token })
  if (verification.remoteIp?.trim()) form.set('remoteip', verification.remoteIp.trim())

  let response: Response
  let result: unknown
  try {
    const timeoutSignal = dependencies.timeoutSignal ?? AbortSignal.timeout
    response = await (dependencies.fetch ?? globalThis.fetch)(TURNSTILE_SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: timeoutSignal(TURNSTILE_TIMEOUT_MS),
    })
    if (!response.ok) unavailable()
    result = await response.json()
  }
  catch (error) {
    if (error instanceof TurnstileError) throw error
    unavailable()
  }

  if (!result || typeof result !== 'object' || typeof (result as { success?: unknown }).success !== 'boolean') unavailable()
  const challenge = result as { success: boolean, action?: unknown, hostname?: unknown, 'error-codes'?: unknown }
  if (!challenge.success) {
    const codes = challenge['error-codes']
    if (!Array.isArray(codes) || codes.length === 0 || !codes.every(code => typeof code === 'string' && code)) unavailable()
    if (!codes.every(code => USER_RESPONSE_ERROR_CODES.has(code) || PROVIDER_ERROR_CODES.has(code))) unavailable()
    if (codes.every(code => USER_RESPONSE_ERROR_CODES.has(code))) forbidden()
    unavailable()
  }
  if (typeof challenge.action !== 'string' || typeof challenge.hostname !== 'string') unavailable()
  if (challenge.action !== verification.action || !hostnames.has(challenge.hostname)) forbidden()
}
