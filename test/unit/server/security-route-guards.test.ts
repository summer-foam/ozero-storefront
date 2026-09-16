import { Readable } from 'node:stream'
import { createError, createEvent } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import { createSecurityRateLimiter } from '../../../server/utils/security/rate-limit'
import { guardPublicMutation, type PublicMutationGuardOptions } from '../../../server/utils/security/route-guards'

function requestEvent(body: Readable, headers: Record<string, string> = {}) {
  const responseHeaders = new Map<string, string>()
  const request = body as Readable & { headers: Record<string, string>, socket: { remoteAddress: string } }
  request.headers = {
    'content-type': 'application/json',
    origin: 'https://shop.test',
    'sec-fetch-site': 'same-origin',
    ...headers,
  }
  request.socket = { remoteAddress: '203.0.113.8' }
  const event = createEvent(request as never, {
    setHeader(name: string, value: string | number) { responseHeaders.set(name.toLowerCase(), String(value)) },
    getHeader(name: string) { return responseHeaders.get(name.toLowerCase()) },
  } as never)
  return { event, responseHeaders }
}

function options<T>(overrides: Partial<PublicMutationGuardOptions<T>> = {}): PublicMutationGuardOptions<T> {
  return {
    allowedOrigin: 'https://shop.test',
    maxBytes: 256,
    limiter: createSecurityRateLimiter({ capacity: 20, hmacKey: 'test-only-private-hmac-key', now: () => 0 }),
    ipLimits: ip => [{ scope: 'ip:mutation', identifier: ip, limit: 10, windowMs: 60_000 }],
    ...overrides,
  }
}

describe('public mutation guard composition', () => {
  it('sets no-store before failing closed on missing origin configuration', async () => {
    const { event, responseHeaders } = requestEvent(Readable.from(['{}']))
    await expect(guardPublicMutation(event, options({ allowedOrigin: '' }), () => 'unreachable')).rejects.toMatchObject({ statusCode: 503 })
    expect(responseHeaders.get('cache-control')).toBe('no-store')
  })

  it('validates the request envelope before resolving or limiting the client IP', async () => {
    const { event } = requestEvent(Readable.from(['{}']), { 'content-type': 'text/plain', 'cf-connecting-ip': 'not-an-ip' })
    await expect(guardPublicMutation(event, options({ trustedHeader: 'cf-connecting-ip' }), () => 'unreachable')).rejects.toMatchObject({ statusCode: 415 })
  })

  it('resolves a deferred limiter only after envelope validation', async () => {
    const unavailable = createError({ statusCode: 503, statusMessage: 'Request security is unavailable.' })
    const resolveLimiter = vi.fn(() => { throw unavailable })
    const invalid = requestEvent(Readable.from(['{}']), { 'content-type': 'text/plain' })

    await expect(guardPublicMutation(invalid.event, options({
      limiter: resolveLimiter,
    }), () => 'unreachable')).rejects.toMatchObject({ statusCode: 415 })
    expect(invalid.responseHeaders.get('cache-control')).toBe('no-store')
    expect(resolveLimiter).not.toHaveBeenCalled()

    const valid = requestEvent(Readable.from(['{}']))
    await expect(guardPublicMutation(valid.event, options({
      limiter: resolveLimiter,
    }), () => 'unreachable')).rejects.toBe(unavailable)
    expect(valid.responseHeaders.get('cache-control')).toBe('no-store')
    expect(resolveLimiter).toHaveBeenCalledTimes(1)
  })

  it('applies cheap IP limits before Content-Length validation or body consumption', async () => {
    let now = 0
    let consumed = false
    const limiter = createSecurityRateLimiter({ capacity: 5, hmacKey: 'test-only-private-hmac-key', now: () => now })
    const ipLimits = (ip: string) => [{ scope: 'ip:contact', identifier: ip, limit: 1, windowMs: 2_500 }]
    limiter.consume(ipLimits('203.0.113.8')[0]!)
    now = 1_001
    const body = Readable.from((async function* () { consumed = true; yield '{}' })())
    const { event, responseHeaders } = requestEvent(body, { 'content-length': '999' })

    const beforeBody = vi.fn()
    await expect(guardPublicMutation(event, options({ limiter, ipLimits, maxBytes: 5, beforeBody }), () => 'unreachable')).rejects.toMatchObject({ statusCode: 429 })
    expect(consumed).toBe(false)
    expect(beforeBody).not.toHaveBeenCalled()
    expect(responseHeaders.get('retry-after')).toBe('2')
  })

  it('acquires immediately before body reading and releases before business limits', async () => {
    const lifecycle: string[] = []
    const body = Readable.from((async function* () { lifecycle.push('read'); yield '{"email":"person@example.com"}' })())
    const { event } = requestEvent(body)

    await expect(guardPublicMutation<{ email: string }, string>(event, options({
      beforeBody: () => {
        lifecycle.push('acquire')
        return () => { lifecycle.push('release') }
      },
      businessLimits: () => { lifecycle.push('business'); return [] },
    }), () => { lifecycle.push('handler'); return 'saved' })).resolves.toBe('saved')

    expect(lifecycle).toEqual(['acquire', 'read', 'release', 'business', 'handler'])
  })

  it.each([
    ['malformed JSON', Readable.from(['{']), 256, 400],
    ['oversized JSON', Readable.from(['123456']), 5, 413],
  ])('releases the before-body lifecycle after %s', async (_label, body, maxBytes, statusCode) => {
    const release = vi.fn()
    const { event } = requestEvent(body)

    await expect(guardPublicMutation(event, options({ beforeBody: () => release, maxBytes }), () => 'unreachable'))
      .rejects.toMatchObject({ statusCode })
    expect(release).toHaveBeenCalledOnce()
  })

  it('parses bounded JSON before applying business-key limits and never calls the handler when denied', async () => {
    const limiter = createSecurityRateLimiter({ capacity: 5, hmacKey: 'test-only-private-hmac-key', now: () => 0 })
    const businessRule = { scope: 'email:newsletter', identifier: 'person@example.com', limit: 1, windowMs: 10_000 }
    limiter.consume(businessRule)
    const handler = vi.fn()
    const { event, responseHeaders } = requestEvent(Readable.from(['{"email":"person@example.com"}']))

    await expect(guardPublicMutation<{ email: string }, unknown>(event, options({
      limiter,
      businessLimits: body => [{ ...businessRule, identifier: body.email.toLowerCase() }],
    }), handler)).rejects.toMatchObject({ statusCode: 429 })
    expect(responseHeaders.get('retry-after')).toBe('10')
    expect(handler).not.toHaveBeenCalled()
  })

  it('passes only the parsed body and trusted client IP to the endpoint handler', async () => {
    const handler = vi.fn(({ body, clientIp }: { body: { action: string }, clientIp: string }) => `${body.action}:${clientIp}`)
    const { event, responseHeaders } = requestEvent(Readable.from(['{"action":"save"}']), { 'cf-connecting-ip': '192.0.2.8' })

    await expect(guardPublicMutation(event, options({ trustedHeader: 'cf-connecting-ip' }), handler)).resolves.toBe('save:192.0.2.8')
    expect(handler).toHaveBeenCalledExactlyOnceWith({ body: { action: 'save' }, clientIp: '192.0.2.8' })
    expect(responseHeaders.get('cache-control')).toBe('no-store')
  })
})
