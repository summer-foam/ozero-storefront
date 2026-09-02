// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick, ref } from 'vue'
import { useProductPurchase } from '../../../composables/useProductPurchase'
import { useCartStore } from '../../../stores/cart'
import type { ProductDetail } from '../../../types/product'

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
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('adds complete cart item data for the selected variant', () => {
    const purchase = useProductPurchase(ref(productDetail()))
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

  it('selects the first color by default and blocks add-to-bag until a size is selected', () => {
    const purchase = useProductPurchase(ref(productDetail()))

    purchase.addToBag()

    expect(purchase.selectedColor).toBe('black')
    expect(purchase.selectedSize).toBe('')
    expect(purchase.canAdd).toBe(false)
    expect(purchase.isActionable).toBe(false)
    expect(purchase.addLabel).toBe('Please select a size')
    expect(useCartStore().items).toEqual([])
  })

  it('updates price, original price, and discount labels for the selected sku', () => {
    const purchase = useProductPurchase(ref(productDetail()))

    expect(purchase.skuLabel).toBe('sku-black-s')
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

    expect(purchase.selectedColor).toBe('olive')
    expect(purchase.selectedSize).toBe('')
    expect(purchase.quantity).toBe(1)
  })
})
