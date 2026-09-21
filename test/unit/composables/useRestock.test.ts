// @vitest-environment nuxt
import { defineComponent } from 'vue'
import { mountSuspended, mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readRestockReturnIntent, useRestock } from '../../../composables/useRestock'

const mocks = vi.hoisted(() => ({
  config: vi.fn(),
  session: vi.fn(),
  list: vi.fn(),
  subscribe: vi.fn(),
  cancel: vi.fn(),
  navigate: vi.fn(),
}))
vi.mock('~~/services/api/restock', () => ({
  getRestockConfig: mocks.config,
  getRestockSession: mocks.session,
  getRestockSubscriptions: mocks.list,
  subscribeToRestock: mocks.subscribe,
  cancelRestockSubscription: mocks.cancel,
}))
mockNuxtImport('navigateTo', () => mocks.navigate)

const userSession = (key = 'session-one') => ({ user: { id: 'gid://shopify/Customer/1', email: 'buyer@example.com' }, sessionKey: key })
const subscription = {
  id: 'restock-1', variantId: 'gid://shopify/ProductVariant/7', productId: 'gid://shopify/Product/1',
  title: 'Winter Glove', variantTitle: 'Black / M', image: '/glove.jpg', productUrl: '/product/winter-glove',
  locale: 'en' as const, country: 'US', status: 'waiting' as const, createdAt: 1, expiresAt: 2,
}
const wrappers: Array<{ exists: () => boolean; unmount: () => void }> = []

async function setup() {
  let restock!: ReturnType<typeof useRestock>
  const wrapper = await mountSuspended(defineComponent({
    setup() { restock = useRestock(); return () => null },
  // The controller receives product paths explicitly. Avoid loading the real PDP
  // through mountSuspended's router.replace inside the first test's time budget.
  }), { route: '' })
  wrappers.push(wrapper)
  return { restock, wrapper }
}

afterEach(() => { for (const wrapper of wrappers.splice(0)) if (wrapper.exists()) wrapper.unmount() })

