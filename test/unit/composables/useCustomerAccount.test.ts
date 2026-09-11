// @vitest-environment nuxt
import { defineComponent } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCustomerAccount } from '~~/composables/useCustomerAccount'

const mocks = vi.hoisted(() => ({ fetch: vi.fn() }))
mockNuxtImport('useRequestFetch', () => () => mocks.fetch)
beforeEach(() => vi.resetAllMocks())
const identity = (id: string) => ({ user: { id, email: `${id}@example.com` }, sessionKey: id })
describe('private account page lifecycle', () => {
  it('clears stale data and ends the spinner when a bound request is rejected', async () => {
    let account!: ReturnType<typeof useCustomerAccount<string>>
    const loader = vi.fn().mockResolvedValue('private data')
    const wrapper = await mountSuspended(defineComponent({ setup() { account = useCustomerAccount(loader); return () => null } }))
    mocks.fetch.mockResolvedValue(identity('one'))
    await account.load()
    expect(account.data.value).toBe('private data')
    loader.mockRejectedValue({ statusCode: 409, data: { statusMessage: 'Your account changed. Reload this page.' } })
    await account.load()
    expect(account.data.value).toBeNull()
    expect(account.pending.value).toBe(false)
    expect(account.error.value).toBe('Your account changed. Reload this page.')
    wrapper.unmount()
  })
  it('preserves unsaved form state on focus but reloads when another account signs in', async () => {
    let account!: ReturnType<typeof useCustomerAccount<string>>
    const loader = vi.fn().mockResolvedValue('one data')
    const wrapper = await mountSuspended(defineComponent({ setup() { account = useCustomerAccount(loader); return () => null } }))
    mocks.fetch.mockResolvedValue(identity('one'))
    await account.load()
    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(mocks.fetch).toHaveBeenCalledTimes(2))
    expect(loader).toHaveBeenCalledTimes(1)
    mocks.fetch.mockResolvedValue(identity('two'))
    loader.mockResolvedValue('two data')
    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(account.data.value).toBe('two data'))
    expect(account.session.value.sessionKey).toBe('two')
    wrapper.unmount()
  })
  it('ignores a delayed response from a previous account', async () => {
    let account!: ReturnType<typeof useCustomerAccount<string>>
    let resolveOld!: (value: string) => void
    const loader = vi.fn().mockImplementationOnce(() => new Promise<string>(resolve => { resolveOld = resolve })).mockResolvedValue('new data')
    const wrapper = await mountSuspended(defineComponent({ setup() { account = useCustomerAccount(loader); return () => null } }))
    mocks.fetch.mockResolvedValueOnce(identity('one')).mockResolvedValue(identity('two'))
    const old = account.load()
    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1))
    await account.load()
    resolveOld('old private data')
    await old
    expect(account.data.value).toBe('new data')
    wrapper.unmount()
  })
  it('rechecks identity when focus happens during a pending private read', async () => {
    let account!: ReturnType<typeof useCustomerAccount<string>>
    let resolveOld!: (value: string) => void
    const loader = vi.fn().mockImplementationOnce(() => new Promise<string>(resolve => { resolveOld = resolve })).mockResolvedValue('new data')
    const wrapper = await mountSuspended(defineComponent({ setup() { account = useCustomerAccount(loader); return () => null } }))
    mocks.fetch.mockResolvedValueOnce(identity('one')).mockResolvedValue(identity('two'))
    const old = account.load()
    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1))
    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(account.data.value).toBe('new data'))
    resolveOld('old private data'); await old
    expect(account.data.value).toBe('new data')
    expect(account.pending.value).toBe(false)
    wrapper.unmount()
  })

})
