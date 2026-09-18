// @vitest-environment nuxt

import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import ManagedTurnstileChallenge from '~~/components/security/ManagedTurnstileChallenge.client.vue'

interface RenderOptions {
  callback: (token: string) => void
  'expired-callback': () => void
  'error-callback': (code?: string) => void
}

const client = vi.hoisted(() => ({ loadTurnstile: vi.fn() }))
vi.mock('~~/services/security/turnstile-client', () => client)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

describe('ManagedTurnstileChallenge', () => {
  it.each(['expired-callback', 'error-callback'] as const)(
    'clears the token on %s and accepts widget recovery without an extra button',
    async (event) => {
      let options!: RenderOptions
      const api = {
        render: vi.fn((_container: HTMLElement, renderedOptions: RenderOptions) => {
          options = renderedOptions
          return 'managed-widget'
        }),
        execute: vi.fn(),
        reset: vi.fn(),
        remove: vi.fn(),
      }
      client.loadTurnstile.mockReset().mockResolvedValue(api)
      const wrapper = mount(ManagedTurnstileChallenge, {
        props: { siteKey: 'managed-key', action: 'contact' },
        global: { mocks: { $t: (key: string) => key } },
      })
      await flushPromises()
      options.callback('first-token')
      options[event]()
      await flushPromises()

      expect(wrapper.emitted('verified')).toEqual([['first-token'], ['']])
      expect(wrapper.find('[role="alert"]').exists()).toBe(true)
      expect(wrapper.find('button').exists()).toBe(false)
      expect(api.reset).toHaveBeenCalledWith('managed-widget')

      options.callback('fresh-token')
      await flushPromises()
      expect(wrapper.emitted('verified')).toEqual([['first-token'], [''], ['fresh-token']])
      expect(wrapper.find('[role="alert"]').exists()).toBe(false)
      expect(wrapper.get('[role="status"]').text()).toBe('common.challenge.verified')
      wrapper.unmount()
    },
  )

  it('remounts on post-request reset and ignores the prior widget callback generation', async () => {
    const optionsByWidget = new Map<string, RenderOptions>()
    let nextWidget = 0
    const api = {
      render: vi.fn((_container: HTMLElement, options: RenderOptions) => {
        const id = `widget-${++nextWidget}`
        optionsByWidget.set(id, options)
        return id
      }),
      execute: vi.fn(),
      reset: vi.fn(),
      remove: vi.fn(),
    }
    const nextLoad = deferred<typeof api>()
    client.loadTurnstile
      .mockReset()
      .mockResolvedValueOnce(api)
      .mockReturnValueOnce(nextLoad.promise)

    const wrapper = mount(ManagedTurnstileChallenge, {
      props: { siteKey: 'managed-key', action: 'contact', resetKey: 0 },
      global: { mocks: { $t: (key: string) => key } },
    })
    await flushPromises()
    const firstOptions = optionsByWidget.get('widget-1')!
    firstOptions.callback('first-token')
    expect(wrapper.emitted('verified')).toEqual([['first-token']])

    await wrapper.setProps({ resetKey: 1 })

    expect(wrapper.get('[role="status"]').text()).toBe('common.challenge.loading')
    expect(api.remove).toHaveBeenCalledWith('widget-1')
    expect(wrapper.emitted('verified')).toEqual([['first-token'], ['']])

    firstOptions.callback('late-token')
    await flushPromises()
    expect(wrapper.emitted('verified')).toEqual([['first-token'], ['']])

    nextLoad.resolve(api)
    await flushPromises()
    optionsByWidget.get('widget-2')?.callback('fresh-token')
    expect(wrapper.emitted('verified')).toEqual([['first-token'], [''], ['fresh-token']])
  })
})
