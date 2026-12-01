import type { PrivacyPermissions, TrackingPreferences } from '../../types/analytics'

export const SHOPIFY_PRIVACY_API_SRC = 'https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js'

const UNKNOWN_PERMISSIONS: PrivacyPermissions = {
  ready: false,
  analytics: false,
  marketing: false,
  saleOfData: false,
}

export interface ShopifyPrivacyConfig {
  storefrontAccessToken: string
  checkoutRootDomain: string
  storefrontRootDomain: string
  scriptTimeoutMs?: number
  initializationTimeoutMs?: number
}

export interface ShopifyCustomerPrivacyApi {
  currentVisitorConsent(): { analytics: string; marketing: string; preferences: string; sale_of_data: string }
  setTrackingConsent(
    consent: TrackingPreferences & Pick<ShopifyPrivacyConfig, 'storefrontAccessToken' | 'checkoutRootDomain' | 'storefrontRootDomain'> & { headlessStorefront: true },
    callback: (result?: { error?: string }) => void,
  ): void
  analyticsProcessingAllowed(): boolean
  marketingAllowed(): boolean
  saleOfDataAllowed(): boolean
}

export interface ShopifyPrivacyBrowser {
  getCustomerPrivacy(): ShopifyCustomerPrivacyApi | undefined
  addEventListener(name: 'visitorConsentCollected', listener: EventListener): void
  removeEventListener(name: 'visitorConsentCollected', listener: EventListener): void
}

export interface ShopifyPrivacyController {
  initialize(): Promise<void>
  getPermissions(): PrivacyPermissions
  subscribe(listener: (permissions: PrivacyPermissions) => void): () => void
  getPreferences(): Promise<TrackingPreferences>
  savePreferences(preferences: TrackingPreferences): Promise<void>
  hasConsent(): boolean | null
  dispose(): void
}

export interface ShopifyPrivacyDependencies {
  browser?: ShopifyPrivacyBrowser
  loadScript?: (src: string, timeoutMs: number) => Promise<void>
  readGlobalPrivacyControl?: () => boolean
}

export class ShopifyPrivacySavePendingError extends Error {
  constructor() {
    super('Shopify privacy save timed out or is still pending')
    this.name = 'ShopifyPrivacySavePendingError'
  }
}

export class ShopifyPrivacyConfigurationError extends Error {
  constructor(variable: 'CHECKOUT' | 'STOREFRONT') {
    super(`Shopify privacy is not configured: NUXT_PUBLIC_SHOPIFY_PRIVACY_${variable}_ROOT_DOMAIN must be a hostname without a scheme, path, or port. Use the actual Shopify checkout host; never prefix a *.myshopify.com shop with checkout. Use the storefront's own root domain for STOREFRONT_ROOT_DOMAIN.`)
    this.name = 'ShopifyPrivacyConfigurationError'
  }
}

type ShopifyWindow = Window & {
  Shopify?: { customerPrivacy?: ShopifyCustomerPrivacyApi }
}

function browserApi(): ShopifyPrivacyBrowser {
  return {
    getCustomerPrivacy: () => (window as ShopifyWindow).Shopify?.customerPrivacy,
    addEventListener: (name, listener) => document.addEventListener(name, listener),
    removeEventListener: (name, listener) => document.removeEventListener(name, listener),
  }
}

