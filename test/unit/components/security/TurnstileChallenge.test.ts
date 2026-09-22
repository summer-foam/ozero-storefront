// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TurnstileChallenge from '~~/components/security/TurnstileChallenge.client.vue'

interface RenderOptions {
  sitekey: string
  action: string
  execution?: 'render' | 'execute'
  retry: 'never'
  'refresh-expired': 'never'
  'refresh-timeout'?: 'never'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': (code?: string) => void
  'timeout-callback': () => void
  'unsupported-callback': () => void
}

const client = vi.hoisted(() => ({ loadTurnstile: vi.fn() }))
vi.mock('~~/services/security/turnstile-client', () => client)

const wrappers: ReturnType<typeof mount>[] = []
let optionsByWidget: Map<string, RenderOptions>
let api: {
  render: ReturnType<typeof vi.fn>
  execute: ReturnType<typeof vi.fn>
  reset: ReturnType<typeof vi.fn>
  remove: ReturnType<typeof vi.fn>
}

function renderChallenge(props: {
  siteKey?: string
  action?: 'contact' | 'guest_order_lookup' | 'newsletter' | 'login'
  mode?: 'managed' | 'invisible'
  resetKey?: number
} = {}) {
  const wrapper = mount(TurnstileChallenge, {
    props: {
      siteKey: 'test-site-key',
      action: 'newsletter',
      mode: 'invisible',
      ...props,
    },
  })
  wrappers.push(wrapper)
  return wrapper
}

function exposed(wrapper: ReturnType<typeof mount>) {
  return wrapper.vm as unknown as {
    execute: () => Promise<string>
    reset: () => void
  }
}

beforeEach(() => {
  optionsByWidget = new Map()
  let nextWidget = 0
  api = {
    render: vi.fn((_container: HTMLElement, options: RenderOptions) => {
      const widgetId = `widget-${++nextWidget}`
      optionsByWidget.set(widgetId, options)
      return widgetId
    }),
    execute: vi.fn(),
    reset: vi.fn(),
    remove: vi.fn(),
  }
  client.loadTurnstile.mockReset().mockResolvedValue(api)
})

afterEach(() => {
  wrappers.splice(0).forEach(wrapper => wrapper.unmount())
})

