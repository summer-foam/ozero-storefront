import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SHOPIFY_PRIVACY_API_SRC,
  createShopifyPrivacyController,
  type ShopifyCustomerPrivacyApi,
  type ShopifyPrivacyBrowser,
} from '../../../services/analytics/shopify-privacy.client'

const config = {
  storefrontAccessToken: 'public-storefront-token',
  checkoutRootDomain: 'checkout.ozero.com',
  storefrontRootDomain: 'ozero.com',
}

function harness() {
  const operations: string[] = []
  const listeners = new Set<EventListener>()
  let analytics = true
  let marketing = false
  let saleOfData = false

  const customerPrivacy: ShopifyCustomerPrivacyApi = {
    currentVisitorConsent: () => ({ analytics: analytics ? 'yes' : 'no', marketing: marketing ? 'yes' : 'no', preferences: '', sale_of_data: '' }),
    setTrackingConsent: (_consent, callback) => callback(),
    analyticsProcessingAllowed: vi.fn(() => {
      operations.push('analytics')
      return analytics
    }),
    marketingAllowed: vi.fn(() => {
      operations.push('marketing')
      return marketing
    }),
    saleOfDataAllowed: vi.fn(() => {
      operations.push('saleOfData')
      return saleOfData
    }),
  }
  const browser: ShopifyPrivacyBrowser = {
    getCustomerPrivacy: () => customerPrivacy,
    addEventListener: vi.fn((_name, listener) => {
      operations.push('listen')
      listeners.add(listener)
    }),
    removeEventListener: vi.fn((_name, listener) => listeners.delete(listener)),
  }
  const loadScript = vi.fn(async () => { operations.push('script') })
  const controller = createShopifyPrivacyController(config, { browser, loadScript })

  return {
    browser,
    controller,
    customerPrivacy,
    listeners,
    loadScript,
    operations,
    setPermissions(next: { analytics: boolean, marketing: boolean, saleOfData: boolean }) {
      analytics = next.analytics
      marketing = next.marketing
      saleOfData = next.saleOfData
    },
    emitConsentChange() {
      for (const listener of listeners) listener(new Event('visitorConsentCollected'))
    },
  }
}

