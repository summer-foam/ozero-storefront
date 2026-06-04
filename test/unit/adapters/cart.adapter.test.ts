import { describe, it, expect } from 'vitest'
import { mapCartItem, mapCart } from '../../../services/adapters/cart.adapter'

describe('mapCartItem', () => {
  it('maps backend fields to the stable CartItem shape', () => {
    const raw = { id: 9, productId: 2, skuId: 5, productName: 'Bag', quantity: 3, price: 20 }
    expect(mapCartItem(raw)).toEqual({
      id: '9',
      productId: '2',
      skuId: '5',
      title: 'Bag',
      quantity: 3,
      price: 20,
    })
  })

  it('falls back id to skuId and price to sellingPrice', () => {
    expect(mapCartItem({ skuId: 5, sellingPrice: 12 })).toMatchObject({
      id: '5',
      skuId: '5',
      price: 12,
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
    })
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
