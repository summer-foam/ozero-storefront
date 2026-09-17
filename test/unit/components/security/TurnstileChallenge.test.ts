// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TurnstileChallenge from '~~/components/security/TurnstileChallenge.client.vue'

interface RenderOptions {
  sitekey: string
  action: string
  execution?: 'render' | 'execute'
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': (code?: string) => void
  'timeout-callback': () => void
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
  it('explicitly renders independent widget IDs for multiple instances', async () => {
    const footer = renderChallenge({ siteKey: 'footer-key', action: 'newsletter' })
    const popup = renderChallenge({ siteKey: 'popup-key', action: 'login' })
    await flushPromises()

    expect(api.render).toHaveBeenCalledTimes(2)
    expect(api.render.mock.calls[0]?.[0]).toBe(footer.element)
    expect(api.render.mock.calls[1]?.[0]).toBe(popup.element)
    expect(optionsByWidget.get('widget-1')).toMatchObject({
      sitekey: 'footer-key',
      action: 'newsletter',
      execution: 'execute',
    })
    expect(optionsByWidget.get('widget-2')).toMatchObject({
      sitekey: 'popup-key',
      action: 'login',
      execution: 'execute',
    })

    const footerToken = exposed(footer).execute()
    const popupToken = exposed(popup).execute()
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

    expect(optionsByWidget.get('widget-1')).toMatchObject({
      action: 'contact',
      execution: 'render',
    })
    optionsByWidget.get('widget-1')?.callback('managed-token')

    expect(wrapper.emitted('verified')).toEqual([['managed-token']])
    expect(api.reset).not.toHaveBeenCalled()
  })

  it('executes for a fresh Invisible token and resets after each use', async () => {
    const wrapper = renderChallenge()
    await flushPromises()

    const first = exposed(wrapper).execute()
    expect(api.execute).toHaveBeenLastCalledWith('widget-1')
    optionsByWidget.get('widget-1')?.callback('first-token')
    await expect(first).resolves.toBe('first-token')
    expect(api.reset).toHaveBeenLastCalledWith('widget-1')

    const second = exposed(wrapper).execute()
    expect(api.execute).toHaveBeenCalledTimes(2)
    optionsByWidget.get('widget-1')?.callback('second-token')
    await expect(second).resolves.toBe('second-token')
    expect(api.reset).toHaveBeenCalledTimes(2)
  })

  it.each([
    ['expiry', (options: RenderOptions) => options['expired-callback'](), 'expired'],
    ['error', (options: RenderOptions) => options['error-callback']('network-error'), 'error'],
    ['timeout', (options: RenderOptions) => options['timeout-callback'](), 'error'],
  ])('rejects a pending Invisible execution on %s', async (_event, fail, emittedEvent) => {
    const wrapper = renderChallenge()
    await flushPromises()
    const pending = exposed(wrapper).execute()
    const rejection = expect(pending).rejects.toBeInstanceOf(Error)

    fail(optionsByWidget.get('widget-1')!)

    await rejection
    expect(wrapper.emitted(emittedEvent)).toHaveLength(1)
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
    await flushPromises()
    const pending = exposed(wrapper).execute()
    const rejection = expect(pending).rejects.toBeInstanceOf(Error)

    wrapper.unmount()

    await rejection
    expect(api.remove).toHaveBeenCalledExactlyOnceWith('widget-1')
  })
})
