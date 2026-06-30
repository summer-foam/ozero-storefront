import { describe, it, expect } from 'vitest'
import { mapCartItem, mapCart, mapCartRecon } from '../../../services/adapters/cart.adapter'

describe('mapCartItem', () => {
  it('maps backend fields to the stable CartItem shape', () => {
    const raw = {
      id: 9,
      productId: 2,
      skuId: 5,
      productName: 'Bag',
      quantity: 3,
      price: 20,
      coverImage: '/bag.jpg',
      skuName: 'Black / M',
      currencyName: 'USD',
      originalPrice: 25,
      stockQuantity: 8,
    }
    expect(mapCartItem(raw)).toEqual({
      id: '9',
      productId: '2',
      skuId: '5',
      title: 'Bag',
      quantity: 3,
      price: 20,
      image: '/bag.jpg',
      variant: 'Black / M',
      currency: 'USD',
      originalPrice: 25,
      maxQuantity: 8,
    })
  })

  it('falls back id to skuId, price to sellingPrice, and image to image', () => {
    expect(mapCartItem({ skuId: 5, sellingPrice: 12, image: '/fallback.jpg', currencyName: 'eur' })).toMatchObject({
      id: '5',
      skuId: '5',
      price: 12,
      image: '/fallback.jpg',
      currency: 'EUR',
    })
  })

  it('defaults missing numbers to 0 and strings to empty', () => {
    expect(mapCartItem(undefined)).toEqual({
      id: '',
      productId: '',
      skuId: '',
      title: '',
      quantity: 0,
      price: 0,
      image: '',
      variant: '',
      currency: 'USD',
    })
  })

  it('omits originalPrice when it is not above the selling price', () => {
    expect(mapCartItem({ price: 20, originalPrice: 20 })).not.toHaveProperty('originalPrice')
    expect(mapCartItem({ price: 20, originalPrice: 15 })).not.toHaveProperty('originalPrice')
  })
})

describe('mapCart', () => {
  it('maps an items array', () => {
    const cart = mapCart({ items: [{ id: 1, quantity: 2, price: 5 }] })
    expect(cart.items).toHaveLength(1)
    expect(cart.items[0]).toMatchObject({ id: '1', quantity: 2, price: 5 })
  })

  it('returns empty items when items is not an array', () => {
    expect(mapCart({ items: 'nope' })).toEqual({ items: [] })
    expect(mapCart(undefined)).toEqual({ items: [] })
  })
})

describe('mapCartRecon', () => {
  it('maps price, stock, and removed reconciliation changes', () => {
    const result = mapCartRecon({
      changes: [
        { skuId: 1, type: 'price', message: 'Price changed', newPrice: 24.99 },
        { skuId: 2, type: 'stock', message: 'Only 2 left', newStock: 2 },
        { skuId: 3, type: 'removed', message: 'Removed from sale' },
      ],
    })

    expect(result.ok).toBe(false)
    expect(result.changes).toEqual([
      { skuId: '1', type: 'price', message: 'Price changed', newPrice: 24.99 },
      { skuId: '2', type: 'stock', message: 'Only 2 left', newStock: 2 },
      { skuId: '3', type: 'removed', message: 'Removed from sale' },
    ])
  })

  it('returns ok when there are no reconciliation changes', () => {
    expect(mapCartRecon({ changes: [] })).toEqual({ ok: true, changes: [] })
    expect(mapCartRecon(undefined)).toEqual({ ok: true, changes: [] })
  })
})
