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
  const banner = { loadBanner: vi.fn(async () => {}), showPreferences: vi.fn(async () => {}) }
  const controller = createShopifyPrivacyController(options, {
    browser: {
      getCustomerPrivacy: () => api,
      getPrivacyBanner: () => banner,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    loadScript: vi.fn(async () => {}),
  })
  return { api, banner, controller }
}

describe('Shopify preference persistence', () => {
  it('reads choices without a rendered banner and without writing consent', async () => {
    const { api, banner, controller } = harness()
    expect(await controller.getPreferences()).toEqual({ analytics: true, marketing: false, preferences: false })
    expect(banner.showPreferences).not.toHaveBeenCalled()
    expect(api.setTrackingConsent).not.toHaveBeenCalled()
  })

  it('does not mistake regional processing permission for an explicit saved choice', async () => {
    const { api, controller } = harness()
    api.currentVisitorConsent.mockReturnValue({ analytics: '', marketing: '', preferences: '', sale_of_data: '' })
    expect(await controller.getPreferences()).toEqual({ analytics: false, marketing: false, preferences: false })
    expect(controller.getPermissions().analytics).toBe(true)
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
