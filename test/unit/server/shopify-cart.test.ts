import { Readable } from 'node:stream'
import { createError, createEvent, defineEventHandler, readBody, setResponseHeader } from 'h3'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildShopifyCartMutation,
  parseShopifyCartRequest,
} from '../../../server/utils/shopify/cart'

const { runCart, storefrontClient, runtime } = vi.hoisted(() => ({
  runCart: vi.fn(),
  storefrontClient: { query: vi.fn() },
  runtime: {
    public: { siteUrl: 'https://shop.test' },
    security: { rateLimitKey: 'test-only-private-hmac-key', trustedClientIpHeader: '' },
    shopify: { storeDomain: 'store.myshopify.com', storefrontPrivateToken: 'private', storefrontApiVersion: '2026-07' },
  },
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => runtime }))
vi.mock('~~/server/utils/shopify/cart-context', async original => ({
  ...await original<typeof import('~~/server/utils/shopify/cart-context')>(),
  runShopifyCartRequest: runCart,
}))
vi.mock('~~/services/shopify/storefront.client', async original => ({
  ...await original<typeof import('~~/services/shopify/storefront.client')>(),
  createConfiguredStorefrontGraphqlClient: () => storefrontClient,
}))

type CartRoute = (event: ReturnType<typeof routeEvent>['event']) => Promise<unknown>
let cartRoute: CartRoute

function routeEvent(body: string, headers: Record<string, string> = {}, remoteAddress = '203.0.113.8', onRead?: () => void) {
  const responseHeaders = new Map<string, string>()
  const request = (onRead
    ? new Readable({
        read() {
          onRead()
          this.push(body)
          this.push(null)
        },
      })
    : Readable.from([body])) as Readable & { headers: Record<string, string>, socket: { remoteAddress: string } }
  request.headers = {
    'content-type': 'application/json',
    origin: 'https://shop.test',
    'sec-fetch-site': 'same-origin',
    ...headers,
  }
  request.socket = { remoteAddress }
  const event = createEvent(request as never, {
    setHeader(name: string, value: string | number) { responseHeaders.set(name.toLowerCase(), String(value)) },
    getHeader(name: string) { return responseHeaders.get(name.toLowerCase()) },
  } as never)
  return { event, responseHeaders }
}

const cartId = (value: string | number) => `gid://shopify/Cart/${value}?key=secret`
const variantId = 'gid://shopify/ProductVariant/1'
const json = (value: unknown) => JSON.stringify(value)

beforeAll(async () => {
  vi.stubGlobal('defineEventHandler', defineEventHandler)
  vi.stubGlobal('setResponseHeader', setResponseHeader)
  vi.stubGlobal('createError', createError)
  vi.stubGlobal('readBody', readBody)
  vi.stubGlobal('useRuntimeConfig', () => runtime)
  cartRoute = (await import('../../../server/api/shopify/cart.post')).default as CartRoute
})
afterAll(() => vi.unstubAllGlobals())
beforeEach(() => {
  vi.clearAllMocks()
  runtime.public.siteUrl = 'https://shop.test'
  runtime.security.rateLimitKey = 'test-only-private-hmac-key'
  runtime.security.trustedClientIpHeader = ''
  runCart.mockResolvedValue({ cart: null })
})

