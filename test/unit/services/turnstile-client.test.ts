// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"disableJavaScriptFileLoading":true}}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

describe('Turnstile client loader', () => {
  beforeEach(() => {
    vi.resetModules()
    document.querySelectorAll(`script[src="${SCRIPT_URL}"]`).forEach(script => script.remove())
    delete (window as Window & { turnstile?: unknown }).turnstile
  })

  afterEach(() => {
    vi.restoreAllMocks()
    document.querySelectorAll(`script[src="${SCRIPT_URL}"]`).forEach(script => script.remove())
    delete (window as Window & { turnstile?: unknown }).turnstile
  })

  it('loads the canonical explicit-render script once for concurrent callers', async () => {
    const append = vi.spyOn(document.head, 'append').mockImplementation(() => undefined)
    const { loadTurnstile } = await import('~~/services/security/turnstile-client')
    const first = loadTurnstile()
    const second = loadTurnstile()
    const script = append.mock.calls[0]?.[0] as HTMLScriptElement
    const api = {
      render: vi.fn(),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    }

    expect(append).toHaveBeenCalledTimes(1)
    expect(script).toBeInstanceOf(HTMLScriptElement)
    expect(script.src).toBe(SCRIPT_URL)

    ;(window as Window & { turnstile: typeof api }).turnstile = api
    script.dispatchEvent(new Event('load'))

    await expect(first).resolves.toBe(api)
    await expect(second).resolves.toBe(api)
    expect(append).toHaveBeenCalledTimes(1)
  })
})