describe('member restock flow', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.config.mockResolvedValue({ enabled: true })
    mocks.session.mockResolvedValue(userSession())
    mocks.list.mockResolvedValue({ subscriptions: [] })
  })

  it('keeps the reminder unavailable until public configuration enables it', async () => {
    mocks.config.mockResolvedValue({ enabled: false })
    const { restock, wrapper } = await setup()

    await restock.initialize()

    expect(restock.enabled).toBe(false)
    expect(mocks.session).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('sends a signed-out shopper to login with the product and full Shopify variant return query', async () => {
    mocks.session.mockResolvedValue({ user: null, sessionKey: null })
    const { restock, wrapper } = await setup()
    await restock.initialize()

    await restock.request({ variantId: 'gid://shopify/ProductVariant/7', title: 'Winter Glove', variantTitle: 'Black / M' }, '/product/winter-glove')

    expect(mocks.navigate).toHaveBeenCalledWith('/login?redirect=%2Fproduct%2Fwinter-glove%3Fvariant%3Dgid%3A%2F%2Fshopify%2FProductVariant%2F7%26restock%3Dconfirm')
    expect(restock.modalOpen).toBe(false)
    wrapper.unmount()
  })

  it('opens confirmation after login without subscribing and blocks duplicate confirmation while pending', async () => {
    let finish!: (value: { subscription: typeof subscription }) => void
    mocks.subscribe.mockReturnValue(new Promise(resolve => { finish = resolve }))
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    expect(restock.modalOpen).toBe(true)
    expect(mocks.subscribe).not.toHaveBeenCalled()
    const first = restock.confirm()
    void restock.confirm()
    expect(restock.busy).toBe(true)
    expect(mocks.subscribe).toHaveBeenCalledTimes(1)
    finish({ subscription })
    await first
    expect(restock.subscriptions).toEqual([subscription])
    expect(restock.confirmed).toBe(true)
    wrapper.unmount()
  })

  it('drops private state and closes confirmation when the signed-in account changes', async () => {
    const { restock, wrapper } = await setup()
    await restock.initialize({ loadSubscriptions: true })
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')
    restock.subscriptions = [subscription]
    mocks.session.mockResolvedValue(userSession('session-two'))

    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(restock.session.sessionKey).toBe('session-two'))

    expect(restock.modalOpen).toBe(false)
    expect(restock.subscriptions).toEqual([])
    wrapper.unmount()
  })

  it('ignores a late subscription list from the previous account', async () => {
    let finishOld!: (value: { subscriptions: [typeof subscription] }) => void
    mocks.session
      .mockResolvedValueOnce(userSession('session-one'))
      .mockResolvedValueOnce(userSession('session-one'))
      .mockResolvedValueOnce(userSession('session-two'))
    mocks.list.mockReturnValueOnce(new Promise(resolve => { finishOld = resolve }))
    const { restock, wrapper } = await setup()
    await restock.initialize()
    const oldRequest = restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')
    await vi.waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(1))

    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(restock.session.sessionKey).toBe('session-two'))
    finishOld({ subscriptions: [subscription] })
    await oldRequest

    expect(restock.subscriptions).toEqual([])
    expect(restock.modalOpen).toBe(false)
    wrapper.unmount()
  })

  it('keeps the newest identity when overlapping session checks resolve out of order', async () => {
    let finishOld!: (value: ReturnType<typeof userSession>) => void
    mocks.session
      .mockReturnValueOnce(new Promise(resolve => { finishOld = resolve }))
      .mockResolvedValueOnce(userSession('session-two'))
    const { restock, wrapper } = await setup()
    const oldInitialize = restock.initialize()
    await vi.waitFor(() => expect(mocks.session).toHaveBeenCalledTimes(1))

    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(restock.session.sessionKey).toBe('session-two'))
    finishOld(userSession('session-one'))
    await oldInitialize

    expect(restock.session.sessionKey).toBe('session-two')
    wrapper.unmount()
  })

  it('exposes a private API failure and preserves the selection for a retry', async () => {
    mocks.subscribe.mockRejectedValue({ statusCode: 503, data: { statusMessage: 'Reminder service is temporarily unavailable' } })
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    await restock.confirm()

    expect(restock.error).toBe('Reminder service is temporarily unavailable')
    expect(restock.modalOpen).toBe(true)
    expect(restock.candidate?.variantId).toBe(subscription.variantId)
    expect(restock.busy).toBe(false)
    wrapper.unmount()
  })

  it('keeps the confirmation visible when the session-bound list cannot be loaded', async () => {
    mocks.list.mockRejectedValue({ statusCode: 503, data: { statusMessage: 'Reminder list is temporarily unavailable' } })
    const { restock, wrapper } = await setup()
    await restock.initialize()

    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    expect(restock.modalOpen).toBe(true)
    expect(restock.error).toBe('Reminder list is temporarily unavailable')
    expect(restock.candidate?.variantId).toBe(subscription.variantId)
    wrapper.unmount()
  })

  it('recognizes and cancels an existing reminder from the product confirmation', async () => {
    mocks.list.mockResolvedValue({ subscriptions: [subscription] })
    mocks.cancel.mockResolvedValue({ ok: true })
    const { restock, wrapper } = await setup()
    await restock.initialize()

    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')
    expect(restock.confirmed).toBe(true)
    await restock.cancelCurrent()

    expect(mocks.cancel).toHaveBeenCalledWith(subscription.id, 'session-one', expect.any(Function))
    expect(restock.subscriptions).toEqual([])
    expect(restock.modalOpen).toBe(false)
    wrapper.unmount()
  })

  it.each(['queued', 'failed', 'uncertain', 'unavailable'] as const)('shows an existing %s status without claiming a new success', async (status) => {
    mocks.list.mockResolvedValue({ subscriptions: [{ ...subscription, status }] })
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    expect(restock.subscriptionStatus).toBe(status)
    expect(restock.confirmed).toBe(false)
    await restock.confirm()
    expect(mocks.subscribe).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('does not mark a non-waiting subscribe result as confirmed', async () => {
    mocks.subscribe.mockResolvedValue({ subscription: { ...subscription, status: 'failed' } })
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    await restock.confirm()

    expect(restock.subscriptionStatus).toBe('failed')
    expect(restock.confirmed).toBe(false)
    wrapper.unmount()
  })

  it('commits a reminder when a same-account focus check overlaps the write', async () => {
    let finish!: (value: { subscription: typeof subscription }) => void
    mocks.subscribe.mockReturnValue(new Promise(resolve => { finish = resolve }))
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')
    const write = restock.confirm()

    window.dispatchEvent(new Event('focus'))
    await vi.waitFor(() => expect(mocks.session).toHaveBeenCalledTimes(3))
    finish({ subscription })
    await write

    expect(restock.confirmed).toBe(true)
    expect(restock.subscriptions).toEqual([subscription])
    wrapper.unmount()
  })

  it.each(['cancelled', 'notified', 'expired'] as const)('allows a new reminder after a %s generation', async (status) => {
    mocks.list.mockResolvedValue({ subscriptions: [{ ...subscription, status }] })
    mocks.subscribe.mockResolvedValue({ subscription })
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    await restock.confirm()

    expect(mocks.subscribe).toHaveBeenCalledTimes(1)
    expect(restock.confirmed).toBe(true)
    wrapper.unmount()
  })

  it('keeps a subscribe conflict visible without discarding the authenticated session', async () => {
    mocks.subscribe.mockRejectedValue({ statusCode: 409, data: { statusMessage: 'This option is already available.' } })
    const { restock, wrapper } = await setup()
    await restock.initialize()
    await restock.request({ variantId: subscription.variantId, title: subscription.title, variantTitle: subscription.variantTitle }, '/product/winter-glove')

    await restock.confirm()

    expect(restock.session.sessionKey).toBe('session-one')
    expect(restock.modalOpen).toBe(true)
    expect(restock.error).toBe('This option is already available.')
    wrapper.unmount()
  })
})

describe('restock login return intent', () => {
  it('requires the explicit confirmation marker while still accepting the full Shopify variant id', () => {
    const variantId = 'gid://shopify/ProductVariant/7'
    expect(readRestockReturnIntent({ variant: variantId })).toBeNull()
    expect(readRestockReturnIntent({ variant: variantId, restock: 'confirm' })).toBe(variantId)
    expect(readRestockReturnIntent({ variant: 'sku-7', restock: 'confirm' })).toBeNull()
  })
})