describe('Shopify cart request contract', () => {
  it('replaces merchandise on the existing cart line while retaining quantity', () => {
    const built = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'update', cartId: 'gid://shopify/Cart/1',
      lineId: 'gid://shopify/CartLine/1', variantId: 'gid://shopify/ProductVariant/2', quantity: 3,
    }))
    expect(built.variables.lines).toEqual([{ id: 'gid://shopify/CartLine/1', merchandiseId: 'gid://shopify/ProductVariant/2', quantity: 3 }])
  })
  it('preserves every discount code instead of silently truncating the replacement list', () => {
    const discountCodes = Array.from({ length: 250 }, (_, index) => `CODE${index}`)
    const request = parseShopifyCartRequest({ operation: 'discount', cartId: 'gid://shopify/Cart/1', discountCodes })
    expect(buildShopifyCartMutation(request).variables.discountCodes).toEqual(discountCodes)
  })

  it('rejects an oversized discount list without silently deleting existing codes', () => {
    expect(() => parseShopifyCartRequest({
      operation: 'discount', cartId: 'gid://shopify/Cart/1',
      discountCodes: Array.from({ length: 251 }, (_, index) => `CODE${index}`),
    })).toThrow(/250/)
  })

  it.each(['get', 'add', 'update', 'remove', 'discount', 'buyerIdentity', 'deliveryAddress'])('preserves the full cart ID for %s', (operation) => {
    const cartId = 'gid://shopify/Cart/test-token?key=test-secret'
    const request = parseShopifyCartRequest({
      operation, cartId, variantId: 'gid://shopify/ProductVariant/1',
      lineId: 'gid://shopify/CartLine/1', quantity: 1, discountCodes: [],
      buyerIdentity: { countryCode: 'US' },
      address: { address1: '1 Test St', city: 'Boston', zip: '02108', countryCode: 'US' },
    })
    expect(request.cartId).toBe(cartId)
    expect(buildShopifyCartMutation(request).variables.cartId).toBe(cartId)
  })

  it('does not assume a fixed cart token format or a 500-character ID limit', () => {
    const cartId = `gid://shopify/Cart/${'opaque:token='.repeat(50)}?key=secret%2Bvalue`
    expect(parseShopifyCartRequest({ operation: 'get', cartId }).cartId).toBe(cartId)
  })

  it.each([
    'https://shopify/Cart/1?key=secret', 'gid://shopify/ProductVariant/1?key=secret',
    'gid://shopify/Cart/?key=secret', 'gid://shopify/Cart/token?key=',
    'gid://shopify/Cart/token?key=secret#fragment', 'gid://shopify/Cart/to\nken?key=secret',
    123, {},
  ])('rejects malformed cart ID %#', (cartId) => {
    expect(() => parseShopifyCartRequest({ operation: 'get', cartId })).toThrow('cartId is invalid.')
  })

  it('does not accept a cart secret on a variant ID', () => {
    expect(() => parseShopifyCartRequest({ operation: 'create', variantId: 'gid://shopify/ProductVariant/1?key=secret', quantity: 1 })).toThrow('variantId is invalid.')
  })

  it.each(['update', 'remove'])('preserves Shopify CartLine cart parameters for %s', (operation) => {
    const lineId = 'gid://shopify/CartLine/test-line?cart=opaque-cart-token'
    const request = parseShopifyCartRequest({ operation, cartId: 'gid://shopify/Cart/token?key=secret', lineId, quantity: 1 })
    const variables = buildShopifyCartMutation(request).variables
    expect(request.lineId).toBe(lineId)
    if (operation === 'update') expect(variables.lines).toEqual([{ id: lineId, quantity: 1 }])
    else expect(variables.lineIds).toEqual([lineId])
  })

  it.each(['gid://shopify/Cart/token?cart=token', 'gid://shopify/CartLine/line?cart=', 'gid://shopify/CartLine/line?key=secret'])('rejects malformed line IDs %#', (lineId) => {
    expect(() => parseShopifyCartRequest({ operation: 'remove', cartId: 'gid://shopify/Cart/token?key=secret', lineId })).toThrow('lineId is invalid.')
  })

  it('requires a variant id and positive quantity for create/add', () => {
    expect(() => parseShopifyCartRequest({ operation: 'add' })).toThrow(/variant/i)
    expect(() => parseShopifyCartRequest({
      operation: 'add',
      cartId: 'gid://shopify/Cart/1',
      variantId: 'gid://shopify/ProductVariant/1',
      quantity: 0,
    })).toThrow(/quantity/i)
  })

  it('builds cartCreate with buyer country context and line input', () => {
    const request = parseShopifyCartRequest({
      operation: 'create',
      variantId: 'gid://shopify/ProductVariant/1',
      quantity: 2,
      country: 'US',
    })
    const built = buildShopifyCartMutation(request)

    expect(built.query).toContain('cartCreate(input: $input)')
    expect(built.query).toContain('checkoutUrl')
    expect(built.variables).toMatchObject({
      input: {
        lines: [{ merchandiseId: 'gid://shopify/ProductVariant/1', quantity: 2 }],
        buyerIdentity: { countryCode: 'US' },
      },
    })
  })

  it('builds update and remove mutations with Shopify line ids', () => {
    const update = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'update',
      cartId: 'gid://shopify/Cart/1',
      lineId: 'gid://shopify/CartLine/1',
      quantity: 3,
    }))
    const remove = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'remove',
      cartId: 'gid://shopify/Cart/1',
      lineId: 'gid://shopify/CartLine/1',
    }))

    expect(update.query).toContain('cartLinesUpdate(cartId: $cartId, lines: $lines)')
    expect(update.variables.lines).toEqual([{ id: 'gid://shopify/CartLine/1', quantity: 3 }])
    expect(remove.query).toContain('cartLinesRemove(cartId: $cartId, lineIds: $lineIds)')
    expect(remove.variables.lineIds).toEqual(['gid://shopify/CartLine/1'])
  })

  it('builds buyer identity and delivery address mutations for checkout bridge', () => {
    const buyer = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'buyerIdentity',
      cartId: 'gid://shopify/Cart/1',
      buyerIdentity: {
        email: 'shopper@example.com',
        countryCode: 'US',
        phone: '+14155550100',
      },
    }))
    const delivery = buildShopifyCartMutation(parseShopifyCartRequest({
      operation: 'deliveryAddress',
      cartId: 'gid://shopify/Cart/1',
      address: {
        firstName: 'Alex',
        lastName: 'Taylor',
        address1: '120 Main St',
        address2: 'Apt 4',
        city: 'Denver',
        provinceCode: 'CO',
        zip: '80202',
        countryCode: 'US',
        phone: '+14155550100',
      },
    }))

    expect(buyer.query).toContain('cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity)')
    expect(buyer.variables).toMatchObject({
      cartId: 'gid://shopify/Cart/1',
      buyerIdentity: { email: 'shopper@example.com', countryCode: 'US' },
    })
    expect(delivery.query).toContain('cartDeliveryAddressesAdd(cartId: $cartId, addresses: $addresses)')
    expect(delivery.variables).toMatchObject({
      cartId: 'gid://shopify/Cart/1',
      addresses: [{ selected: true, oneTimeUse: true }],
    })
  })
})

