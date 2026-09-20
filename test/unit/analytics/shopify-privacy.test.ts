import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  SHOPIFY_PRIVACY_BANNER_SRC,
  createShopifyPrivacyController,
  type ShopifyCustomerPrivacyApi,
  type ShopifyPrivacyBannerApi,
  type ShopifyPrivacyBrowser,
} from '../../../services/analytics/shopify-privacy.client'

const config = {
  storefrontAccessToken: 'public-storefront-token',
  checkoutRootDomain: 'checkout.ozero.com',
  storefrontRootDomain: 'ozero.com',
  locale: 'en',
}

function harness() {
  const operations: string[] = []
  const listeners = new Set<EventListener>()
  let analytics = true
  let marketing = false
  let saleOfData = false

  const customerPrivacy: ShopifyCustomerPrivacyApi = {
    currentVisitorConsent: () => ({ analytics: '', marketing: '', preferences: '', sale_of_data: '' }),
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
  const privacyBanner: ShopifyPrivacyBannerApi = {
    loadBanner: vi.fn(async () => { operations.push('banner') }),
    showPreferences: vi.fn(async () => {}),
  }
  const browser: ShopifyPrivacyBrowser = {
    getCustomerPrivacy: () => customerPrivacy,
    getPrivacyBanner: () => privacyBanner,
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
    privacyBanner,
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
    expect(context.operations).toEqual(['script', 'banner', 'analytics', 'marketing', 'saleOfData', 'listen'])
    expect(context.loadScript).toHaveBeenCalledWith(SHOPIFY_PRIVACY_BANNER_SRC, 8000)
    expect(context.privacyBanner.loadBanner).toHaveBeenCalledWith(config)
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
    expect(context.privacyBanner.loadBanner).toHaveBeenCalledOnce()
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

  it('cannot publish permissions or attach a listener when disposed during banner initialization', async () => {
    const context = harness()
    let finishBanner!: () => void
    vi.mocked(context.privacyBanner.loadBanner).mockReturnValueOnce(new Promise(resolve => {
      finishBanner = resolve
    }))
    const initialization = context.controller.initialize()
    await vi.waitFor(() => expect(context.privacyBanner.loadBanner).toHaveBeenCalledOnce())

    context.controller.dispose()
    finishBanner()

    await expect(initialization).rejects.toThrow('disposed')
    expect(context.customerPrivacy.analyticsProcessingAllowed).not.toHaveBeenCalled()
    expect(context.browser.addEventListener).not.toHaveBeenCalled()
    expect(context.controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
    await expect(context.controller.initialize()).rejects.toThrow('disposed')
  })

  it('times out a stalled banner initialization and permits a new attempt', async () => {
    vi.useFakeTimers()
    try {
      const context = harness()
      vi.mocked(context.privacyBanner.loadBanner)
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
      expect(context.privacyBanner.loadBanner).toHaveBeenCalledTimes(2)
      expect(controller.getPermissions().ready).toBe(true)
    }
    finally {
      vi.useRealTimers()
    }
  })

  it('opens Shopify preferences with the custom storefront configuration', async () => {
    const context = harness()

    await context.controller.showPreferences()

    expect(context.privacyBanner.showPreferences).toHaveBeenCalledWith(config)
  })

  it('does not open preferences after disposal during the initialization await', async () => {
    const context = harness()
    await context.controller.initialize()
    const opening = context.controller.showPreferences()
    context.controller.dispose()
    await expect(opening).rejects.toThrow('disposed')
    expect(context.privacyBanner.showPreferences).not.toHaveBeenCalled()
  })

  it('uses the current locale when preferences reopen after client-side navigation', async () => {
    const context = harness()
    let locale = 'en'
    const localizedConfig = { ...config, locale: undefined }
    const controller = createShopifyPrivacyController(localizedConfig, {
      browser: context.browser,
      loadScript: context.loadScript,
      getLocale: () => locale,
    })
    await controller.initialize()
    locale = 'ja'

    await controller.showPreferences()

    expect(context.privacyBanner.showPreferences).toHaveBeenCalledWith({
      storefrontAccessToken: config.storefrontAccessToken,
      checkoutRootDomain: config.checkoutRootDomain,
      storefrontRootDomain: config.storefrontRootDomain,
      locale: 'ja',
    })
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
    expect(context.privacyBanner.loadBanner).not.toHaveBeenCalled()
    expect(controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
    await expect(controller.showPreferences()).rejects.toThrow('not configured')
  })

  it('uses the configured myshopify hostname unchanged for both consent initialization and preferences', async () => {
    const context = harness()
    const options = { ...config, checkoutRootDomain: 'ozero-store.myshopify.com', storefrontRootDomain: 'ozero.cc' }
    const controller = createShopifyPrivacyController(options, {
      browser: context.browser,
      loadScript: context.loadScript,
    })

    await controller.initialize()
    await controller.showPreferences()

    expect(context.privacyBanner.loadBanner).toHaveBeenCalledWith(options)
    expect(context.privacyBanner.showPreferences).toHaveBeenCalledWith(options)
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
    expect(context.privacyBanner.loadBanner).not.toHaveBeenCalled()
    expect(controller.getPermissions()).toEqual({ ready: false, analytics: false, marketing: false, saleOfData: false })
  })
})
