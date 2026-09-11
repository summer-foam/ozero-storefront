import { Readable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import { createGuestOrderRateLimiter, readGuestOrderBody, validateGuestOrderRequest, verifyGuestOrderCaptcha } from '../../../server/utils/shopify/guest-order-guard'

describe('guest order request boundary', () => {
  it('only accepts same-origin JSON requests', () => {
    expect(() => validateGuestOrderRequest('application/json; charset=utf-8', 'same-origin', 'https://www.ozero.com', 'https://www.ozero.com')).not.toThrow()
    expect(() => validateGuestOrderRequest('text/plain', undefined, undefined, 'https://www.ozero.com')).toThrow()
    expect(() => validateGuestOrderRequest('application/json', 'cross-site', undefined, 'https://www.ozero.com')).toThrow()
    expect(() => validateGuestOrderRequest('application/json', 'same-site', 'https://evil.ozero.com', 'https://www.ozero.com')).toThrow()
  })
  it('bounds actual body bytes as well as advertised size and rejects invalid JSON', async () => {
    await expect(readGuestOrderBody(Readable.from(['{"orderNumber":"1001"}']))).resolves.toEqual({ orderNumber: '1001' })
    await expect(readGuestOrderBody(Readable.from(['{}']), '4097')).rejects.toMatchObject({ statusCode: 413 })
    await expect(readGuestOrderBody(Readable.from([Buffer.alloc(4096), Buffer.from('x')]))).rejects.toMatchObject({ statusCode: 413 })
    await expect(readGuestOrderBody(Readable.from(['{']))).rejects.toMatchObject({ statusCode: 400 })
  })
  it('limits IP and email independently, normalizes email and resets expired windows', () => {
    const limit = createGuestOrderRateLimiter()
    for (let i = 0; i < 10; i++) expect(limit.email('SHOPPER@example.com', 0)).toBe(true)
    expect(limit.email('shopper@example.com', 1)).toBe(false)
    expect(limit.email('other@example.com', 1)).toBe(true)
    for (let i = 0; i < 30; i++) expect(limit.ip('127.0.0.1', 0)).toBe(true)
    expect(limit.ip('127.0.0.1', 1)).toBe(false)
    expect(limit.ip('127.0.0.2', 1)).toBe(true)
    expect(limit.email('shopper@example.com', 900_000)).toBe(true)
    expect(limit.ip('127.0.0.1', 900_000)).toBe(true)
  })
  it('leaves CAPTCHA disabled by default but fails closed for an enabled unwired provider', async () => {
    await expect(verifyGuestOrderCaptcha('none', undefined, { ip: '127.0.0.1' })).resolves.toBeUndefined()
    await expect(verifyGuestOrderCaptcha('turnstile', 'token', { ip: '127.0.0.1' })).rejects.toMatchObject({ statusCode: 503 })
  })
  it('requires a valid server-verified token and converts verification errors safely', async () => {
    const verify = vi.fn().mockResolvedValue(false)
    await expect(verifyGuestOrderCaptcha('custom', '', { ip: '127.0.0.1' }, verify)).rejects.toMatchObject({ statusCode: 403 })
    expect(verify).not.toHaveBeenCalled()
    await expect(verifyGuestOrderCaptcha('custom', 'bad', { ip: '127.0.0.1' }, verify)).rejects.toMatchObject({ statusCode: 403 })
    verify.mockResolvedValue(true)
    await expect(verifyGuestOrderCaptcha('custom', 'good', { ip: '127.0.0.1' }, verify)).resolves.toBeUndefined()
    verify.mockRejectedValue(new Error('private-vendor-key'))
    await expect(verifyGuestOrderCaptcha('custom', 'good', { ip: '127.0.0.1' }, verify)).rejects.toMatchObject({ statusCode: 503, message: 'Guest order lookup unavailable' })
  })
})
