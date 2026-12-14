// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick, ref } from 'vue'
import { useProductPurchase } from '../../../composables/useProductPurchase'
import { useCartStore } from '../../../stores/cart'
import type { ProductDetail } from '../../../types/product'

const runtime = vi.hoisted(() => ({ public: { useMock: true, 'seo-utils': {} }, app: { baseURL: '/', buildAssetsDir: '/_nuxt/', cdnURL: '' } }))
mockNuxtImport('useRuntimeConfig', () => () => runtime)

function productDetail(overrides: Partial<ProductDetail> = {}): ProductDetail {
  return {
    id: 'product-1',
    slug: 'winter-glove',
    title: 'Winter Glove',
    image: '/glove.jpg',
    price: 20,
    originalPrice: 30,
    currency: 'USD',
    available: true,
    description: 'Warm gloves.',
    subtitle: 'Cold-weather grip.',
    images: ['/glove.jpg'],
    colors: [
      { id: 'black', name: 'Black' },
      { id: 'red', name: 'Red' },
    ],
    sizes: [
      { id: 's', label: 'S' },
      { id: 'm', label: 'M' },
    ],
    variants: [
      {
        skuId: 'sku-black-s',
        colorId: 'black',
        sizeId: 's',
        price: 24,
        originalPrice: 30,
        discountPercentage: 20,
        maxQuantity: 3,
        available: true,
      },
      {
        skuId: 'sku-black-m',
        colorId: 'black',
        sizeId: 'm',
        price: 20,
        originalPrice: 40,
        maxQuantity: 2,
        available: true,
      },
      { skuId: 'sku-red-s', colorId: 'red', sizeId: 's', price: 18, originalPrice: 30, available: false },
      { skuId: 'sku-red-m', colorId: 'red', sizeId: 'm', price: 18, originalPrice: 30, available: false },
    ],
    features: [],
    specGroups: [],
    ...overrides,
  }
}

