// @vitest-environment nuxt
import { defineComponent, nextTick, ref } from 'vue'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { useRuntimeConfig } from '#app'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useBrowsingHistoryTracking } from '../../../composables/useBrowsingHistoryTracking'

const mocks = vi.hoisted(() => ({ session: vi.fn(), visit: vi.fn() }))
vi.mock('~~/services/api/browsing-history', () => ({ historySession: mocks.session, recordHistoryVisit: mocks.visit }))
const wrappers: Array<{ unmount: () => void }> = []
afterEach(() => wrappers.splice(0).forEach(wrapper => wrapper.unmount()))
beforeEach(() => { vi.resetAllMocks(); mocks.session.mockResolvedValue({ user: { id: 'member' }, sessionKey: 'one' }); mocks.visit.mockResolvedValue({ ok: true }) })
const settle = async () => { await new Promise(resolve => setTimeout(resolve, 10)); await nextTick() }
async function setup() {
  const id = ref<string>()
  let tracker!: ReturnType<typeof useBrowsingHistoryTracking>
  const wrapper = await mountSuspended(defineComponent({ setup() { useRuntimeConfig().public.useMock = false; tracker = useBrowsingHistoryTracking(id); return () => null } }))
  wrappers.push(wrapper)
  return { id, tracker, wrapper }
}
describe('nonblocking member history tracking', () => {
  it('records a loaded product once per navigation with the bound session', async () => {
    const f = await setup()
    expect(mocks.visit).not.toHaveBeenCalled()
    f.id.value = 'gid://shopify/Product/1'; await settle()
    expect(mocks.visit).toHaveBeenCalledExactlyOnceWith('gid://shopify/Product/1', 'one')
    f.id.value = undefined; await settle()
    f.id.value = 'gid://shopify/Product/2'; await settle()
    expect(mocks.visit).toHaveBeenLastCalledWith('gid://shopify/Product/2', 'one')
  })
  it('does not associate an anonymous visit or a stale navigation with an account', async () => {
    mocks.session.mockResolvedValue({ user: null, sessionKey: null })
    const f = await setup()
    f.id.value = 'gid://shopify/Product/1'; await settle()
    expect(mocks.visit).not.toHaveBeenCalled()
    let resolve!: (value: unknown) => void
    mocks.session.mockReturnValue(new Promise(done => { resolve = done }))
    f.id.value = 'gid://shopify/Product/2'; await settle()
    f.id.value = undefined; await settle()
    resolve({ user: { id: 'member' }, sessionKey: 'one' }); await settle()
    expect(mocks.visit).not.toHaveBeenCalled()
  })
  it('contains failures and supports explicit retry without an automatic mutation retry', async () => {
    mocks.visit.mockRejectedValueOnce(new Error('offline'))
    const f = await setup()
    f.id.value = 'gid://shopify/Product/1'; await settle()
    expect(f.tracker.failed.value).toBe(true)
    expect(mocks.visit).toHaveBeenCalledTimes(1)
    await f.tracker.retry()
    expect(f.tracker.failed.value).toBe(false)
    expect(mocks.visit).toHaveBeenCalledTimes(2)
  })
})
