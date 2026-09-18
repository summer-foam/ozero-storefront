// @vitest-environment nuxt
import { defineComponent } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { $fetch } from 'ofetch'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server } from '../../msw/server'
import { useShopifyLogout } from '~~/composables/useShopifyLogout'

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }))
mockNuxtImport('navigateTo', () => mocks.navigate)
beforeEach(() => {
  vi.resetAllMocks()
  vi.stubGlobal('$fetch', $fetch.create({ baseURL: 'http://localhost:3000' }))
})
afterEach(() => vi.unstubAllGlobals())

describe('Shopify logout handoff', () => {
  it('posts the current locale in cors mode, prevents duplicate requests, and navigates only after the response', async () => {
    let logout!: ReturnType<typeof useShopifyLogout>
    let release!: () => void
    const wait = new Promise<void>(resolve => { release = resolve })
    let requests = 0
    server.use(http.post('http://localhost:3000/api/shopify/auth/logout', async ({ request }) => {
      requests++
      expect(new URL(request.url).searchParams.get('locale')).toBe('ja')
      expect(request.mode).toBe('cors')
      expect(request.redirect).toBe('error')
      await wait
      return HttpResponse.json({ url: 'https://shopify.com/logout?id_token_hint=test' })
    }))
    const wrapper = await mountSuspended(defineComponent({ setup() { logout = useShopifyLogout(); return () => null } }))
    const pending = logout.signOut('ja')
    await vi.waitFor(() => expect(requests).toBe(1))
    expect(logout.submitting.value).toBe(true)
    await logout.signOut('ja')
    expect(requests).toBe(1)
    expect(mocks.navigate).not.toHaveBeenCalled()
    release(); await pending
    expect(mocks.navigate).toHaveBeenCalledWith('https://shopify.com/logout?id_token_hint=test', { external: true, replace: true })
    expect(logout.failed.value).toBe(false)
    // BFCache restoration must not leave the button permanently disabled.
    const restored = new Event('pageshow')
    Object.defineProperty(restored, 'persisted', { value: true })
    window.dispatchEvent(restored)
    expect(logout.submitting.value).toBe(false)
    wrapper.unmount()
  })

  it('keeps a failed logout on the page and allows retry without automatically repeating the POST', async () => {
    let logout!: ReturnType<typeof useShopifyLogout>
    let requests = 0
    server.use(http.post('http://localhost:3000/api/shopify/auth/logout', () => {
      requests++
      return new HttpResponse(null, { status: 503 })
    }))
    const wrapper = await mountSuspended(defineComponent({ setup() { logout = useShopifyLogout(); return () => null } }))
    await logout.signOut('ko')
    expect(requests).toBe(1)
    expect(logout.failed.value).toBe(true)
    expect(logout.submitting.value).toBe(false)
    expect(mocks.navigate).not.toHaveBeenCalled()
    server.use(http.post('http://localhost:3000/api/shopify/auth/logout', () => HttpResponse.json({ url: 'https://shop.test/ko' })))
    await logout.signOut('ko')
    expect(logout.failed.value).toBe(false)
    expect(mocks.navigate).toHaveBeenCalledWith('https://shop.test/ko', { external: true, replace: true })
    wrapper.unmount()
  })
})
