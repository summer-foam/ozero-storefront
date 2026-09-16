import { isIP } from 'node:net'
import { createError, type H3Event } from 'h3'

export type TrustedClientIpHeader = 'cf-connecting-ip' | 'x-real-ip' | ''

function configurationError() {
  return createError({ statusCode: 503, statusMessage: 'Request security is unavailable.', message: 'Request security is unavailable.' })
}

function normalizedIp(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value !== value.trim() || value.includes(',') || !isIP(value)) {
    throw configurationError()
  }
  const mapped = value.startsWith('::ffff:') ? value.slice(7) : ''
  return mapped && isIP(mapped) === 4 ? mapped : value
}

export function resolveClientIp(event: H3Event, options: { trustedHeader?: TrustedClientIpHeader }): string {
  const trustedHeader = options.trustedHeader ?? ''
  if (trustedHeader !== '' && trustedHeader !== 'cf-connecting-ip' && trustedHeader !== 'x-real-ip') throw configurationError()
  if (!trustedHeader) return normalizedIp(event.node.req.socket.remoteAddress)

  const value = event.node.req.headers[trustedHeader]
  if (Array.isArray(value)) throw configurationError()
  return normalizedIp(value)
}
