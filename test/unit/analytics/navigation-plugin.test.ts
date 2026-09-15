// @vitest-environment nuxt
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useNuxtApp, useRouter } from '#imports'

const frame = () => new Promise(resolve => setTimeout(resolve, 50))
describe('installed analytics plugin navigation hooks', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  it('restores context on reused-page query navigation without a Suspense page:finish', async () => {
    const app = useNuxtApp()
    const router = useRouter()
    await router.push('/search/gloves')
    await app.callHook('page:finish')
    await frame()
    const runtime = app.$analytics!
    expect(runtime.getState().context.pageLocation).toMatch(/\/search$/)
    const first = runtime.getState().context.navigationId
    await router.push('/search/gloves?page=2')
    await app.callHook('page:loading:end')
    await frame()
    expect(runtime.getState().context.navigationId).toBe(first + 1)
    expect(runtime.getState().context.pageLocation).toMatch(/\/search\?page=2$/)
    await router.push('/search/gloves?page=2#details')
    await app.callHook('page:loading:end')
    await frame()
    expect(runtime.getState().context.navigationId).toBe(first + 1)
  })

  it('ignores a finish callback when animation frames are no longer available', async () => {
    const app = useNuxtApp()
    const router = useRouter()
    await router.push('/search/gloves?page=3')
    const before = app.$analytics!.getState().context

    vi.stubGlobal('requestAnimationFrame', undefined)
    await expect(app.callHook('page:finish')).resolves.toBeUndefined()
    expect(app.$analytics!.getState().context).toEqual(before)

    vi.unstubAllGlobals()
    await app.callHook('page:finish')
    expect(app.$analytics!.getState().context.pageLocation).toMatch(/\/search\?page=3$/)
  })

  it('ignores a queued frame after the browser environment has been removed', async () => {
    const app = useNuxtApp()
    await useRouter().push('/search/gloves?page=4')
    const before = app.$analytics!.getState().context
    const callbacks: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => callbacks.push(callback))
    const pending = app.callHook('page:finish')
    await vi.waitFor(() => { expect(callbacks.length).toBeGreaterThan(0) })

    vi.stubGlobal('document', undefined)
    vi.stubGlobal('window', undefined)
    for (const callback of callbacks) callback(0)
    await expect(pending).resolves.toBeUndefined()
    expect(app.$analytics!.getState().context).toEqual(before)
  })
})
