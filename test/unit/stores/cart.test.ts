// @vitest-environment nuxt

import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useCartStore } from '../../../stores/cart'
import type { CartItem } from '../../../types/cart'

function cartItem(overrides: Partial<CartItem> = {}): CartItem {
  return {
    id: 'line-1',
    productId: 'product-1',
    skuId: 'sku-1',
    title: 'Glove - Black / M',
    quantity: 1,
    price: 20,
    image: '/glove.jpg',
    variant: 'Black / M',
    currency: 'USD',
    maxQuantity: 5,
    ...overrides,
  }
}

describe('useCartStore', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('merges items with the same skuId and clamps to maxQuantity', () => {
    const store = useCartStore()

    store.addItem(cartItem({ quantity: 3 }))
    store.addItem(cartItem({ quantity: 4 }))

    expect(store.items).toHaveLength(1)
    expect(store.items[0]?.quantity).toBe(5)
  })

  it('updates item quantity and removes the item when quantity is zero', () => {
    const store = useCartStore()

    store.addItem(cartItem({ quantity: 2 }))
    store.updateQuantity('sku-1', 4)
    expect(store.items[0]?.quantity).toBe(4)

    store.updateQuantity('sku-1', 0)
    expect(store.items).toEqual([])
  })

  it('clears all items without closing the drawer state', () => {
    const store = useCartStore()

    store.addItem(cartItem())
    store.clear()

    expect(store.items).toEqual([])
    expect(store.isOpen).toBe(true)
  })

  it('hydrates items from localStorage and persists item changes', async () => {
    localStorage.setItem('ozero_cart_v1', JSON.stringify({ items: [cartItem({ quantity: 2 })] }))
    const store = useCartStore()

    expect(store.items).toHaveLength(1)
    expect(store.items[0]?.quantity).toBe(2)

    store.updateQuantity('sku-1', 3)
    await nextTick()

    expect(JSON.parse(localStorage.getItem('ozero_cart_v1') ?? '{}')).toMatchObject({
      items: [{ skuId: 'sku-1', quantity: 3 }],
    })
  })
})
