import { createHash } from 'node:crypto'
import type { Readable } from 'node:stream'
import { GuestOrderError } from './guest-order'

export function validateGuestOrderRequest(contentType: string | undefined, fetchSite: string | undefined, origin: string | undefined, siteUrl: string) {
  if (contentType?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw new GuestOrderError(415)
  let expected: string
  try { expected = new URL(siteUrl).origin } catch { throw new GuestOrderError(503) }
  if (fetchSite === 'cross-site' || (origin && origin !== expected)) throw new GuestOrderError(403)
}

export async function readGuestOrderBody(stream: Readable, contentLength?: string): Promise<unknown> {
  const rejectSize = () => { stream.resume(); throw new GuestOrderError(413) }
  if (Number(contentLength) > 4096) rejectSize()
  const chunks: Buffer[] = []
  let size = 0
  for await (const value of stream.iterator({ destroyOnReturn: false })) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
    size += chunk.length
    if (size > 4096) rejectSize()
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new GuestOrderError(400) }
}

/** Per-process protection. Distributed deployments also need shared ingress limits. */
export function createGuestOrderRateLimiter() {
  const buckets = new Map<string, { count: number; until: number }>()
  function allow(key: string, max: number, window: number, now: number) {
    for (const [id, entry] of buckets) if (entry.until <= now) buckets.delete(id)
    const hashed = createHash('sha256').update(key).digest('hex')
    const entry = buckets.get(hashed)
    if (entry) { if (entry.count >= max) return false; entry.count++; return true }
    if (buckets.size >= 10_000) return false
    buckets.set(hashed, { count: 1, until: now + window })
    return true
  }
  return {
    ip: (ip: string, now = Date.now()) => allow('global', 300, 60_000, now) && allow(`ip:${ip}`, 30, 900_000, now),
    email: (email: string, now = Date.now()) => allow(`email:${email.trim().toLowerCase()}`, 10, 900_000, now),
  }
}

export interface GuestCaptchaContext { ip: string }
export type GuestCaptchaVerifier = (token: string, context: GuestCaptchaContext) => Promise<boolean>

/** Future provider adapters must verify action, hostname, expiry and token replay at the vendor. */
export async function verifyGuestOrderCaptcha(provider: string, token: string | undefined, context: GuestCaptchaContext, verifier?: GuestCaptchaVerifier) {
  if (provider === 'none') return
  if (!verifier) throw new GuestOrderError(503)
  if (!token?.trim()) throw new GuestOrderError(403)
  let valid: boolean
  try { valid = await verifier(token, context) } catch { throw new GuestOrderError(503) }
  if (valid !== true) throw new GuestOrderError(403)
}
