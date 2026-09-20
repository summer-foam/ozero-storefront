import { describe, expect, it, vi } from 'vitest'
import { createShopifyPrivacyController } from '../../../services/analytics/shopify-privacy.client'

const config = {
  storefrontAccessToken: 'public-storefront-token',
  checkoutRootDomain: 'checkout.ozero.com',
  storefrontRootDomain: 'ozero.com',
}
const choices = { analytics: false, marketing: true, preferences: true }

function harness(options = config) {
  const api = {
    analyticsProcessingAllowed: vi.fn(() => true),
    marketingAllowed: vi.fn(() => false),
    saleOfDataAllowed: vi.fn(() => false),
    currentVisitorConsent: vi.fn(() => ({ analytics: 'yes', marketing: 'no', preferences: '', sale_of_data: 'no' })),
    setTrackingConsent: vi.fn((_consent: unknown, callback: (result?: { error?: string }) => void) => callback()),
  }
  const loadScript = vi.fn(async (_src: string, _timeoutMs: number) => {})
  const controller = createShopifyPrivacyController(options, {
    browser: {
      getCustomerPrivacy: () => api,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    loadScript,
  })
  return { api, loadScript, controller }
}

describe('Shopify preference persistence', () => {
  it('reads choices without a rendered banner and without writing consent', async () => {
    const { api, controller } = harness()
    expect(await controller.getPreferences()).toEqual({ analytics: true, marketing: false, preferences: false })
    expect(api.setTrackingConsent).not.toHaveBeenCalled()
  })

  it('does not mistake regional processing permission for an explicit saved choice', async () => {
    const { api, controller } = harness()
    api.currentVisitorConsent.mockReturnValue({ analytics: '', marketing: '', preferences: '', sale_of_data: '' })
    expect(await controller.getPreferences()).toEqual({ analytics: false, marketing: false, preferences: false })
    expect(controller.getPermissions().analytics).toBe(false)
  })

  it('saves headless choices and refreshes permissions after Shopify confirms success', async () => {
    const { api, controller } = harness()
    let complete!: (result?: { error?: string }) => void
    api.setTrackingConsent.mockImplementation((_consent, callback) => { complete = callback })
    const saving = controller.savePreferences(choices)
    await vi.waitFor(() => expect(complete).toBeTypeOf('function'))
    expect(api.setTrackingConsent).toHaveBeenCalledWith({
      analytics: false, marketing: true, preferences: true,
      headlessStorefront: true,
      storefrontAccessToken: 'public-storefront-token',
      checkoutRootDomain: 'checkout.ozero.com',
      storefrontRootDomain: 'ozero.com',
    }, expect.any(Function))
    expect(controller.getPermissions().analytics).toBe(true)
    api.analyticsProcessingAllowed.mockReturnValue(false)
    api.marketingAllowed.mockReturnValue(true)
    api.currentVisitorConsent.mockReturnValue({ analytics: 'no', marketing: 'yes', preferences: 'yes', sale_of_data: 'no' })
    complete()
    await saving
    expect(controller.getPermissions()).toEqual({ ready: true, analytics: false, marketing: true, saleOfData: false })
  })

  it('reports a failed save and permits retry', async () => {
    const { api, controller } = harness()
    api.setTrackingConsent.mockImplementationOnce((_consent, callback) => callback({ error: 'unavailable' }))
    await expect(controller.savePreferences(choices)).rejects.toThrow('Unable to save')
    expect(controller.getPermissions().analytics).toBe(true)
    await expect(controller.savePreferences(choices)).resolves.toBeUndefined()
  })

  it('times out if Shopify never confirms a save', async () => {
    vi.useFakeTimers()
    try {
      const { api, controller } = harness()
      api.setTrackingConsent.mockImplementation(() => {})
      const saving = controller.savePreferences(choices)
      const rejection = expect(saving).rejects.toThrow('timed out')
      await vi.advanceTimersByTimeAsync(10_000)
      await rejection
    } finally {
      vi.useRealTimers()
    }
  })

  it('does not read or write preferences with missing configuration', async () => {
    const { api, controller } = harness({ ...config, storefrontAccessToken: '' })
    await expect(controller.getPreferences()).rejects.toThrow('not configured')
    await expect(controller.savePreferences(choices)).rejects.toThrow('not configured')
    expect(api.setTrackingConsent).not.toHaveBeenCalled()
  })

  it('does not publish a late save result after disposal', async () => {
    const { api, controller } = harness()
    let complete!: () => void
    api.setTrackingConsent.mockImplementation((_consent, callback) => { complete = callback })
    const saving = controller.savePreferences(choices)
    await vi.waitFor(() => expect(complete).toBeTypeOf('function'))
    controller.dispose()
    api.analyticsProcessingAllowed.mockReturnValue(false)
    complete()
    await expect(saving).rejects.toThrow('disposed')
    expect(controller.getPermissions().analytics).toBe(true)
  })
})

describe('First-visit consent decisions', () => {
  it.each([
    ['', '', '', '', false],
    ['', '', '', 'no', false],
    ['no', 'no', 'no', '', true],
    ['yes', 'yes', 'yes', '', true],
    ['no', 'yes', 'no', 'no', true],
    ['', 'yes', '', '', true],
  ])('distinguishes explicit choices (%s/%s/%s, sale=%s)', async (analytics, marketing, preferences, sale_of_data, expected) => {
    const { api, controller } = harness()
    api.currentVisitorConsent.mockReturnValue({ analytics, marketing, preferences, sale_of_data })
    expect(controller.hasConsent()).toBeNull()
    await controller.initialize()
    expect(controller.hasConsent()).toBe(expected)
    expect(api.setTrackingConsent).not.toHaveBeenCalled()
  })

  it('prompts again when the SDK reports cleared cookies on the next visit', async () => {
    const { api, controller } = harness()
    await controller.initialize()
    expect(controller.hasConsent()).toBe(true)
    api.currentVisitorConsent.mockReturnValue({ analytics: '', marketing: '', preferences: '', sale_of_data: '' })
    expect(controller.hasConsent()).toBe(false)
  })

  it('denies optional tracking before explicit choice even when regional permissions allow it', async () => {
    const { api, controller } = harness()
    api.currentVisitorConsent.mockReturnValue({ analytics: '', marketing: '', preferences: '', sale_of_data: '' })
    api.marketingAllowed.mockReturnValue(true)
    await controller.initialize()
    expect(controller.getPermissions()).toEqual({ ready: true, analytics: false, marketing: false, saleOfData: false })
  })

  it('initializes without rendering the native banner or writing consent', async () => {
    const { api, loadScript, controller } = harness()
    await controller.initialize()
    expect(loadScript).toHaveBeenCalledWith('https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js', 8000)
    expect(api.setTrackingConsent).not.toHaveBeenCalled()
  })

  it('reports unavailable status if the SDK can no longer read choices', async () => {
    const { api, controller } = harness()
    await controller.initialize()
    api.currentVisitorConsent.mockImplementation(() => { throw new Error('unavailable') })
    expect(controller.hasConsent()).toBeNull()
  })
})

describe('Shopify save ordering', () => {
  it('blocks an overlapping opposite choice until a timed-out SDK request actually settles', async () => {
    vi.useFakeTimers()
    try {
      const { api, controller } = harness()
      let finish!: (result?: { error?: string }) => void
      api.setTrackingConsent.mockImplementationOnce((_consent, callback) => { finish = callback })
      const first = controller.savePreferences({ analytics: true, marketing: true, preferences: true })
      const timeout = expect(first).rejects.toMatchObject({ name: 'ShopifyPrivacySavePendingError' })
      await vi.advanceTimersByTimeAsync(10_000)
      await timeout
      await expect(controller.savePreferences({ analytics: false, marketing: false, preferences: false }))
        .rejects.toMatchObject({ name: 'ShopifyPrivacySavePendingError' })
      expect(api.setTrackingConsent).toHaveBeenCalledTimes(1)
      finish()
      await Promise.resolve()
      await controller.savePreferences({ analytics: false, marketing: false, preferences: false })
      expect(api.setTrackingConsent).toHaveBeenCalledTimes(2)
      expect(api.setTrackingConsent).toHaveBeenLastCalledWith(expect.objectContaining({ analytics: false, marketing: false, preferences: false }), expect.any(Function))
    }
    finally { vi.useRealTimers() }
  })
})