describe('Shopify cart route mutation guard', () => {
  const validRead = (id = cartId('read')) => json({ operation: 'get', cartId: id })

  it.each([undefined, 'https://evil.test'])('rejects %s Origin before cart coordination', async (origin) => {
    const headers = origin === undefined ? { origin: undefined as unknown as string } : { origin }
    const { event } = routeEvent(validRead(), headers)
    if (origin === undefined) delete event.node.req.headers.origin
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode: 403 })
    expect(runCart).not.toHaveBeenCalled()
  })

  it.each([
    ['cross-site fetch metadata', { 'sec-fetch-site': 'cross-site' }, validRead(), 403],
    ['a non-JSON media type', { 'content-type': 'text/plain' }, validRead(), 415],
    ['an oversized declared body', { 'content-length': '262145' }, validRead(), 413],
  ])('rejects %s before cart coordination', async (_name, headers, body, statusCode) => {
    const { event } = routeEvent(body as string, headers as Record<string, string>)
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode })
    expect(runCart).not.toHaveBeenCalled()
  })

  it('rejects an oversized streamed body before cart coordination', async () => {
    const { event } = routeEvent(`{"padding":"${'x'.repeat(262_145)}"}`)
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode: 413 })
    expect(runCart).not.toHaveBeenCalled()
  })

  it('rejects malformed JSON before cart coordination', async () => {
    const { event } = routeEvent('{')
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode: 400 })
    expect(runCart).not.toHaveBeenCalled()
  })

  it('fails closed before cart coordination when rate-limit security is unconfigured', async () => {
    runtime.security.rateLimitKey = ''
    const { event } = routeEvent(validRead())
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode: 503 })
    expect(runCart).not.toHaveBeenCalled()
  })

  it('rejects an invalid envelope before reporting missing rate-limit security', async () => {
    runtime.security.rateLimitKey = ''
    const { event, responseHeaders } = routeEvent(validRead(), { 'content-type': 'text/plain' })
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode: 415 })
    expect(responseHeaders.get('cache-control')).toBe('no-store')
    expect(runCart).not.toHaveBeenCalled()
  })

  it('fails closed on an unsupported trusted client IP header', async () => {
    runtime.security.trustedClientIpHeader = 'x-forwarded-for'
    const { event } = routeEvent(validRead(), { 'x-forwarded-for': '192.0.2.1' })
    await expect(cartRoute(event)).rejects.toMatchObject({ statusCode: 503 })
    expect(runCart).not.toHaveBeenCalled()
  })

  it('limits cart creation to 20 requests per IP per 15 minutes', async () => {
    const body = json({ operation: 'create', variantId, quantity: 1 })
    for (let count = 0; count < 20; count += 1) await cartRoute(routeEvent(body, {}, '203.0.113.20').event)
    runCart.mockClear()
    const denied = routeEvent(body, {}, '203.0.113.20')
    await expect(cartRoute(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(runCart).not.toHaveBeenCalled()
  })

  it('limits cart reads to 120 requests per IP per minute', async () => {
    for (let count = 0; count < 120; count += 1) await cartRoute(routeEvent(validRead(cartId(`read-ip-${count}`)), {}, '203.0.113.21').event)
    runCart.mockClear()
    const denied = routeEvent(validRead(cartId('read-ip-denied')), {}, '203.0.113.21')
    await expect(cartRoute(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('60')
    expect(runCart).not.toHaveBeenCalled()
  })

  it('rejects an exhausted path-wide IP before consuming the next request body', async () => {
    const remoteAddress = '203.0.113.120'
    for (let count = 0; count < 120; count += 1) {
      await cartRoute(routeEvent(validRead(cartId(`coarse-${count}`)), {}, remoteAddress).event)
    }

    const onRead = vi.fn()
    const denied = routeEvent(validRead(cartId('coarse-denied')), {}, remoteAddress, onRead)
    await expect(cartRoute(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('60')
    expect(onRead).not.toHaveBeenCalled()
    expect(runCart).toHaveBeenCalledTimes(120)
  })

  it('limits cart reads to 240 requests per cart per 15 minutes', async () => {
    const body = validRead(cartId('read-cart'))
    for (let count = 0; count < 240; count += 1) {
      await cartRoute(routeEvent(body, {}, `198.51.${Math.floor(count / 250)}.${(count % 250) + 1}`).event)
    }
    runCart.mockClear()
    const denied = routeEvent(body, {}, '198.51.1.241')
    await expect(cartRoute(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(runCart).not.toHaveBeenCalled()
  })

  it('limits cart writes to 60 requests per IP per minute', async () => {
    for (let count = 0; count < 60; count += 1) {
      const body = json({ operation: 'add', cartId: cartId(`write-ip-${count}`), variantId, quantity: 1 })
      await cartRoute(routeEvent(body, {}, '203.0.113.22').event)
    }
    runCart.mockClear()
    const denied = routeEvent(json({ operation: 'add', cartId: cartId('write-ip-denied'), variantId, quantity: 1 }), {}, '203.0.113.22')
    await expect(cartRoute(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('60')
    expect(runCart).not.toHaveBeenCalled()
  })

  it('limits cart writes to 60 requests per cart per 15 minutes', async () => {
    const body = json({ operation: 'add', cartId: cartId('write-cart'), variantId, quantity: 1 })
    for (let count = 0; count < 60; count += 1) await cartRoute(routeEvent(body, {}, `192.0.2.${count + 1}`).event)
    runCart.mockClear()
    const denied = routeEvent(body, {}, '192.0.2.100')
    await expect(cartRoute(denied.event)).rejects.toMatchObject({ statusCode: 429 })
    expect(denied.responseHeaders.get('retry-after')).toBe('900')
    expect(runCart).not.toHaveBeenCalled()
  })
})
