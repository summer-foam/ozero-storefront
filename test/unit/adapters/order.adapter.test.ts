import { describe, expect, it } from 'vitest'
import { mapOrderDetail, mapOrderList } from '../../../services/adapters/order.adapter'

describe('mapOrderDetail', () => {
  it('maps Tarbo order detail fields into a stable frontend model', () => {
    const order = mapOrderDetail({
      orderNum: 'OE26070101',
      email: 'shopper@example.com',
      paymentType: 'PayPal',
      orderState: 1,
      orderStateText: 'Payment Received',
      shipMethod: 'Free Shipping | 0',
      currency: 'usd',
      currencySign: '$',
      totalPrice: '128.5',
      shipFee: 0,
      paymentHandFee: 1.25,
      totalDiscountsPirce: 10,
      shoppingCountry: 'United States',
      shoppingFirstName: 'Ada',
      shoppingLastName: 'Lovelace',
      shoppingAddress: '1 Main Street',
      shoppingApartment: 'Apt 4',
      shoppingCity: 'Denver',
      shoppingProvince: 'CO',
      shoppingPostcode: '80202',
      shoppingTEL: '5551234567',
      orderDetailResponses: [
        {
          id: 11,
          productId: 22,
          skuId: 33,
          productName: 'OZERO Thermal Glove',
          skuName: 'Black / M',
          productImage: '/glove.jpg',
          quantity: 2,
          discountPrice: '64.25',
          actualTotalPrice: '128.5',
        },
      ],
    })

    expect(order).toEqual({
      orderNumber: 'OE26070101',
      email: 'shopper@example.com',
      status: 'Payment Received',
      statusCode: 1,
      paymentType: 'PayPal',
      shippingMethod: 'Free Shipping | 0',
      currency: 'USD',
      currencySign: '$',
      totals: {
        subtotal: 0,
        discount: 10,
        shipping: 0,
        paymentFee: 1.25,
        total: 128.5,
      },
      shippingAddress: {
        country: 'United States',
        firstName: 'Ada',
        lastName: 'Lovelace',
        address1: '1 Main Street',
        address2: 'Apt 4',
        city: 'Denver',
        state: 'CO',
        zipCode: '80202',
        phone: '5551234567',
      },
      items: [
        {
          id: '11',
          productId: '22',
          skuId: '33',
          title: 'OZERO Thermal Glove',
          variant: 'Black / M',
          image: '/glove.jpg',
          quantity: 2,
          price: 64.25,
          lineTotal: 128.5,
          currency: 'USD',
        },
      ],
    })
  })

  it('returns safe defaults when optional order fields are missing', () => {
    expect(mapOrderDetail(undefined)).toEqual({
      orderNumber: '',
      email: '',
      status: '',
      statusCode: 0,
      paymentType: '',
      shippingMethod: '',
      currency: 'USD',
      currencySign: '',
      totals: {
        subtotal: 0,
        discount: 0,
        shipping: 0,
        paymentFee: 0,
        total: 0,
      },
      shippingAddress: {
        country: '',
        firstName: '',
        lastName: '',
        address1: '',
        address2: '',
        city: '',
        state: '',
        zipCode: '',
        phone: '',
      },
      items: [],
    })
  })
})

describe('mapOrderList', () => {
  it('unwraps the list envelope and maps order summaries', () => {
    expect(mapOrderList({
      msg: null,
      data: {
        orderViewResponses: [
          {
            id: 77,
            orderNum: 'OE26070101',
            orderState: 1,
            orderStateText: 'Payment Received',
            currency: 'usd',
            currencySign: '$',
            realTotalPrice: 128.5,
            totalPrice: 140,
            totalQuantity: 2,
            createDate: '2026-07-01T08:00:00',
            orderDetailResponse: [
              {
                id: 11,
                productId: 22,
                skuId: 33,
                productName: 'OZERO Thermal Glove',
                skuName: 'Black / M',
                productImage: '/glove.jpg',
                quantity: 2,
                discountPrice: 64.25,
                actualTotalPrice: 128.5,
              },
            ],
          },
        ],
        pageCount: '3',
        totalCount: '25',
      },
    })).toEqual({
      orders: [
        {
          id: '77',
          orderNumber: 'OE26070101',
          status: 'Payment Received',
          statusCode: 1,
          createdAt: '2026-07-01T08:00:00',
          totalQuantity: 2,
          total: 128.5,
          currency: 'USD',
          currencySign: '$',
          items: [
            {
              id: '11',
              productId: '22',
              skuId: '33',
              title: 'OZERO Thermal Glove',
              variant: 'Black / M',
              image: '/glove.jpg',
              quantity: 2,
              price: 64.25,
              lineTotal: 128.5,
              currency: 'USD',
            },
          ],
        },
      ],
      pageCount: 3,
      totalCount: 25,
    })
  })

  it('returns safe defaults when the list payload is missing', () => {
    expect(mapOrderList(undefined)).toEqual({
      orders: [],
      pageCount: 0,
      totalCount: 0,
    })
  })
})
