import { describe, expect, it } from 'vitest'
import { handleAccountMockRequest } from '../../../server/utils/account-mock'

describe('account mock API contracts', () => {
  it('logs in the seeded account and returns a token-bearing auth envelope', () => {
    const result = handleAccountMockRequest({
      method: 'POST',
      path: '/account/login',
      body: {
        Account: 'shopper@example.com',
        PassWord: 'password-1',
      },
    })

    expect(result.statusCode).toBe(200)
    expect(result.body).toMatchObject({
      token: 'mock-account-token',
      data: {
        id: 1001,
        email: 'shopper@example.com',
      },
    })
  })

  it('rejects unknown login credentials with the backend-style message field', () => {
    const result = handleAccountMockRequest({
      method: 'POST',
      path: '/account/login',
      body: {
        Account: 'missing@example.com',
        PassWord: 'wrong-password',
      },
    })

    expect(result.statusCode).toBe(401)
    expect(result.body).toEqual({ message: 'Invalid account or password.' })
  })

  it('returns member profile, addresses, home data, and saved items', () => {
    expect(handleAccountMockRequest({
      method: 'GET',
      path: '/Member/GetMyInformation',
    }).body).toMatchObject({
      data: {
        email: 'shopper@example.com',
        userName: 'Mock Shopper',
      },
    })

    expect(handleAccountMockRequest({
      method: 'GET',
      path: '/Member/GetAddresses',
    }).body).toMatchObject({
      data: expect.arrayContaining([
        expect.objectContaining({
          firstName: 'Mock',
          isDefault: true,
        }),
      ]),
    })

    expect(handleAccountMockRequest({
      method: 'DELETE',
      path: '/Member/DeleteAddress',
      query: { id: 1 },
    }).body).toEqual({ msg: 'Address deleted.' })

    expect(handleAccountMockRequest({
      method: 'GET',
      path: '/member/GetMemberHomeData',
    }).body).toMatchObject({
      data: {
        days: 128,
        recentOrders: expect.any(Array),
        products: expect.any(Array),
      },
    })

    expect(handleAccountMockRequest({
      method: 'POST',
      path: '/member/getCollect',
      body: { pageIndex: 1, pageSize: 12 },
    }).body).toMatchObject({
      data: {
        collectVMs: expect.any(Array),
        totalCount: 2,
      },
    })
  })

  it('returns order list and order detail mock envelopes', () => {
    expect(handleAccountMockRequest({
      method: 'POST',
      path: '/order/GetOrderDataSource',
      body: { pageIndex: 1, pageSize: 10 },
    }).body).toMatchObject({
      data: {
        orderViewResponses: expect.arrayContaining([
          expect.objectContaining({
            orderNum: 'MOCK-PENDING',
          }),
        ]),
      },
    })

    expect(handleAccountMockRequest({
      method: 'GET',
      path: '/order/GetOrderDetailDataSource',
      query: { orderNum: 'MOCK-26070101' },
    }).body).toMatchObject({
      data: {
        orderNum: 'MOCK-26070101',
        email: 'shopper@example.com',
        orderDetailResponses: expect.any(Array),
      },
    })
  })

  it('returns 404 for unsupported mock paths', () => {
    const result = handleAccountMockRequest({
      method: 'GET',
      path: '/unsupported',
    })

    expect(result.statusCode).toBe(404)
    expect(result.body).toEqual({
      message: 'No local mock is configured for GET /unsupported.',
    })
  })
})
