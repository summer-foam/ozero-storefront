import { inspect } from 'node:util'
import { describe, expect, it } from 'vitest'
import { createSecurityRateLimiter } from '../../../server/utils/security/rate-limit'

describe('security rate limiter', () => {
  it('fails closed without a private HMAC key', () => {
    expect(() => createSecurityRateLimiter({ capacity: 10, hmacKey: '' })).toThrow(expect.objectContaining({ statusCode: 503 }))
  })

  it('allows requests up to the fixed-window limit and reports an accurate Retry-After', () => {
    let now = 0
    const limiter = createSecurityRateLimiter({ capacity: 10, hmacKey: 'test-only-private-hmac-key', now: () => now })
    const request = { scope: 'ip:contact', identifier: '203.0.113.5', limit: 2, windowMs: 2_500 }

    expect(limiter.consume(request)).toEqual({ allowed: true, retryAfterSeconds: 0 })
    expect(limiter.consume(request)).toEqual({ allowed: true, retryAfterSeconds: 0 })
    now = 1_001
    expect(limiter.consume(request)).toEqual({ allowed: false, retryAfterSeconds: 2 })
    now = 2_499
    expect(limiter.consume(request)).toEqual({ allowed: false, retryAfterSeconds: 1 })
  })

  it('starts a fresh window after expiry', () => {
    let now = 10
    const limiter = createSecurityRateLimiter({ capacity: 2, hmacKey: 'test-only-private-hmac-key', now: () => now })
    const request = { scope: 'email:login', identifier: 'person@example.com', limit: 1, windowMs: 1_000 }
    expect(limiter.consume(request).allowed).toBe(true)
    expect(limiter.consume(request).allowed).toBe(false)
    now = 1_010
    expect(limiter.consume(request)).toEqual({ allowed: true, retryAfterSeconds: 0 })
  })

  it('fails closed at capacity instead of evicting an unrelated active key', () => {
    let now = 0
    const limiter = createSecurityRateLimiter({ capacity: 1, hmacKey: 'test-only-private-hmac-key', now: () => now })
    const rule = { limit: 5, windowMs: 1_000 }
    expect(limiter.consume({ ...rule, scope: 'ip', identifier: '203.0.113.1' }).allowed).toBe(true)
    expect(limiter.consume({ ...rule, scope: 'ip', identifier: '203.0.113.2' })).toEqual({ allowed: false, retryAfterSeconds: 1 })
    expect(limiter.consume({ ...rule, scope: 'ip', identifier: '203.0.113.1' }).allowed).toBe(true)
    now = 1_000
    expect(limiter.consume({ ...rule, scope: 'ip', identifier: '203.0.113.2' }).allowed).toBe(true)
  })

  it('does not full-scan stored buckets when capacity is exhausted', () => {
    const limiter = createSecurityRateLimiter({ capacity: 1, hmacKey: 'test-only-private-hmac-key', now: () => 0 })
    const rule = { scope: 'ip', limit: 1, windowMs: 5_000 }
    limiter.consume({ ...rule, identifier: '203.0.113.1' })
    const entries = (limiter as unknown as { entries: Map<string, unknown> }).entries
    entries.values = () => { throw new Error('full map scan') }

    expect(limiter.consume({ ...rule, identifier: '203.0.113.2' })).toEqual({ allowed: false, retryAfterSeconds: 5 })
  })

  it('stores only HMAC-SHA-256 digests rather than raw identifiers', () => {
    const limiter = createSecurityRateLimiter({ capacity: 5, hmacKey: 'test-only-private-hmac-key', now: () => 0 })
    limiter.consume({ scope: 'cart', identifier: 'gid://shopify/Cart/private-secret', limit: 2, windowMs: 1_000 })
    limiter.consume({ scope: 'email', identifier: 'private@example.com', limit: 2, windowMs: 1_000 })

    const state = inspect(limiter, { depth: 8, showHidden: true })
    expect(state).not.toContain('gid://shopify/Cart/private-secret')
    expect(state).not.toContain('private@example.com')
    expect(new Set(state.match(/[a-f0-9]{64}/g))).toHaveLength(2)
  })

  it('keeps equal identifiers in different scopes independent', () => {
    const limiter = createSecurityRateLimiter({ capacity: 2, hmacKey: 'test-only-private-hmac-key', now: () => 0 })
    const base = { identifier: 'same-value', limit: 1, windowMs: 1_000 }
    expect(limiter.consume({ ...base, scope: 'ip' }).allowed).toBe(true)
    expect(limiter.consume({ ...base, scope: 'cart' }).allowed).toBe(true)
    expect(limiter.consume({ ...base, scope: 'ip' }).allowed).toBe(false)
  })
})
