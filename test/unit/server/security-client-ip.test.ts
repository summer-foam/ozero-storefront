import { createEvent, type H3Event } from 'h3'
import { describe, expect, it } from 'vitest'
import { resolveClientIp } from '../../../server/utils/security/client-ip'

function requestEvent(headers: Record<string, string | string[]> = {}, remoteAddress = '203.0.113.9'): H3Event {
  return createEvent({ headers, socket: { remoteAddress } } as never, { setHeader() {}, getHeader() {} } as never)
}

describe('trusted client IP resolver', () => {
  it('uses the socket address and ignores all unconfigured forwarding headers', () => {
    const event = requestEvent({
      'x-forwarded-for': '192.0.2.1',
      'cf-connecting-ip': '192.0.2.2',
      'x-real-ip': '192.0.2.3',
    })
    expect(resolveClientIp(event, {})).toBe('203.0.113.9')
  })

  it.each([
    ['cf-connecting-ip', '192.0.2.44'],
    ['x-real-ip', '2001:db8::44'],
  ] as const)('uses only the explicitly configured %s header', (trustedHeader, expected) => {
    const event = requestEvent({
      'cf-connecting-ip': trustedHeader === 'cf-connecting-ip' ? expected : '192.0.2.2',
      'x-real-ip': trustedHeader === 'x-real-ip' ? expected : '192.0.2.3',
      'x-forwarded-for': '192.0.2.4',
    })
    expect(resolveClientIp(event, { trustedHeader })).toBe(expected)
  })

  it.each(['', 'not-an-ip', '192.0.2.1, 192.0.2.2'])('rejects malformed or multiple trusted values: %s', value => {
    expect(() => resolveClientIp(requestEvent({ 'cf-connecting-ip': value }), { trustedHeader: 'cf-connecting-ip' })).toThrow(expect.objectContaining({ statusCode: 503 }))
  })

  it('rejects a repeated trusted header represented as multiple values', () => {
    expect(() => resolveClientIp(requestEvent({ 'x-real-ip': ['192.0.2.1', '192.0.2.2'] }), { trustedHeader: 'x-real-ip' })).toThrow(expect.objectContaining({ statusCode: 503 }))
  })

  it('rejects unsupported trusted-header configuration and never accepts X-Forwarded-For', () => {
    const event = requestEvent({ 'x-forwarded-for': '192.0.2.10' })
    expect(() => resolveClientIp(event, { trustedHeader: 'x-forwarded-for' as never })).toThrow(expect.objectContaining({ statusCode: 503 }))
  })

  it('fails closed on a missing or malformed socket address', () => {
    expect(() => resolveClientIp(requestEvent({}, ''), {})).toThrow(expect.objectContaining({ statusCode: 503 }))
    expect(() => resolveClientIp(requestEvent({}, 'not-an-ip'), {})).toThrow(expect.objectContaining({ statusCode: 503 }))
  })

  it('normalizes IPv4-mapped socket addresses', () => {
    expect(resolveClientIp(requestEvent({}, '::ffff:203.0.113.9'), {})).toBe('203.0.113.9')
  })
})
