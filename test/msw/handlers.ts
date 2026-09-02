import { http, HttpResponse, type HttpHandler } from 'msw'
import { TARBO_API_BASE } from './constants'

function badRequest(message: string) {
  return HttpResponse.json({ message }, { status: 400 })
}

export const handlers: HttpHandler[] = [
  http.post(`${TARBO_API_BASE}/account/login`, async ({ request }) => {
    if (request.headers.get('accept') !== 'application/json') {
      return badRequest('Accept header must be application/json.')
    }
    if (!request.headers.get('content-type')?.includes('application/json')) {
      return badRequest('Content-Type header must be application/json.')
    }

    const body = await request.json() as Record<string, unknown>
    if (body.Account !== 'shopper@example.com' || body.PassWord !== 'password-1') {
      return badRequest('Invalid login payload.')
    }

    return HttpResponse.json({
      id: '1150',
      email: 'shopper@example.com',
      contact: 'Shopper',
      tel: '15555550123',
      company: null,
      country: 'US',
      token: 'tarbo-session-token',
    })
  }),
  http.get(`${TARBO_API_BASE}/Account/VerifyToken`, ({ request }) => {
    const url = new URL(request.url)
    if (request.headers.get('accept') !== 'application/json') {
      return badRequest('Accept header must be application/json.')
    }
    if (request.headers.get('authorization') !== 'Bearer cookie-token') {
      return badRequest('Authorization header is invalid.')
    }
    if (url.searchParams.get('token') !== 'request-token') {
      return badRequest('Token query is invalid.')
    }

    return HttpResponse.json({
      msg: 'Success',
      data: {
        id: '1150',
        email: 'shopper@example.com',
        contact: 'Shopper',
        tel: '15555550123',
        company: null,
        country: 'US',
        token: null,
      },
    })
  }),
  http.post(`${TARBO_API_BASE}/Home/Subscribe`, async ({ request }) => {
    const url = new URL(request.url)
    if (request.headers.get('accept') !== 'application/json') {
      return badRequest('Accept header must be application/json.')
    }
    if (url.searchParams.get('email') !== 'shopper@example.com') {
      return badRequest('Email query is invalid.')
    }
    if (await request.text()) {
      return badRequest('Newsletter request body must be empty.')
    }

    return HttpResponse.json({ msg: 'Subscribed.' })
  }),
  http.post(`${TARBO_API_BASE}/Review/GetProductReview`, async ({ request }) => {
    if (request.headers.get('accept') !== 'application/json') {
      return badRequest('Accept header must be application/json.')
    }
    if (!request.headers.get('content-type')?.includes('application/json')) {
      return badRequest('Content-Type header must be application/json.')
    }

    const body = await request.json() as Record<string, unknown>
    const page = body.page as Record<string, unknown> | undefined
    if (body.productId !== 101 || page?.pageIndex !== 0 || page.pageSize !== 2) {
      return badRequest('Review payload is invalid.')
    }

    return HttpResponse.json({
      avgRatings: '5.0',
      avgStarsNum: 5,
      fiveStars: 100,
      fiveStarsNum: 1,
      fourStars: 0,
      fourStarsNum: 0,
      threeStars: 0,
      threeStarsNum: 0,
      twoStars: 0,
      twoStarsNum: 0,
      oneStars: 0,
      oneStarsNum: 0,
      reviewCount: 1,
      reviewAnnexes: [],
      reviewResponses: [
        {
          id: 9001,
          productId: 101,
          productKey: 'winter-glove',
          title: 'Production-shaped review',
          details: 'Warm, comfortable, and true to size.',
          contactName: 'Shopper',
          country: 'US',
          isBuy: true,
          status: 1,
          ratings: 5,
          praise: 2,
          fileUrl: null,
          fileUrls: [],
          createDate: '2026-06-15T10:00:00Z',
          rowNumber: 1,
        },
      ],
      pageCount: 1,
      totalCount: 1,
    })
  }),
  http.get(`${TARBO_API_BASE}/product/GetProductDetailDataSource`, ({ request }) => {
    const url = new URL(request.url)
    if (url.searchParams.get('keyName') !== 'winter-glove') {
      return badRequest('Product keyName is invalid.')
    }

    return HttpResponse.json({
      id: 101,
      keyName: 'winter-glove',
      productName: 'Winter Glove',
      subtitle: 'Production PDP',
      productSKUInfos: [],
      productSKUSpecValues: [],
      productSKUSpecs: [],
      videoModels: [],
      videoVMs: [],
    })
  }),
  http.post(`${TARBO_API_BASE}/product/GetProductVideo`, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>
    if (body.productId !== 101 || body.pageIndex !== 1 || body.pageSize !== 6) {
      return badRequest('Video payload is invalid.')
    }

    return HttpResponse.json({
      videoVMs: [{ id: 7001, productId: 101, url: 'https://cdn.example.com/glove.mp4' }],
      pageCount: 1,
      totalCount: 1,
    })
  }),
]