describe('Shopify privacy controller', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('reads current granular permissions before subscribing, so initial consent is immediately available', async () => {
    const context = harness()

    await context.controller.initialize()

    expect(context.controller.getPermissions()).toEqual({
      ready: true,
      analytics: true,
      marketing: false,
      saleOfData: false,
    })
    expect(context.operations).toEqual(['script', 'analytics', 'marketing', 'saleOfData', 'listen'])
    expect(context.loadScript).toHaveBeenCalledWith(SHOPIFY_PRIVACY_API_SRC, 8000)
  })

  it('allows analytics on initialization when consent is unset and Shopify permits it', async () => {
    const context = harness()
    vi.spyOn(context.customerPrivacy, 'currentVisitorConsent').mockReturnValue({ analytics: '', marketing: '', preferences: '', sale_of_data: '' })

    await context.controller.initialize()

    expect(context.controller.getPermissions()).toMatchObject({ ready: true, analytics: true })
  })

  it('re-reads all permissions and publishes them when Shopify reports a consent change', async () => {
    const context = harness()
    const listener = vi.fn()
    context.controller.subscribe(listener)
    await context.controller.initialize()
    listener.mockClear()
    context.setPermissions({ analytics: false, marketing: true, saleOfData: true })

    context.emitConsentChange()

    expect(context.controller.getPermissions()).toEqual({ ready: true, analytics: false, marketing: true, saleOfData: true })
    expect(listener).toHaveBeenCalledOnce()
    expect(listener).toHaveBeenCalledWith({ ready: true, analytics: false, marketing: true, saleOfData: true })
  })

  it('keeps permissions unknown after a script failure and allows initialization to retry', async () => {
    const context = harness()
    context.loadScript.mockRejectedValueOnce(new Error('blocked by CSP'))

    await expect(context.controller.initialize()).rejects.toThrow('blocked by CSP')
    expect(context.controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })

    await context.controller.initialize()
    expect(context.loadScript).toHaveBeenCalledTimes(2)
    expect(context.controller.getPermissions().ready).toBe(true)
  })

  it('keeps permissions unknown and retryable when a permission method cannot be read', async () => {
    const context = harness()
    vi.mocked(context.customerPrivacy.analyticsProcessingAllowed).mockImplementationOnce(() => {
      throw new Error('privacy API not ready')
    })

    await expect(context.controller.initialize()).rejects.toThrow('privacy API not ready')
    expect(context.controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })

    await context.controller.initialize()
    expect(context.loadScript).toHaveBeenCalledTimes(2)
    expect(context.controller.getPermissions().ready).toBe(true)
  })

  it('coalesces concurrent initialization and does not reload after success', async () => {
    const context = harness()
    const first = context.controller.initialize()
    const second = context.controller.initialize()

    await Promise.all([first, second])
    await context.controller.initialize()

    expect(context.loadScript).toHaveBeenCalledOnce()
  })

  it('removes the consent listener on dispose', async () => {
    const context = harness()
    await context.controller.initialize()

    context.controller.dispose()
    context.setPermissions({ analytics: false, marketing: true, saleOfData: true })
    context.emitConsentChange()

    expect(context.browser.removeEventListener).toHaveBeenCalledOnce()
    expect(context.controller.getPermissions()).toEqual({ ready: true, analytics: true, marketing: false, saleOfData: false })
  })

  it('cannot publish permissions or attach a listener when disposed during script initialization', async () => {
    const context = harness()
    let finishScript!: () => void
    context.loadScript.mockReturnValueOnce(new Promise(resolve => {
      finishScript = resolve
    }))
    const initialization = context.controller.initialize()
    await vi.waitFor(() => expect(context.loadScript).toHaveBeenCalledOnce())

    context.controller.dispose()
    finishScript()

    await expect(initialization).rejects.toThrow('disposed')
    expect(context.customerPrivacy.analyticsProcessingAllowed).not.toHaveBeenCalled()
    expect(context.browser.addEventListener).not.toHaveBeenCalled()
    expect(context.controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
    await expect(context.controller.initialize()).rejects.toThrow('disposed')
  })

  it('times out a stalled script initialization and permits a new attempt', async () => {
    vi.useFakeTimers()
    try {
      const context = harness()
      context.loadScript
        .mockReturnValueOnce(new Promise(() => {}))
        .mockResolvedValueOnce(undefined)
      const controller = createShopifyPrivacyController({ ...config, initializationTimeoutMs: 25 }, {
        browser: context.browser,
        loadScript: context.loadScript,
      })
      const initialization = controller.initialize()
      const rejection = expect(initialization).rejects.toThrow('timed out')

      await vi.advanceTimersByTimeAsync(25)
      await rejection
      expect(controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })

      await controller.initialize()
      expect(context.loadScript).toHaveBeenCalledTimes(2)
      expect(controller.getPermissions().ready).toBe(true)
    }
    finally {
      vi.useRealTimers()
    }
  })

  it.each([
    { ...config, storefrontAccessToken: '' },
    { ...config, storefrontAccessToken: 'shpat_private-token' },
    { ...config, checkoutRootDomain: '' },
    { ...config, storefrontRootDomain: '' },
  ])('quietly stays disabled for missing or private configuration', async (invalidConfig) => {
    const context = harness()
    const controller = createShopifyPrivacyController(invalidConfig, {
      browser: context.browser,
      loadScript: context.loadScript,
    })

    await controller.initialize()

    expect(context.loadScript).not.toHaveBeenCalled()
    expect(controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
  })

  it.each([
    'checkout.ozero-store.myshopify.com',
    'https://checkout.ozero.com',
    'checkout.ozero.com/api',
    'checkout.ozero.com:443',
    'checkout.ozero.com@other.example',
  ])('does not send consent to an invalid checkout hostname: %s', async (checkoutRootDomain) => {
    const context = harness()
    const controller = createShopifyPrivacyController({ ...config, checkoutRootDomain }, {
      browser: context.browser,
      loadScript: context.loadScript,
    })

    await expect(controller.initialize()).rejects.toThrow('NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN')

    expect(context.loadScript).not.toHaveBeenCalled()
    expect(controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
  })

  it('accepts a configured myshopify host unchanged', async () => {
    const context = harness()
    const controller = createShopifyPrivacyController({ ...config, checkoutRootDomain: 'ozero-store.myshopify.com' }, { browser: context.browser, loadScript: context.loadScript })
    await controller.initialize()
    expect(controller.getPermissions().ready).toBe(true)
  })

  it('rejects malformed storefront domains without including configuration values in diagnostics', async () => {
    const context = harness()
    const controller = createShopifyPrivacyController({ ...config, storefrontRootDomain: 'https://ozero.cc' }, {
      browser: context.browser,
      loadScript: context.loadScript,
    })

    const failure = controller.initialize()

    await expect(failure).rejects.toThrow('NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN')
    await expect(failure).rejects.not.toThrow(config.storefrontAccessToken)
    await expect(failure).rejects.not.toThrow('https://ozero.cc')
    expect(controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
  })
})
