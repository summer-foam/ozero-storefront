// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"disableJavaScriptFileLoading":true}}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

describe('Turnstile client loader', () => {
  beforeEach(() => {
    vi.useRealTimers()
    vi.resetModules()
    document.querySelectorAll(`script[src="${SCRIPT_URL}"]`).forEach(script => script.remove())
    delete (window as Window & { turnstile?: unknown }).turnstile
  })

  afterEach(() => {
    vi.useRealTimers()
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

  it('replaces a pre-existing canonical script when no client API is available', async () => {
    const stale = document.createElement('script')
    stale.src = SCRIPT_URL
    const remove = vi.spyOn(stale, 'remove')
    vi.spyOn(document, 'querySelector').mockReturnValueOnce(stale)
    const append = vi.spyOn(document.head, 'append').mockImplementation(() => undefined)
    const { loadTurnstile } = await import('~~/services/security/turnstile-client')

    const loading = loadTurnstile()
    const replacement = append.mock.calls[0]?.[0] as HTMLScriptElement
    const api = {
      render: vi.fn(),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    }

    expect(replacement).toBeInstanceOf(HTMLScriptElement)
    expect(replacement).not.toBe(stale)
    expect(remove).toHaveBeenCalledOnce()

    ;(window as Window & { turnstile: typeof api }).turnstile = api
    replacement.dispatchEvent(new Event('load'))
    await expect(loading).resolves.toBe(api)
  })

  it('times out a stalled script load and permits a later successful retry', async () => {
    vi.useFakeTimers()
    const append = vi.spyOn(document.head, 'append').mockImplementation(() => undefined)
    const { loadTurnstile } = await import('~~/services/security/turnstile-client')
    let timedOut: Error | undefined

    void loadTurnstile().catch((error: Error) => { timedOut = error })
    const stalled = append.mock.calls[0]?.[0] as HTMLScriptElement
    const remove = vi.spyOn(stalled, 'remove')
    await vi.advanceTimersByTimeAsync(30_000)

    expect(timedOut).toMatchObject({ message: 'Turnstile script load timed out' })
    expect(remove).toHaveBeenCalledOnce()

    const retry = loadTurnstile()
    const replacement = append.mock.calls[1]?.[0] as HTMLScriptElement
    const api = {
      render: vi.fn(),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    }
    ;(window as Window & { turnstile: typeof api }).turnstile = api
    replacement.dispatchEvent(new Event('load'))

    await expect(retry).resolves.toBe(api)
    expect(append).toHaveBeenCalledTimes(2)
  })

  it('permits a successful retry after a script error', async () => {
    const append = vi.spyOn(document.head, 'append').mockImplementation(() => undefined)
    const { loadTurnstile } = await import('~~/services/security/turnstile-client')
    const first = loadTurnstile()
    const failedScript = append.mock.calls[0]?.[0] as HTMLScriptElement
    const failure = expect(first).rejects.toThrow('Unable to load Turnstile')

    failedScript.dispatchEvent(new Event('error'))
    await failure

    const retry = loadTurnstile()
    const replacement = append.mock.calls[1]?.[0] as HTMLScriptElement
    const api = {
      render: vi.fn(),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    }
    ;(window as Window & { turnstile: typeof api }).turnstile = api
    replacement.dispatchEvent(new Event('load'))

    await expect(retry).resolves.toBe(api)
    expect(replacement).not.toBe(failedScript)
    expect(append).toHaveBeenCalledTimes(2)
  })

  it('permits a successful retry after synchronous script insertion failure', async () => {
    const append = vi.spyOn(document.head, 'append')
      .mockImplementationOnce(() => { throw new Error('insertion blocked') })
      .mockImplementation(() => undefined)
    const { loadTurnstile } = await import('~~/services/security/turnstile-client')

    await expect(loadTurnstile()).rejects.toThrow('Unable to load Turnstile')

    const retry = loadTurnstile()
    expect(append).toHaveBeenCalledTimes(2)
    const replacement = append.mock.calls[1]?.[0] as HTMLScriptElement
    const api = {
      render: vi.fn(),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    }
    ;(window as Window & { turnstile: typeof api }).turnstile = api
    replacement.dispatchEvent(new Event('load'))

    await expect(retry).resolves.toBe(api)
    expect(append).toHaveBeenCalledTimes(2)
  })
})
