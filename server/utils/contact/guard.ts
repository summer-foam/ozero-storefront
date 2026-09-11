import { createHash } from 'node:crypto'
import { isIP } from 'node:net'
import type { Readable } from 'node:stream'
import type { ContactAttachment, ContactErrorCode, ContactFormErrors, ContactFormInput, ContactSubmission } from '~~/types/contact'
import { CONTACT_MAX_ATTACHMENT_BYTES, CONTACT_MAX_FILES, hasContactHoneypot, normalizeContactForm, validateContactForm } from '~~/utils/contact'

export const CONTACT_MAX_BODY_BYTES = 14_000_000

export class ContactError extends Error {
  constructor(readonly statusCode: number, readonly code: ContactErrorCode, readonly errors?: ContactFormErrors) {
    super('Contact request failed')
  }
}

export function validateContactRequest(contentType: string | undefined, fetchSite: string | undefined, origin: string | undefined, siteUrl: string): void {
  if (contentType?.split(';')[0]?.trim().toLowerCase() !== 'application/json') throw new ContactError(415, 'invalid')
  let expected: string
  try { expected = new URL(siteUrl).origin } catch { throw new ContactError(503, 'unavailable') }
  if (!origin || origin !== expected || fetchSite === 'cross-site') throw new ContactError(403, 'invalid')
}

export async function readContactBody(stream: Readable, contentLength?: string): Promise<unknown> {
  const declared = contentLength === undefined ? undefined : Number(contentLength)
  if (declared !== undefined && (!Number.isFinite(declared) || declared < 0)) throw new ContactError(400, 'invalid')
  const rejectSize = () => { stream.resume(); throw new ContactError(413, 'tooLarge') }
  if (declared !== undefined && declared > CONTACT_MAX_BODY_BYTES) rejectSize()
  const chunks: Buffer[] = []
  let size = 0
  for await (const value of stream.iterator({ destroyOnReturn: false })) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
    size += chunk.length
    if (size > CONTACT_MAX_BODY_BYTES) rejectSize()
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new ContactError(400, 'invalid') }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function matchesSignature(type: ContactAttachment['type'], bytes: Buffer): boolean {
  if (type === 'image/jpeg') return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (type === 'image/png') return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  return bytes.length >= 12 && bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP'
}

function safeFilename(value: string, index: number, type: ContactAttachment['type']): string {
  const leaf = value.replace(/\\/g, '/').split('/').pop()?.split('').filter(char => {
    const code = char.charCodeAt(0)
    return code > 31 && code !== 127
  }).join('').trim() || ''
  const extension = type === 'image/jpeg' ? 'jpg' : type === 'image/png' ? 'png' : 'webp'
  const base = leaf.replace(/\.[^.]*$/, '').replace(/[^\p{L}\p{N}._ -]/gu, '_').replace(/^\.+|\.+$/g, '').trim()
  const safe = (base || `attachment-${index + 1}`).slice(0, 99 - extension.length)
  return `${safe}.${extension}`
}

function validateAttachments(value: unknown): ContactAttachment[] {
  if (!Array.isArray(value)) throw new ContactError(400, 'invalid')
  if (value.length > CONTACT_MAX_FILES) throw new ContactError(413, 'tooManyFiles')
  const result: ContactAttachment[] = []
  let total = 0
  for (const [index, raw] of value.entries()) {
    if (!isRecord(raw) || typeof raw.filename !== 'string' || raw.filename.length > 255
      || !['image/jpeg', 'image/png', 'image/webp'].includes(String(raw.type))
      || typeof raw.content !== 'string' || !raw.content || raw.content.length % 4 !== 0) {
      throw new ContactError(400, 'fileType')
    }
    const type = raw.type as ContactAttachment['type']
    const bytes = Buffer.from(raw.content, 'base64')
    if (bytes.toString('base64') !== raw.content || !matchesSignature(type, bytes)) throw new ContactError(400, 'fileType')
    total += bytes.length
    if (total > CONTACT_MAX_ATTACHMENT_BYTES) throw new ContactError(413, 'tooLarge')
    result.push({ filename: safeFilename(raw.filename, index, type), type, content: raw.content })
  }
  return result
}

export function validateContactSubmission(value: unknown): ContactSubmission {
  if (!isRecord(value)) throw new ContactError(400, 'invalid')
  const fields = value as Partial<Record<keyof ContactFormInput, unknown>>
  const errors = validateContactForm(fields)
  if (Object.keys(errors).length) throw new ContactError(400, 'invalid', errors)
  if (typeof value.requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.requestId)) throw new ContactError(400, 'invalid')
  const input = normalizeContactForm(fields as ContactFormInput)
  if (hasContactHoneypot(input)) throw new ContactError(400, 'invalid')
  return { ...input, requestId: value.requestId.toLowerCase(), attachments: validateAttachments(value.attachments) }
}

const trustedClientIpHeaders = new Set(['x-real-ip', 'cf-connecting-ip'])
export const isTrustedContactClientIpHeader = (value: string): boolean => trustedClientIpHeaders.has(value.trim().toLowerCase())

export function resolveContactClientIp(socketIp: string | undefined, configuredHeader = '', configuredValue?: string): string {
  const header = configuredHeader.trim().toLowerCase()
  if (header && !isTrustedContactClientIpHeader(header)) throw new ContactError(503, 'unavailable')
  const value = (header ? configuredValue : socketIp)?.trim()
  if (!value || !isIP(value)) throw new ContactError(503, 'unavailable')
  return value.startsWith('::ffff:') && isIP(value.slice(7)) === 4 ? value.slice(7) : value
}

/** Per-process protection. Multi-instance deployments also need an ingress or shared-store limit. */
export function createContactRateLimiter() {
  const buckets = new Map<string, { count: number; until: number }>()
  return {
    allow(ip: string, now = Date.now()) {
      for (const [key, entry] of buckets) if (entry.until <= now) buckets.delete(key)
      const key = createHash('sha256').update(ip).digest('hex')
      const entry = buckets.get(key)
      if (entry) { if (entry.count >= 5) return false; entry.count++; return true }
      if (buckets.size >= 10_000) return false
      buckets.set(key, { count: 1, until: now + 900_000 })
      return true
    },
  }
}

export interface ContactCaptchaContext { ip: string }
export type ContactCaptchaVerifier = (token: string, context: ContactCaptchaContext) => Promise<boolean>

/** An adapter must verify provider action, hostname, expiry and token replay before returning true. */
export async function verifyContactCaptcha(provider: string, token: string | undefined, context: ContactCaptchaContext, verifier?: ContactCaptchaVerifier): Promise<void> {
  if (!provider.trim() || provider === 'none') return
  if (!verifier) throw new ContactError(503, 'unavailable')
  if (!token?.trim()) throw new ContactError(403, 'captchaRequired')
  let valid: boolean
  try { valid = await verifier(token, context) } catch { throw new ContactError(503, 'unavailable') }
  if (valid !== true) throw new ContactError(403, 'captchaFailed')
}
