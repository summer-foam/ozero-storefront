// @vitest-environment nuxt
import { mount, flushPromises } from '@vue/test-utils'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { defineComponent, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useProductVariantUrl } from '~~/composables/useProductVariantUrl'
import { useNuxtApp } from '#app'
import type { ProductPurchase } from '~~/composables/useProductPurchase'
import type { ProductDetail } from '~~/types/product'

const state = vi.hoisted(() => ({ route: {} as Record<string, unknown>, replace: vi.fn() }))
const market = { countryCode: ref('US'), language: ref('EN') }
mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('useRoute', () => () => state.route)
const id = 'gid://shopify/ProductVariant/42'
function setup() {
  const product = ref({ id: 'gid://shopify/Product/1', slug: 'glove', colors: [{ id: 'Black', name: 'Black' }, { id: 'Red', name: 'Red' }] } as unknown as ProductDetail)
  const purchase = reactive({ selectedVariantId: '', selectedColor: '', selectedSize: '', selectVariant: vi.fn((variant: string) => {
    if (variant !== id) return false
    purchase.selectedVariantId = variant
    purchase.selectedColor = 'Red'
    purchase.selectedSize = 'M'
    return true
  }) }) as unknown as ProductPurchase
  const wrapper = mount(defineComponent({ setup() { useProductVariantUrl(product, purchase); return () => null } }))
  return { purchase, product, wrapper }
}
describe('variant URL synchronization', () => {
  beforeEach(() => {
    market.countryCode.value = 'US'
    market.language.value = 'EN'
    state.route = reactive({ path: '/product/glove', params: { slug: 'glove' }, query: { campaign: 'summer' } as Record<string, string>, hash: '#details' })
    vi.restoreAllMocks()
    state.replace = vi.spyOn(useNuxtApp().$router, 'replace').mockResolvedValue(undefined)
  })
  it('restores an incoming exact variant without rewriting the route', async () => {
    state.route.query.variant = id
    const { purchase, wrapper } = setup()
    await flushPromises()
    expect(purchase.selectedVariantId).toBe(id)
    expect(purchase.selectedColor).toBe('Red')
    expect(state.replace).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it.each([undefined, 'gid://shopify/ProductVariant/404'])('leaves options blank for a missing or invalid variant (%s)', (variant) => {
    if (variant) state.route.query.variant = variant
    const { purchase, wrapper } = setup()
    expect(purchase.selectedColor).toBe('')
    expect(purchase.selectedSize).toBe('')
    wrapper.unmount()
  })
  it('preserves campaign and hash when choosing a variant and removes incomplete selections', async () => {
    const { purchase, wrapper } = setup()
    purchase.selectedVariantId = id
    await flushPromises()
    expect(state.replace).toHaveBeenLastCalledWith({ path: '/product/glove', query: { campaign: 'summer', variant: id }, hash: '#details' })
    state.route.query.variant = id
    await flushPromises()
    purchase.selectedVariantId = ''
    await flushPromises()
    expect(state.replace).toHaveBeenLastCalledWith({ path: '/product/glove', query: { campaign: 'summer' }, hash: '#details' })
    wrapper.unmount()
  })
  it('does not write a stale product selection during navigation or mock ids', async () => {
    const { purchase, wrapper } = setup()
    purchase.selectedVariantId = 'mock-sku'
    await flushPromises()
    state.route.params.slug = 'other'
    purchase.selectedVariantId = id
    await flushPromises()
    expect(state.replace).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('clears selection when browser navigation removes the variant query', async () => {
    state.route.query.variant = id
    const { purchase, wrapper } = setup()
    expect(purchase.selectedSize).toBe('M')
    delete state.route.query.variant
    await flushPromises()
    expect(purchase.selectedSize).toBe('')
    expect(purchase.selectedColor).toBe('')
    wrapper.unmount()
  })
  it('keeps an incomplete new color selection when its own URL update removes the old variant', async () => {
    state.route.query.variant = id
    const { purchase, wrapper } = setup()
    state.replace.mockImplementation(async (location) => { state.route.query = location.query })
    purchase.selectedColor = 'Blue'
    purchase.selectedSize = ''
    purchase.selectedVariantId = ''
    await flushPromises()
    expect(state.route.query.variant).toBeUndefined()
    expect(purchase.selectedColor).toBe('Blue')
    wrapper.unmount()
  })
  it('preserves the deep link while market reset awaits refreshed product data', async () => {
    state.route.query.variant = id
    const { purchase, product, wrapper } = setup()
    market.countryCode.value = 'JP'
    purchase.selectedVariantId = ''
    purchase.selectedSize = ''
    await flushPromises()
    expect(state.replace).not.toHaveBeenCalled()
    product.value = { ...product.value, currency: 'JPY' }
    await flushPromises()
    expect(purchase.selectedVariantId).toBe(id)
    expect(purchase.selectedSize).toBe('M')
    wrapper.unmount()
  })
})
