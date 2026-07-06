import { describe, expect, it } from 'vitest'
import {
  mapAccountAddresses,
  mapAccountProfile,
  mapMemberHome,
  mapSavedItems,
} from '../../../services/adapters/member.adapter'

describe('mapAccountProfile', () => {
  it('maps profile fields without exposing the backend password field', () => {
    const profile = mapAccountProfile({
      data: {
        id: 1150,
        photo: '/avatar.jpg',
        firstName: 'Ada',
        lastName: 'Lovelace',
        userName: 'Ada L.',
        email: 'shopper@example.com',
        company: 'Analytical Engines',
        gender: 2,
        birthday: '1815-12-10T00:00:00',
        tel: '5551234567',
        countryRegion: 'United States',
        countryRegionCode: 'US',
        province: 'Colorado',
        provinceCode: 'CO',
        city: 'Denver',
        address1: '1 Main Street',
        address2: 'Apt 4',
        zip: '80202',
        password: 'secret',
        acceptsMarketing: true,
        totalSpent: '128.5',
        totalOrders: '3',
      },
    })

    expect(profile).toEqual({
      id: '1150',
      email: 'shopper@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
      userName: 'Ada L.',
      displayName: 'Ada L.',
      photo: '/avatar.jpg',
      company: 'Analytical Engines',
      tel: '5551234567',
      countryRegion: 'United States',
      countryRegionCode: 'US',
      province: 'Colorado',
      provinceCode: 'CO',
      city: 'Denver',
      address1: '1 Main Street',
      address2: 'Apt 4',
      zip: '80202',
      birthday: '1815-12-10T00:00:00',
      gender: 2,
      acceptsMarketing: true,
      totalSpent: 128.5,
      totalOrders: 3,
    })
    expect(profile).not.toHaveProperty('password')
  })
})

describe('mapAccountAddresses', () => {
  it('maps address location into the stable address2 field', () => {
    expect(mapAccountAddresses({
      data: [
        {
          id: 10,
          customerId: 1150,
          countryRegion: 'United States',
          firstName: 'Ada',
          lastName: 'Lovelace',
          address: '1 Main Street',
          location: 'Apt 4',
          city: 'Denver',
          state: 'CO',
          zipCode: '80202',
          phone: '5551234567',
          isDefault: true,
          type: 0,
          createDate: '2026-07-01T08:00:00',
        },
      ],
    })).toEqual([
      {
        id: '10',
        customerId: '1150',
        countryRegion: 'United States',
        firstName: 'Ada',
        lastName: 'Lovelace',
        address: '1 Main Street',
        address2: 'Apt 4',
        city: 'Denver',
        state: 'CO',
        zipCode: '80202',
        phone: '5551234567',
        isDefault: true,
        type: 0,
        createdAt: '2026-07-01T08:00:00',
      },
    ])
  })
})

describe('mapMemberHome', () => {
  it('maps recent order groups and saved product cards', () => {
    const home = mapMemberHome({
      data: {
        days: '42',
        recentOrders: [
          {
            orderState: 1,
            orderCount: '2',
            orders: [
              {
                id: 77,
                orderNum: 'OE26070101',
                orderState: 1,
                orderStateText: 'Payment Received',
                createDate: '2026-07-01T08:00:00',
                totalQuantity: 2,
                realTotalPrice: 128.5,
                totalPrice: 140,
                currency: 'usd',
                currencySign: '$',
                orderDetails: [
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
          },
        ],
        products: [
          {
            id: 22,
            productName: 'OZERO Thermal Glove',
            keyName: 'thermal-glove',
            coverImage: '/glove.jpg',
            defaultSKU: {
              sellingPrice: 64.25,
              originalPrice: 80,
              currencyName: 'USD',
            },
          },
        ],
      },
    })

    expect(home).toEqual({
      days: 42,
      orderGroups: [
        {
          state: 1,
          count: 2,
          orders: [
            {
              id: '77',
              orderNumber: 'OE26070101',
              status: 'Payment Received',
              statusCode: 1,
              statusKind: 'processing',
              actions: {
                canContinuePayment: false,
                canConfirmReceipt: false,
                canRequestAfterSales: false,
              },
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
        },
      ],
      savedProducts: [
        {
          id: '22',
          slug: 'thermal-glove',
          title: 'OZERO Thermal Glove',
          image: '/glove.jpg',
          hoverImage: undefined,
          price: 64.25,
          originalPrice: 80,
          currency: 'USD',
          available: true,
        },
      ],
    })
  })
})

describe('mapSavedItems', () => {
  it('maps collectVMs products through the product card adapter', () => {
    const result = mapSavedItems({
      data: {
        collectVMs: [
          {
            id: 5,
            targetId: 22,
            type: 0,
            createDate: '2026-07-01T08:00:00',
            product: {
              id: 22,
              productName: 'OZERO Thermal Glove',
              keyName: 'thermal-glove',
              coverImage: '/glove.jpg',
              defaultSKU: {
                sellingPrice: 64.25,
                originalPrice: 80,
                currencyName: 'USD',
              },
            },
          },
        ],
        pageCount: '4',
        totalCount: '31',
      },
    })

    expect(result).toEqual({
      items: [
        {
          id: '5',
          targetId: '22',
          type: 0,
          createdAt: '2026-07-01T08:00:00',
          product: {
            id: '22',
            slug: 'thermal-glove',
            title: 'OZERO Thermal Glove',
            image: '/glove.jpg',
            hoverImage: undefined,
            price: 64.25,
            originalPrice: 80,
            currency: 'USD',
            available: true,
          },
        },
      ],
      pageCount: 4,
      totalCount: 31,
    })
  })
})
