// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createEvent, defineEventHandler, getQuery } from 'h3'
import { afterEach, describe, expect, it, vi } from 'vitest'
vi.mock('#app', async original => ({ ...await original<typeof import('#app')>(), useRuntimeConfig: () => globalThis.useRuntimeConfig() }))
vi.mock('h3', async original => ({ ...await original<typeof import('h3')>(), readBody: (...args: unknown[]) => (globalThis as typeof globalThis & { readBody: (...values: unknown[]) => unknown }).readBody(...args) }))
const { runtime } = vi.hoisted(() => ({ runtime: { public: { useMock: undefined as unknown }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } } }))
mockNuxtImport('useRuntimeConfig', () => () => runtime)

function event() {
  const headers = new Map<string, unknown>()
  return createEvent({ url: '/?mock=true&provider=paypal&orderNumber=REAL-1', headers: {} } as Parameters<typeof createEvent>[0], {
    getHeader: (name: string) => headers.get(name.toLowerCase()),
    setHeader: (name: string, value: unknown) => headers.set(name.toLowerCase(), value),
  } as unknown as Parameters<typeof createEvent>[1])
}
afterEach(() => vi.unstubAllGlobals())

describe('retired payment routes', () => {
  it.each([true, false, undefined, 'false'])('cannot simulate a transaction with useMock=%s', async useMock => {
    runtime.public.useMock = useMock
    const readBody = vi.fn().mockResolvedValue({ provider: 'paypal', amount: 1, total: 1 })
    vi.stubGlobal('defineEventHandler', defineEventHandler)
    vi.stubGlobal('getQuery', getQuery)
    vi.stubGlobal('readBody', readBody)
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { useMock } }))
    const routes = await Promise.all([
      import('../../../server/api/checkout/create.post'),
      import('../../../server/api/payment/express.post'),
      import('../../../server/api/payment/status.get'),
    ])
    for (const route of routes) {
      const request = event()
      await expect(Promise.resolve().then(() => route.default(request))).rejects.toMatchObject({
        statusCode: 410, data: { code: 'LEGACY_PAYMENT_DISABLED' },
      })
      expect(request.node.res.getHeader('cache-control')).toBe('no-store')
    }
    expect(readBody).not.toHaveBeenCalled()
  })
})
