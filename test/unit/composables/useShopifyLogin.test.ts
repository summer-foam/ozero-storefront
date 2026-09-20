// @vitest-environment nuxt
import { defineComponent } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useShopifyLogin } from '~~/composables/useShopifyLogin'

const mocks = vi.hoisted(() => ({ begin: vi.fn(), navigate: vi.fn() }))
vi.mock('~~/services/api/shopify-auth', () => ({ beginShopifySignIn: mocks.begin }))
mockNuxtImport('navigateTo', () => mocks.navigate)
beforeEach(() => vi.resetAllMocks())

describe('Shopify login handoff', () => {
  it('submits email and the local return path, prevents duplicates, and recovers after browser back', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const wrapper = await mountSuspended(defineComponent({ setup() { login = useShopifyLogin(); return () => null } }), { route: '/login?redirect=%2Fproduct%2Fgloves' })
    mocks.begin.mockResolvedValue({ url: 'https://shopify.com/oauth/authorize?login_hint=buyer%40example.com' })
    await login.continueWithEmail('buyer@example.com')
    expect(mocks.begin).toHaveBeenCalledWith('buyer@example.com', '/product/gloves', undefined, false)
    expect(mocks.navigate).toHaveBeenCalledWith('https://shopify.com/oauth/authorize?login_hint=buyer%40example.com', { external: true })
    await login.continueWithEmail('buyer@example.com')
    expect(mocks.begin).toHaveBeenCalledTimes(1)
    const restored = new Event('pageshow')
    Object.defineProperty(restored, 'persisted', { value: true })
    window.dispatchEvent(restored)
    expect(login.submitting.value).toBe(false)
    await login.continueWithEmail('buyer@example.com')
    expect(mocks.begin).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
  it('keeps failures on the form and allows retry', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const wrapper = await mountSuspended(defineComponent({ setup() { login = useShopifyLogin(); return () => null } }), { route: '/login' })
    mocks.begin.mockRejectedValue(new Error('Unavailable'))
    await login.continueWithEmail('buyer@example.com')
    expect(login.failed.value).toBe(true)
    expect(login.submitting.value).toBe(false)
    expect(mocks.navigate).not.toHaveBeenCalled()
    mocks.begin.mockResolvedValue({ url: 'https://shopify.com/oauth/authorize' })
    await login.continueWithEmail('buyer@example.com')
    expect(login.failed.value).toBe(false)
    expect(mocks.navigate).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('executes a fresh login challenge before each POST and resets after failure or success', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const events: string[] = []
    const tokens = [' login-token-1 ', 'login-token-2']
    const executeChallenge = vi.fn(async () => {
      const token = tokens.shift()!
      events.push(`execute:${token}`)
      return token
    })
    const resetChallenge = vi.fn(() => events.push('reset'))
    mocks.begin
      .mockImplementationOnce(async (_email: string, _redirect: string, token: string) => {
        events.push(`post:${token}`)
        throw new Error('Unavailable')
      })
      .mockImplementationOnce(async (_email: string, _redirect: string, token: string) => {
        events.push(`post:${token}`)
        return { url: 'https://shopify.com/oauth/authorize' }
      })
    mocks.navigate.mockImplementation(async () => { events.push('navigate') })
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        login = useShopifyLogin({ captchaProvider: () => 'turnstile', executeChallenge, resetChallenge })
        return () => null
      },
    }), { route: '/register' })

    await login.continueWithEmail('buyer@example.com')
    await login.continueWithEmail('buyer@example.com')

    expect(mocks.begin.mock.calls).toEqual([
      ['buyer@example.com', '/account/orders', 'login-token-1', false],
      ['buyer@example.com', '/account/orders', 'login-token-2', false],
    ])
    expect(events).toEqual([
      'execute: login-token-1 ', 'post:login-token-1', 'reset',
      'execute:login-token-2', 'post:login-token-2', 'reset', 'navigate',
    ])
    expect(resetChallenge).toHaveBeenCalledTimes(2)
    expect(mocks.navigate).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('announces a challenge failure through the existing retryable failed state without a POST', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const executeChallenge = vi.fn().mockRejectedValue(new Error('challenge unavailable'))
    const resetChallenge = vi.fn()
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        login = useShopifyLogin({ captchaProvider: () => 'turnstile', executeChallenge, resetChallenge })
        return () => null
      },
    }), { route: '/login' })

    await login.continueWithEmail('buyer@example.com')

    expect(login.failed.value).toBe(true)
    expect(login.submitting.value).toBe(false)
    expect(mocks.begin).not.toHaveBeenCalled()
    expect(resetChallenge).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('rejects a blank login challenge before the POST and resets exactly once', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const executeChallenge = vi.fn().mockResolvedValue('   ')
    const resetChallenge = vi.fn()
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        login = useShopifyLogin({ captchaProvider: () => 'turnstile', executeChallenge, resetChallenge })
        return () => null
      },
    }), { route: '/login' })

    await login.continueWithEmail('buyer@example.com')

    expect(login.failed.value).toBe(true)
    expect(login.submitting.value).toBe(false)
    expect(mocks.begin).not.toHaveBeenCalled()
    expect(mocks.navigate).not.toHaveBeenCalled()
    expect(resetChallenge).toHaveBeenCalledOnce()
    wrapper.unmount()
  })

  it('fails closed before the POST for an unknown provider', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const executeChallenge = vi.fn()
    const wrapper = await mountSuspended(defineComponent({
      setup() {
        login = useShopifyLogin({ captchaProvider: () => 'unexpected-provider', executeChallenge })
        return () => null
      },
    }), { route: '/login' })

    await login.continueWithEmail('buyer@example.com')

    expect(login.failed.value).toBe(true)
    expect(mocks.begin).not.toHaveBeenCalled()
    expect(executeChallenge).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('forwards the chosen persistence with the login challenge and return path', async () => {
    let login!: ReturnType<typeof useShopifyLogin>
    const wrapper = await mountSuspended(defineComponent({ setup() { login = useShopifyLogin({ captchaProvider: () => 'turnstile', executeChallenge: async () => 'token' }); return () => null } }), { route: '/login?redirect=%2Faccount%2Fsettings' })
    mocks.begin.mockResolvedValue({ url: 'https://shopify.com/oauth/authorize' })
    await login.continueWithEmail('buyer@example.com', true)
    expect(mocks.begin).toHaveBeenCalledWith('buyer@example.com', '/account/settings', 'token', true)
    wrapper.unmount()
  })

})