function loadScript(src: string, timeoutMs: number): Promise<void> {
  const selector = `script[data-ozero-shopify-privacy="${src}"]`
  const existing = document.querySelector<HTMLScriptElement>(selector)
  if (existing?.dataset.loaded === 'true') return Promise.resolve()

  return new Promise((resolve, reject) => {
    const script = existing ?? document.createElement('script')
    const cleanup = () => {
      window.clearTimeout(timeout)
      script.removeEventListener('load', onLoad)
      script.removeEventListener('error', onError)
    }
    const onLoad = () => {
      cleanup()
      script.dataset.loaded = 'true'
      resolve()
    }
    const onError = () => {
      cleanup()
      script.remove()
      reject(new Error('Shopify privacy API script failed to load'))
    }
    const timeout = window.setTimeout(() => {
      cleanup()
      script.remove()
      reject(new Error('Shopify privacy API script timed out'))
    }, timeoutMs)

    script.addEventListener('load', onLoad, { once: true })
    script.addEventListener('error', onError, { once: true })
    if (!existing) {
      script.async = true
      script.src = src
      script.dataset.ozeroShopifyPrivacy = src
      document.head.append(script)
    }
  })
}

function canInitialize(config: ShopifyPrivacyConfig): boolean {
  const values = [config.storefrontAccessToken, config.checkoutRootDomain, config.storefrontRootDomain]
  return values.every(value => typeof value === 'string' && value.trim().length > 0)
    && !/^shp(?:at|ca|pa|ss)_/i.test(config.storefrontAccessToken)
}

function isPrivacyHostname(value: string): boolean {
  if (value.length > 253 || !value.includes('.')) return false
  if (!value.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))) return false
  // Shopify serves the shop hostname, not an invented checkout.<shop>.myshopify.com.
  // The privacy SDK uses this value verbatim as its Storefront API request host.
  return !/(?:^|\.)myshopify\.com$/i.test(value)
    || /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(value)
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = globalThis.setTimeout(() => reject(new Error(message)), timeoutMs)
    promise.then(
      (value) => {
        globalThis.clearTimeout(timeout)
        resolve(value)
      },
      (error) => {
        globalThis.clearTimeout(timeout)
        reject(error)
      },
    )
  })
}