describe('useProductPurchase', () => {
  it('clears a size when the new color has no such variant, but retains an existing sold-out variant for restock', () => {
    setActivePinia(createPinia())
    const purchase = useProductPurchase(ref(productDetail({ variants: [
      { skuId: 'black-s', colorId: 'black', sizeId: 's', price: 20, available: true },
      { skuId: 'red-m', colorId: 'red', sizeId: 'm', price: 20, available: false },
    ] })))
    purchase.selectedSize = 's'
    purchase.selectedColor = 'red'
    expect(purchase.selectedSize).toBe('')
    expect(purchase.canAdd).toBe(false)
    purchase.selectedSize = 'm'
    expect(purchase.isNotifyMode).toBe(true)
  })

  it('uses the selected variant image in the gallery state and cart payload', async () => {
    const source = productDetail()
    source.colors[0] = { ...source.colors[0]!, image: '/black.jpg' }
    source.variants[1] = { ...source.variants[1]!, image: '/black-m.jpg' }
    const purchase = useProductPurchase(ref(source))
    expect(purchase.selectedImage).toBe('/glove.jpg')
    purchase.selectedColor = 'black'
    expect(purchase.selectedImage).toBe('/black.jpg')
    purchase.selectedSize = 'm'
    expect(purchase.selectedImage).toBe('/black-m.jpg')
    await purchase.submit()
    expect(useCartStore().items[0]?.image).toBe('/black-m.jpg')
    expect(useCartStore().isOpen).toBe(true)
  })
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    runtime.public.useMock = true
  })

  it('adds complete cart item data for the selected variant', () => {
    const purchase = useProductPurchase(ref(productDetail()))
    purchase.selectedColor = 'black'
    purchase.selectedSize = 'm'

    purchase.addToBag()

    expect(useCartStore().items[0]).toMatchObject({
      id: 'sku-black-m',
      productId: 'product-1',
      skuId: 'sku-black-m',
      title: 'Winter Glove',
      quantity: 1,
      price: 20,
      image: '/glove.jpg',
      variant: 'Black / M',
      color: 'Black',
      size: 'M',
      currency: 'USD',
      originalPrice: 40,
      maxQuantity: 2,
    })
  })

  it('starts with no selected options and requires colour before showing the size prompt', () => {
    const purchase = useProductPurchase(ref(productDetail()))

    purchase.addToBag()

    expect(purchase.selectedColor).toBe('')
    expect(purchase.selectedSize).toBe('')
    expect(purchase.canAdd).toBe(false)
    expect(purchase.isActionable).toBe(false)
    expect(purchase.addLabel).toBe('Please select a color')
    expect(useCartStore().items).toEqual([])
    purchase.selectedColor = 'black'
    expect(purchase.addLabel).toBe('Please select a size')
  })

  it('keeps sizes with stock in any colour selectable and preserves a size when a matching colour is chosen', () => {
    const purchase = useProductPurchase(ref(productDetail({ variants: [
      { skuId: 'black-s', colorId: 'black', sizeId: 's', price: 24, maxQuantity: 0, available: false },
      { skuId: 'red-s', colorId: 'red', sizeId: 's', price: 24, maxQuantity: 4, available: true },
      { skuId: 'red-m', colorId: 'red', sizeId: 'm', price: 20, maxQuantity: 2, available: false },
      { skuId: 'legacy', colorId: '', sizeId: '', price: 20, maxQuantity: 9, available: true },
    ] })))

    expect(purchase.unavailableSizes).toEqual(['m'])
    purchase.selectedSize = 'm'
    expect(purchase.skuLabel).toBe('red-m')
    expect(purchase.maxQuantity).toBe(2)
    expect(purchase.soldOutOnline).toBe(true)
    purchase.selectedSize = 's'
    expect(purchase.soldOutOnline).toBe(false)
    expect(purchase.unavailableColors).toEqual(['black'])
    expect(purchase.addLabel).toBe('Please select a color')
    expect(purchase.canAdd).toBe(false)
    purchase.selectedColor = 'red'
    expect(purchase.selectedSize).toBe('s')
    expect(purchase.maxQuantity).toBe(4)
    expect(purchase.canAdd).toBe(true)
    purchase.selectedColor = ''
    expect(purchase.selectedSize).toBe('s')
  })

  it('updates price, original price, and discount labels for the selected sku', () => {
    const purchase = useProductPurchase(ref(productDetail()))

    expect(purchase.skuLabel).toBe('sku-black-s')
    purchase.selectedColor = 'black'
    purchase.selectedSize = 's'
    expect(purchase.priceLabel).toBe('$24.00')
    expect(purchase.originalPriceLabel).toBe('$30.00')
    expect(purchase.discountLabel).toBe('-20%')

    purchase.selectedSize = 'm'
    expect(purchase.skuLabel).toBe('sku-black-m')
    expect(purchase.priceLabel).toBe('$20.00')
    expect(purchase.originalPriceLabel).toBe('$40.00')
    expect(purchase.discountLabel).toBe('-50%')
  })

  it('shows sold-out selections as sold out without adding to cart', () => {
    const purchase = useProductPurchase(ref(productDetail()))

    purchase.selectedColor = 'red'
    purchase.selectedSize = 's'
    purchase.submit()

    expect(purchase.unavailableColors).toContain('red')
    expect(purchase.soldOutOnline).toBe(true)
    expect(purchase.isNotifyMode).toBe(true)
    expect(purchase.isActionable).toBe(false)
    expect(purchase.addLabel).toBe('Sold Out')
    expect(useCartStore().items).toEqual([])
  })

  it('uses the selected SKU stock as the quantity ceiling', async () => {
    const purchase = useProductPurchase(ref(productDetail()))
    purchase.selectedSize = 's'
    purchase.quantity = 4

    await nextTick()

    expect(purchase.maxQuantity).toBe(3)
    expect(purchase.quantity).toBe(3)
  })

  it('resets selected options and quantity when the product changes', async () => {
    const product = ref(productDetail())
    const purchase = useProductPurchase(product)
    purchase.selectedColor = 'black'
    purchase.selectedSize = 'm'
    purchase.quantity = 3

    product.value = productDetail({
      id: 'product-2',
      colors: [{ id: 'olive', name: 'Olive' }],
      sizes: [{ id: 'l', label: 'L' }],
      variants: [
        { skuId: 'sku-olive-l', colorId: 'olive', sizeId: 'l', price: 22, available: true },
      ],
    })
    await nextTick()

    expect(purchase.selectedColor).toBe('')
    expect(purchase.selectedSize).toBe('')
    expect(purchase.quantity).toBe(1)
  })

  it('requires an exact sold-out variant before enabling a configured reminder', async () => {
    runtime.public.useMock = false
    const notify = vi.fn()
    const enabled = ref(true)
    const purchase = useProductPurchase(ref(productDetail({
      id: 'gid://shopify/Product/1',
      variants: productDetail().variants.map((variant, index) => ({
        ...variant,
        skuId: `gid://shopify/ProductVariant/${index + 1}`,
      })),
    })), { restockEnabled: enabled, onRestock: notify })

    purchase.selectedColor = 'red'
    expect(purchase.isNotifyMode).toBe(false)
    expect(purchase.isActionable).toBe(false)
    purchase.selectedSize = 'm'
    expect(purchase.isNotifyMode).toBe(true)
    expect(purchase.isActionable).toBe(true)
    await purchase.submit()
    expect(notify).toHaveBeenCalledWith('gid://shopify/ProductVariant/4')
  })

  it('restores only a real matching Shopify variant from a query id', () => {
    runtime.public.useMock = false
    const purchase = useProductPurchase(ref(productDetail({
      variants: [
        { skuId: 'gid://shopify/ProductVariant/1', colorId: 'black', sizeId: 's', price: 20, available: true },
        { skuId: 'gid://shopify/ProductVariant/2', colorId: 'red', sizeId: 'm', price: 20, available: false },
      ],
    })))

    expect(purchase.selectVariant('gid://shopify/ProductVariant/2')).toBe(true)
    expect(purchase.selectedColor).toBe('red')
    expect(purchase.selectedSize).toBe('m')
    expect(purchase.selectVariant('sku-black-s')).toBe(false)
    expect(purchase.selectVariant('gid://shopify/ProductVariant/404')).toBe(false)
  })

  it('blocks repeat submissions while awaiting the cart and clears pending state', async () => {
    let finish!: (value: { success: boolean }) => void
    const add = vi.spyOn(useCartStore(), 'addItem').mockReturnValue(new Promise(resolve => { finish = resolve }))
    const purchase = useProductPurchase(ref(productDetail()))
    purchase.selectedColor = 'black'
    purchase.selectedSize = 's'
    const pending = purchase.submit()
    purchase.submit()
    expect(purchase.isSubmitting).toBe(true)
    expect(purchase.isActionable).toBe(false)
    expect(add).toHaveBeenCalledTimes(1)
    finish({ success: true })
    await pending
    expect(purchase.isSubmitting).toBe(false)
    expect(purchase.isActionable).toBe(true)
    expect(purchase.addError).toBe('')
  })

  it('exposes failure, keeps the selection and allows retry', async () => {
    vi.spyOn(useCartStore(), 'addItem').mockResolvedValueOnce({ success: false }).mockResolvedValueOnce({ success: true })
    const purchase = useProductPurchase(ref(productDetail()))
    purchase.selectedColor = 'black'
    purchase.selectedSize = 's'
    await purchase.submit()
    expect(purchase.addError).toBe('commerce.product.addFailed')
    expect(purchase.isSubmitting).toBe(false)
    expect(purchase.selectedSize).toBe('s')
    const retry = purchase.submit()
    expect(purchase.addError).toBe('')
    await retry
    expect(purchase.addError).toBe('')
  })

  it('allows quantities above ten for unknown stock without persisting invented inventory', async () => {
    runtime.public.useMock = false
    const purchase = useProductPurchase(ref(productDetail({
      variants: [{ skuId: 'sku-black-s', colorId: 'black', sizeId: 's', price: 20, available: true }],
    })))
    const add = vi.spyOn(useCartStore(), 'addItem').mockResolvedValue({ success: true })
    purchase.selectedColor = 'black'
    purchase.selectedSize = 's'
    purchase.quantity = 12
    await nextTick()
    expect(purchase.quantity).toBe(12)
    await purchase.submit()
    expect(add.mock.calls[0]?.[0]).toMatchObject({ quantity: 12 })
    expect(add.mock.calls[0]?.[0].maxQuantity).toBeUndefined()
    purchase.quantity = 251
    await nextTick()
    expect(purchase.quantity).toBe(250)
  })

  it('releases the submission guard after an unexpected error', async () => {
    vi.spyOn(useCartStore(), 'addItem').mockRejectedValueOnce(new Error('unexpected'))
    const purchase = useProductPurchase(ref(productDetail()))
    purchase.selectedColor = 'black'
    purchase.selectedSize = 's'
    await purchase.submit()
    expect(purchase.isSubmitting).toBe(false)
    expect(purchase.isActionable).toBe(true)
    expect(purchase.addError).toBe('commerce.product.addFailed')
  })

  it('blocks a SKU with explicitly zero inventory', async () => {
    const purchase = useProductPurchase(ref(productDetail({
      variants: [{ skuId: 'sku-black-s', colorId: 'black', sizeId: 's', price: 20, available: true, maxQuantity: 0 }],
    })))
    purchase.selectedColor = 'black'
    purchase.selectedSize = 's'
    await purchase.submit()
    expect(purchase.isActionable).toBe(false)
    expect(useCartStore().items).toEqual([])
  })
})