describe('TurnstileChallenge', () => {
  it('defers loading an Invisible challenge until its first execution', async () => {
    const wrapper = renderChallenge()
    await flushPromises()

    expect(client.loadTurnstile).not.toHaveBeenCalled()
    expect(api.render).not.toHaveBeenCalled()

    const token = exposed(wrapper).execute()
    await flushPromises()

    expect(client.loadTurnstile).toHaveBeenCalledOnce()
    expect(api.render).toHaveBeenCalledOnce()
    expect(api.execute).toHaveBeenCalledWith('widget-1')
    optionsByWidget.get('widget-1')?.callback('deferred-token')
    await expect(token).resolves.toBe('deferred-token')
  })

  it('explicitly renders independent widget IDs for multiple instances', async () => {
    const footer = renderChallenge({ siteKey: 'footer-key', action: 'newsletter' })
    const popup = renderChallenge({ siteKey: 'popup-key', action: 'login' })
    const footerToken = exposed(footer).execute()
    const popupToken = exposed(popup).execute()
    await flushPromises()

    expect(api.render).toHaveBeenCalledTimes(2)
    expect(api.render.mock.calls[0]?.[0]).toBe(footer.element)
    expect(api.render.mock.calls[1]?.[0]).toBe(popup.element)
    expect(optionsByWidget.get('widget-1')).toMatchObject({
      sitekey: 'footer-key',
      action: 'newsletter',
      execution: 'execute',
      retry: 'never',
      'refresh-expired': 'never',
    })
    expect(optionsByWidget.get('widget-2')).toMatchObject({
      sitekey: 'popup-key',
      action: 'login',
      execution: 'execute',
    })

    expect(optionsByWidget.get('widget-1')).not.toHaveProperty('refresh-timeout')
    expect(optionsByWidget.get('widget-2')).not.toHaveProperty('refresh-timeout')

    expect(api.execute).toHaveBeenNthCalledWith(1, 'widget-1')
    expect(api.execute).toHaveBeenNthCalledWith(2, 'widget-2')

    optionsByWidget.get('widget-1')?.callback('footer-token')
    optionsByWidget.get('widget-2')?.callback('popup-token')
    await expect(footerToken).resolves.toBe('footer-token')
    await expect(popupToken).resolves.toBe('popup-token')
  })

  it('emits a Managed verification token without consuming it', async () => {
    const wrapper = renderChallenge({ action: 'contact', mode: 'managed' })
    await flushPromises()

    expect(wrapper.emitted('ready')).toHaveLength(1)
    expect(optionsByWidget.get('widget-1')).toMatchObject({
      action: 'contact',
      execution: 'render',
      'refresh-timeout': 'never',
    })
    optionsByWidget.get('widget-1')?.callback('managed-token')

    expect(wrapper.emitted('verified')).toEqual([['managed-token']])
    expect(api.reset).not.toHaveBeenCalled()
  })

  it('emits recoverable Managed expiry, provider error, and unsupported events', async () => {
    const wrapper = renderChallenge({ action: 'guest_order_lookup', mode: 'managed' })
    await flushPromises()
    const options = optionsByWidget.get('widget-1')!

    options['expired-callback']()
    options['error-callback']('provider-error')
    options['unsupported-callback']()

    expect(wrapper.emitted('ready')).toHaveLength(1)
    expect(wrapper.emitted('expired')).toHaveLength(1)
    expect(wrapper.emitted('error')).toHaveLength(2)
    expect(api.reset).toHaveBeenCalledTimes(3)
  })

  it('emits a Managed load failure without reporting ready', async () => {
    client.loadTurnstile.mockRejectedValueOnce(new Error('script blocked'))

    const wrapper = renderChallenge({ action: 'contact', mode: 'managed' })
    await flushPromises()

    expect(wrapper.emitted('ready')).toBeUndefined()
    expect(wrapper.emitted('error')?.[0]?.[0]).toMatchObject({ message: 'script blocked' })
  })

  it('executes for a fresh Invisible token and resets after each use', async () => {
    const wrapper = renderChallenge()

    const first = exposed(wrapper).execute()
    await flushPromises()
    expect(api.execute).toHaveBeenLastCalledWith('widget-1')
    optionsByWidget.get('widget-1')?.callback('first-token')
    await expect(first).resolves.toBe('first-token')
    expect(api.reset).toHaveBeenLastCalledWith('widget-1')

    const second = exposed(wrapper).execute()
    expect(api.execute).toHaveBeenCalledTimes(2)
    expect(api.execute).toHaveBeenLastCalledWith('widget-2')
    optionsByWidget.get('widget-2')?.callback('second-token')
    await expect(second).resolves.toBe('second-token')
    expect(api.reset).toHaveBeenCalledTimes(2)
    expect(api.reset).toHaveBeenLastCalledWith('widget-2')
  })

  it('ignores a success callback captured by a prior Invisible execution', async () => {
    const wrapper = renderChallenge()
    const first = exposed(wrapper).execute()
    await flushPromises()
    const firstOptions = optionsByWidget.get('widget-1')!

    firstOptions.callback('first-token')
    await expect(first).resolves.toBe('first-token')

    const second = exposed(wrapper).execute()
    let result: string | undefined
    void second.then(token => { result = token })

    firstOptions.callback('stale-token')
    await flushPromises()
    expect(result).toBeUndefined()

    const currentOptions = optionsByWidget.get('widget-2')
    if (!currentOptions) {
      exposed(wrapper).reset()
      await second.catch(() => undefined)
    }
    expect(currentOptions).toBeDefined()
    currentOptions?.callback('fresh-token')
    if (currentOptions) await expect(second).resolves.toBe('fresh-token')
  })

  it.each([
    ['expiry', (options: RenderOptions) => options['expired-callback']()],
    ['error', (options: RenderOptions) => options['error-callback']('stale-provider-code')],
    ['timeout', (options: RenderOptions) => options['timeout-callback']()],
    ['unsupported', (options: RenderOptions) => options['unsupported-callback']?.()],
  ])('ignores a stale %s callback from a prior Invisible execution', async (_event, fail) => {
    const wrapper = renderChallenge()
    const first = exposed(wrapper).execute()
    await flushPromises()
    const firstOptions = optionsByWidget.get('widget-1')!

    firstOptions.callback('first-token')
    await expect(first).resolves.toBe('first-token')

    const second = exposed(wrapper).execute()
    let rejected = false
    void second.catch(() => { rejected = true })
    fail(firstOptions)
    await flushPromises()

    expect(rejected).toBe(false)
    expect(wrapper.emitted('expired')).toBeUndefined()
    expect(wrapper.emitted('error')).toBeUndefined()

    const currentOptions = optionsByWidget.get('widget-2')
    if (!currentOptions) {
      exposed(wrapper).reset()
      await second.catch(() => undefined)
    }
    expect(currentOptions).toBeDefined()
    currentOptions?.callback('fresh-token')
    if (currentOptions) await expect(second).resolves.toBe('fresh-token')
  })

  it.each([
    ['expiry', (options: RenderOptions) => options['expired-callback'](), 'expired'],
    ['error', (options: RenderOptions) => options['error-callback']('network-error'), 'error'],
    ['timeout', (options: RenderOptions) => options['timeout-callback'](), 'error'],
  ])('rejects a pending Invisible execution on %s', async (_event, fail, emittedEvent) => {
    const wrapper = renderChallenge()
    const pending = exposed(wrapper).execute()
    await flushPromises()
    const rejection = expect(pending).rejects.toBeInstanceOf(Error)

    fail(optionsByWidget.get('widget-1')!)

    await rejection
    expect(wrapper.emitted(emittedEvent)).toHaveLength(1)
    expect(api.reset).toHaveBeenLastCalledWith('widget-1')
  })

  it('rejects unsupported Invisible clients through the sanitized error path', async () => {
    const wrapper = renderChallenge()
    const pending = exposed(wrapper).execute()
    await flushPromises()
    const observed = pending.then(() => undefined, error => error as Error)
    const unsupported = optionsByWidget.get('widget-1')!['unsupported-callback']

    expect(unsupported).toBeTypeOf('function')
    unsupported?.()

    await expect(observed).resolves.toMatchObject({
      name: 'TurnstileChallengeError',
      message: 'Turnstile is not supported by this browser',
    })
    expect(wrapper.emitted('error')?.[0]?.[0]).toMatchObject({
      name: 'TurnstileChallengeError',
      message: 'Turnstile is not supported by this browser',
    })
    expect(api.reset).toHaveBeenLastCalledWith('widget-1')
  })

  it('resets when resetKey changes and through the exposed reset method', async () => {
    const wrapper = renderChallenge({ mode: 'managed', action: 'guest_order_lookup', resetKey: 0 })
    await flushPromises()

    await wrapper.setProps({ resetKey: 1 })
    expect(api.reset).toHaveBeenLastCalledWith('widget-1')

    exposed(wrapper).reset()
    expect(api.reset).toHaveBeenCalledTimes(2)
  })

  it('removes its widget and rejects pending execution when unmounted', async () => {
    const wrapper = renderChallenge()
    const pending = exposed(wrapper).execute()
    await flushPromises()
    const rejection = expect(pending).rejects.toBeInstanceOf(Error)

    wrapper.unmount()

    await rejection
    expect(api.remove).toHaveBeenCalledExactlyOnceWith('widget-1')
  })

  it('ignores callbacks captured before unmount', async () => {
    const wrapper = renderChallenge({ mode: 'managed', action: 'contact' })
    await flushPromises()
    const captured = optionsByWidget.get('widget-1')!

    wrapper.unmount()
    captured.callback('late-token')
    captured['expired-callback']()
    captured['error-callback']('late-provider-code')
    captured['timeout-callback']()
    captured['unsupported-callback']()

    expect(wrapper.emitted('verified')).toBeUndefined()
    expect(wrapper.emitted('expired')).toBeUndefined()
    expect(wrapper.emitted('error')).toBeUndefined()
    expect(api.reset).not.toHaveBeenCalled()
  })
})
