import { createEvent } from 'h3'
import { describe, expect, it, vi } from 'vitest'
import logoutReturn from '../../../server/middleware/shopify-logout-return'

vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: vi.fn() }))

function request(path: string, locale?: string, method = 'GET') {
  const headers = new Map<string, unknown>()
  const event = createEvent({
    url: path, method,
    headers: { host: 'untrusted.example', ...(locale ? { cookie: `__Host-ozero_logout_locale=${encodeURIComponent(locale)}` } : {}) },
  } as never, {
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    setHeader: (name: string, value: unknown) => headers.set(name.toLowerCase(), value),
    end: () => undefined,
  } as never)
  return { event, headers }
}

describe('fixed Shopify logout return', () => {
  it.each([
    ['en', '/'], ['ja', '/ja'], ['ko', '/ko'], [undefined, '/'], ['https://evil.test', '/'],
  ])('returns locale %s to %s and consumes the private short-lived cookie', async (locale, home) => {
    const { event, headers } = request('/login?logged_out=1&redirect=https://evil.test', locale)
    await logoutReturn(event)
    expect(event.node.res.statusCode).toBe(303)
    expect(headers.get('location')).toBe(home)
    expect(headers.get('cache-control')).toBe('private, no-store')
    expect(headers.get('referrer-policy')).toBe('no-referrer')
    expect(String(headers.get('set-cookie'))).toContain('__Host-ozero_logout_locale=;')
    expect(String(headers.get('set-cookie'))).toContain('Max-Age=0')
  })

  it.each([
    ['/login', 'GET'], ['/login?logged_out=0', 'GET'], ['/account/orders?logged_out=1', 'GET'],
    ['/api/shopify/auth/callback?logged_out=1', 'GET'], ['/login?logged_out=1', 'POST'],
  ])('leaves %s (%s) untouched', async (path, method) => {
    const { event, headers } = request(path, 'ja', method)
    await logoutReturn(event)
    expect(headers.size).toBe(0)
  })
})
