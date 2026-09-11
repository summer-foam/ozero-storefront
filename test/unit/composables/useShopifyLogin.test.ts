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
    expect(mocks.begin).toHaveBeenCalledWith('buyer@example.com', '/product/gloves')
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
})
