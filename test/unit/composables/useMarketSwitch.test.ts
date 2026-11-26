// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useCookie, useRouter, useState } from '#app'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMarketSwitch } from '~~/composables/useMarketSwitch'
import { setDynamicUsdCountries } from '~~/config/storefront-markets'

const context = vi.hoisted(() => ({
  locale: { value: 'en' }, route: { fullPath: '/collections/all?page=2&sort=price#products', path: '/collections/all', query: {}, params: {}, meta: {}, matched: [] },
  push: vi.fn(),
  cart: { checkoutPending: false, beginMarketSwitch: vi.fn(), endMarketSwitch: vi.fn(), waitForCartWrites: vi.fn(), ensureCurrentMarket: vi.fn() },
}))
mockNuxtImport('useI18n', () => () => ({ locale: context.locale }))
mockNuxtImport('useRoute', () => () => context.route)
mockNuxtImport('useCartStore', () => () => context.cart)

beforeEach(() => {
  vi.resetAllMocks()
  setDynamicUsdCountries(null)
  useCookie<string>('ozero_country').value = ''
  useState('storefront-usd-countries').value = [
    { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
    { isoCode: 'JP', name: 'Japan', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
    { isoCode: 'KR', name: 'South Korea', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
  ]
  useState('storefront-usd-countries-source').value = 'fallback'
  useState('storefront-market-switching', () => false).value = false
  vi.spyOn(useRouter(), 'push').mockImplementation(context.push)
  context.locale.value = 'en'
  context.cart.checkoutPending = false
  context.cart.ensureCurrentMarket.mockResolvedValue(true)
  context.push.mockImplementation(async (path: string) => {
    context.route.fullPath = path
    context.locale.value = path.startsWith('/ja') ? 'ja' : path.startsWith('/ko') ? 'ko' : 'en'
  })
  context.route.fullPath = '/collections/all?page=2&sort=price#products'
})

describe('confirmed market changes', () => {
  it('returns unchanged for the current country without navigating or syncing', async () => {
    expect(await useMarketSwitch().switchMarket('en')).toEqual({ status: 'unchanged' })
    expect(context.push).not.toHaveBeenCalled()
    expect(context.cart.ensureCurrentMarket).not.toHaveBeenCalled()
  })

  it('returns switched after preserving the browsing path and synchronizing the country', async () => {
    const change = useMarketSwitch()
    expect(await change.switchMarket('ja')).toEqual({ status: 'switched' })
    expect(context.route.fullPath).toBe('/ja/collections/all#products')
    expect(context.cart.ensureCurrentMarket).toHaveBeenCalledWith('JP')
    expect(useCookie<string>('ozero_country').value).toBe('JP')
    expect(change.switching.value).toBe(false)
  })

  it('switches country independently without navigating away from the active locale', async () => {
    useState<unknown[]>('storefront-usd-countries').value = [
      { isoCode: 'US', name: 'United States', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
      { isoCode: 'CA', name: 'Canada', currencyCode: 'USD', currencySymbol: '$', availableLanguages: [] },
    ]
    const change = useMarketSwitch()
    expect(await change.switchMarket({ countryCode: 'CA', locale: 'en' })).toEqual({ status: 'switched' })
    expect(context.push).not.toHaveBeenCalled()
    expect(useCookie<string>('ozero_country').value).toBe('CA')
    expect(context.cart.ensureCurrentMarket).toHaveBeenCalledWith('CA')
  })

  it('switches language independently while keeping the persisted USD country', async () => {
    useCookie<string>('ozero_country').value = 'US'
    const change = useMarketSwitch()
    expect(await change.switchMarket({ countryCode: 'US', locale: 'ja' })).toEqual({ status: 'switched' })
    expect(context.route.fullPath).toBe('/ja/collections/all#products')
    expect(useCookie<string>('ozero_country').value).toBe('US')
    expect(context.cart.ensureCurrentMarket).toHaveBeenCalledWith('US')
  })

  it.each(['reject', 'abort'])('reports %s navigation failure without changing the cart or country', async mode => {
    if (mode === 'reject') context.push.mockRejectedValue(new Error('offline'))
    else context.push.mockResolvedValue(new Error('navigation aborted'))
    const change = useMarketSwitch()
    expect(await change.switchMarket('ja')).toEqual({ status: 'navigation-failed' })
    expect(context.locale.value).toBe('en')
    expect(useCookie<string>('ozero_country').value).toBe('')
    expect(context.cart.ensureCurrentMarket).not.toHaveBeenCalled()
    expect(change.switching.value).toBe(false)
    expect(context.cart.endMarketSwitch).toHaveBeenCalledOnce()
  })

  it.each(['false', 'reject'])('reports %s cart failure while retaining the successful country change', async mode => {
    if (mode === 'reject') context.cart.ensureCurrentMarket.mockRejectedValue(new Error('offline'))
    else context.cart.ensureCurrentMarket.mockResolvedValue(false)
    expect(await useMarketSwitch().switchMarket('ko')).toEqual({ status: 'cart-sync-failed' })
    expect(context.locale.value).toBe('ko')
    expect(useCookie<string>('ozero_country').value).toBe('KR')
  })

  it('does not reconcile the requested country when navigation redirects to a different country', async () => {
    context.push.mockResolvedValue(undefined)
    expect(await useMarketSwitch().switchMarket('ja')).toEqual({ status: 'navigation-failed' })
    expect(context.locale.value).toBe('en')
    expect(context.cart.ensureCurrentMarket).not.toHaveBeenCalled()
  })

  it('blocks duplicate changes and explicit retries until the pending change completes', async () => {
    let finish!: (value: boolean) => void
    context.cart.ensureCurrentMarket.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const change = useMarketSwitch()
    const pending = change.switchMarket('ja')
    expect(await change.switchMarket('ko')).toEqual({ status: 'busy' })
    expect(await change.retryCurrentMarket()).toEqual({ status: 'busy' })
    await vi.waitFor(() => expect(finish).toBeTypeOf('function'))
    finish(true)
    expect(await pending).toEqual({ status: 'switched' })
  })

  it('explicitly retries cart sync for the actual country without navigating', async () => {
    context.locale.value = 'ja'
    const change = useMarketSwitch()
    expect(await change.retryCurrentMarket()).toEqual({ status: 'switched' })
    expect(context.cart.ensureCurrentMarket).toHaveBeenCalledWith('JP')
    expect(context.push).not.toHaveBeenCalled()
    expect(change.switching.value).toBe(false)
  })

  it('rejects invalid destinations and locks changes during checkout', async () => {
    const change = useMarketSwitch()
    expect(await change.switchMarket('es')).toEqual({ status: 'invalid' })
    expect(await change.switchMarket({ countryCode: 'ZZ', locale: 'en' })).toEqual({ status: 'invalid' })
    expect(await change.switchMarket(null)).toEqual({ status: 'invalid' })
    context.cart.checkoutPending = true
    expect(await change.switchMarket('ja')).toEqual({ status: 'busy' })
    expect(context.push).not.toHaveBeenCalled()
  })
})
