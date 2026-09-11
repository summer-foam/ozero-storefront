// @vitest-environment nuxt
import { describe, expect, it } from 'vitest'
import { useNuxtApp, useRouter } from '#imports'

const frame = () => new Promise(resolve => setTimeout(resolve, 50))
describe('installed analytics plugin navigation hooks', () => {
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
})
