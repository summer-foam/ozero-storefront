// @vitest-environment nuxt

import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import { useProductRecommendations } from '~~/composables/useProductRecommendations'
import type { ProductCard, ProductDetail } from '~~/types/product'

const mocks = vi.hoisted(() => ({ fetchById: vi.fn() }))
const market = { countryCode: ref('US'), language: ref('EN') }
const cart = { marketBusy: false, syncError: '', cartId: '', marketReady: true, addItem: vi.fn(async () => ({ success: true })) }

mockNuxtImport('useStorefrontMarket', () => () => market)
mockNuxtImport('useCartStore', () => () => cart)
vi.mock('~~/composables/useProductDetail', () => ({ useProductDetail: () => ({ fetchById: mocks.fetchById }) }))

const cards: ProductCard[] = [{ id: 'p1', slug: 'glove', title: 'Glove', image: '/g.jpg', price: 20, currency: 'USD', available: true }]
const detail = (id = 'p1'): ProductDetail => ({
  ...cards[0]!, id, description: '', subtitle: '', images: ['/g.jpg'],
  colors: [{ id: 'black', name: 'Black', image: '/black.jpg' }], sizes: [{ id: 'm', label: 'M' }],
  variants: [{ skuId: 'gid://shopify/ProductVariant/1', colorId: 'black', sizeId: 'm', price: 22, available: true, image: '/black-m.jpg' }],
  features: [], specGroups: [], videos: [],
})

describe('useProductRecommendations', () => {
  const scopes: ReturnType<typeof effectScope>[] = []
  function createController() {
    const scope = effectScope()
    scopes.push(scope)
    return scope.run(() => useProductRecommendations(ref(cards)))!
  }
  beforeEach(() => { market.countryCode.value = 'US'; market.language.value = 'EN'; vi.clearAllMocks() })
  afterEach(() => { scopes.splice(0).forEach(scope => scope.stop()) })

  it('loads stable product detail only when options are opened', async () => {
    mocks.fetchById.mockResolvedValue(detail())
    const controller = createController()

    expect(mocks.fetchById).not.toHaveBeenCalled()
    await controller.openOptions('p1')

    expect(mocks.fetchById).toHaveBeenCalledWith('p1')
    expect(controller.items[0]?.detail?.id).toBe('p1')
    expect(controller.items[0]?.open).toBe(true)
    expect(controller.items[0]?.purchase.selectedColor).toBe('')
    expect(controller.items[0]?.purchase.selectedImage).toBe('/g.jpg')
    expect(controller.items[0]?.purchase.needsSize).toBe(true)
    expect(controller.items[0]?.purchase.unavailableSizes).toEqual([])
    controller.selectSize('p1', 'm')
    expect(controller.items[0]?.purchase.isActionable).toBe(false)
    await controller.add('p1')
    expect(cart.addItem).not.toHaveBeenCalled()
    controller.selectColor('p1', 'black')
    expect(controller.items[0]?.purchase.isActionable).toBe(true)
    expect(controller.items[0]?.purchase.selectedImage).toBe('/black-m.jpg')
  })

  it('ignores a stale detail response after the storefront market changes', async () => {
    let resolveFirst!: (value: ProductDetail) => void
    mocks.fetchById
      .mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
      .mockResolvedValueOnce(detail('fresh'))
    const controller = createController()
    const first = controller.openOptions('p1')

    market.countryCode.value = 'CA'
    await expect.poll(() => mocks.fetchById.mock.calls.length).toBe(2)
    resolveFirst(detail('stale'))
    await first
    await expect.poll(() => controller.items[0]?.detail?.id).toBe('fresh')
  })

  it('coalesces rapid add requests for the same item', async () => {
    mocks.fetchById.mockResolvedValue(detail())
    let release!: () => void
    cart.addItem.mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ success: true }) }))
    const controller = createController()
    await controller.openOptions('p1')
    controller.selectColor('p1', 'black')
    controller.items[0]!.purchase.selectedSize = 'm'

    const first = controller.add('p1')
    const second = controller.add('p1')
    expect(cart.addItem).toHaveBeenCalledTimes(1)
    release()
    await Promise.all([first, second])
  })

  it('updates bounded slots when the reactive product list changes', () => {
    const source = ref<ProductCard[]>([])
    const scope = effectScope(); scopes.push(scope)
    const controller = scope.run(() => useProductRecommendations(() => source.value))!
    expect(controller.items).toHaveLength(0)
    source.value = [{ ...cards[0]!, id: 'p2', slug: 'mitt' }]
    expect(controller.items.map(item => item.product.id)).toEqual(['p2'])
  })
})