export function createShopifyPrivacyController(
  config: ShopifyPrivacyConfig,
  dependencies: ShopifyPrivacyDependencies = {},
): ShopifyPrivacyController {
  const browser = dependencies.browser ?? browserApi()
  const scriptLoader = dependencies.loadScript ?? loadScript
  const readGlobalPrivacyControl = dependencies.readGlobalPrivacyControl
    ?? (() => typeof navigator !== 'undefined' && (navigator as Navigator & { globalPrivacyControl?: unknown }).globalPrivacyControl === true)
  const enabled = canInitialize(config)
  const subscribers = new Set<(permissions: PrivacyPermissions) => void>()
  const consentListener: EventListener = () => refreshPermissions()
  let permissions = { ...UNKNOWN_PERMISSIONS }
  let initialization: Promise<void> | null = null
  let preferenceSave: Promise<void> | null = null
  let initialized = false
  let listening = false
  let disposed = false
  let generation = 0

  function publish(next: PrivacyPermissions) {
    permissions = next
    for (const subscriber of subscribers) {
      try {
        subscriber({ ...permissions })
      }
      catch {
        // One UI or analytics consumer cannot block consent enforcement elsewhere.
      }
    }
  }

  function readPermissions(): PrivacyPermissions {
    const api = browser.getCustomerPrivacy()
    if (!api) throw new Error('Shopify Customer Privacy API is unavailable')
    const consent = api.currentVisitorConsent()
    return {
      ready: true,
      // Opt-out: an explicit "no" always wins; otherwise Shopify's regional permission decides.
      analytics: api.analyticsProcessingAllowed() && consent.analytics !== 'no',
      marketing: api.marketingAllowed() && consent.marketing !== 'no',
      saleOfData: api.saleOfDataAllowed() && !readGlobalPrivacyControl(),
    }
  }

  function refreshPermissions() {
    try {
      publish(readPermissions())
    }
    catch {
      publish({ ...UNKNOWN_PERMISSIONS })
    }
  }

  async function initialize() {
    if (disposed) throw new Error('Shopify privacy controller is disposed')
    if (!enabled || initialized) return
    if (!isPrivacyHostname(config.checkoutRootDomain)) throw new ShopifyPrivacyConfigurationError('CHECKOUT')
    if (!isPrivacyHostname(config.storefrontRootDomain)) throw new ShopifyPrivacyConfigurationError('STOREFRONT')
    if (initialization) return initialization

    const attempt = ++generation
    const ensureActive = () => {
      if (disposed || attempt !== generation) throw new Error('Shopify privacy controller is disposed')
    }
    const work = (async () => {
      await scriptLoader(SHOPIFY_PRIVACY_API_SRC, config.scriptTimeoutMs ?? 8000)
      ensureActive()
      const next = readPermissions()
      ensureActive()
      publish(next)
      ensureActive()
      browser.addEventListener('visitorConsentCollected', consentListener)
      listening = true
      initialized = true
    })()
    const initializationTimeoutMs = config.initializationTimeoutMs ?? 10_000
    initialization = withTimeout(work, initializationTimeoutMs, 'Shopify privacy initialization timed out')

    try {
      await initialization
    }
    catch (error) {
      if (attempt === generation) generation += 1
      if (!disposed) publish({ ...UNKNOWN_PERMISSIONS })
      throw error
    }
    finally {
      initialization = null
    }
  }

  async function preferenceApi() {
    if (!enabled) throw new Error('Shopify privacy is not configured')
    await initialize()
    if (disposed) throw new Error('Shopify privacy controller is disposed')
    const api = browser.getCustomerPrivacy()
    if (!api) throw new Error('Shopify Customer Privacy API is unavailable')
    return api
  }

  return {
    initialize,
    async getPreferences() {
      const api = await preferenceApi()
      const consent = api.currentVisitorConsent()
      // Opt-out drafts show categories as enabled unless the visitor explicitly opted out.
      return {
        analytics: consent.analytics !== 'no',
        marketing: consent.marketing !== 'no',
        preferences: consent.preferences !== 'no',
      }
    },
    async savePreferences(preferences) {
      const api = await preferenceApi()
      // A timeout cannot cancel the SDK cookie write. Never overlap saves.
      if (preferenceSave) throw new ShopifyPrivacySavePendingError()
      const request = new Promise<void>((resolve, reject) => {
        api.setTrackingConsent({
          analytics: preferences.analytics,
          marketing: preferences.marketing,
          preferences: preferences.preferences,
          headlessStorefront: true,
          storefrontAccessToken: config.storefrontAccessToken,
          checkoutRootDomain: config.checkoutRootDomain,
          storefrontRootDomain: config.storefrontRootDomain,
        }, (result) => {
          if (result?.error) reject(new Error('Unable to save Shopify privacy preferences'))
          else resolve()
        })
      })
      preferenceSave = request
      const clearPending = () => { if (preferenceSave === request) preferenceSave = null }
      void request.then(() => {
        clearPending()
        if (!disposed) refreshPermissions()
      }, clearPending)
      try {
        await withTimeout(request, 10_000, 'Shopify privacy preferences save timed out')
      }
      catch (error) {
        if (preferenceSave === request) throw new ShopifyPrivacySavePendingError()
        throw error
      }
      if (disposed) throw new Error('Shopify privacy controller is disposed')
    },
    getPermissions: () => ({ ...permissions }),
    subscribe(listener) {
      subscribers.add(listener)
      return () => subscribers.delete(listener)
    },
    hasConsent() {
      if (disposed || !permissions.ready) return null
      try {
        const consent = browser.getCustomerPrivacy()?.currentVisitorConsent()
        if (!consent) return null
        return [consent.analytics, consent.marketing, consent.preferences]
          .some(value => value === 'yes' || value === 'no')
      }
      catch {
        return null
      }
    },
    dispose() {
      if (disposed) return
      disposed = true
      generation += 1
      if (listening) {
        browser.removeEventListener('visitorConsentCollected', consentListener)
        listening = false
      }
      initialized = false
      subscribers.clear()
    },
  }
}
