// @vitest-environment nuxt
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { useRouter, useState } from '#app'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useMarketSwitch } from '~~/composables/useMarketSwitch'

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
    expect(change.switching.value).toBe(false)
  })

  it.each(['reject', 'abort'])('reports %s navigation failure without changing the cart', async mode => {
    if (mode === 'reject') context.push.mockRejectedValue(new Error('offline'))
    else context.push.mockResolvedValue(new Error('navigation aborted'))
    const change = useMarketSwitch()
    expect(await change.switchMarket('ja')).toEqual({ status: 'navigation-failed' })
    expect(context.locale.value).toBe('en')
    expect(context.cart.ensureCurrentMarket).not.toHaveBeenCalled()
    expect(change.switching.value).toBe(false)
    expect(context.cart.endMarketSwitch).toHaveBeenCalledOnce()
  })

  it.each(['false', 'reject'])('reports %s cart failure while retaining the successful country change', async mode => {
    if (mode === 'reject') context.cart.ensureCurrentMarket.mockRejectedValue(new Error('offline'))
    else context.cart.ensureCurrentMarket.mockResolvedValue(false)
    expect(await useMarketSwitch().switchMarket('ko')).toEqual({ status: 'cart-sync-failed' })
    expect(context.locale.value).toBe('ko')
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
    expect(await change.switchMarket(null)).toEqual({ status: 'invalid' })
    context.cart.checkoutPending = true
    expect(await change.switchMarket('ja')).toEqual({ status: 'busy' })
    expect(context.push).not.toHaveBeenCalled()
  })
})
