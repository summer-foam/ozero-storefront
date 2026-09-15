import { describe, expect, it } from 'vitest'
import { readShopifyResponse } from '../../../../services/shopify/shipping-transport'

const multipart = (parts: unknown[], close = true) => new Response(parts.map(part => `--graphql\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(part)}\r\n`).join('') + (close ? '--graphql--\r\n' : ''), { headers: { 'content-type': 'multipart/mixed; boundary="graphql"' } })
describe('Shopify deferred transport', () => {
  it('combines deferred data only after complete response', async () => {
    const response = multipart([{ data: { cart: { id: 'cart' } }, hasNext: true }, { path: ['cart'], data: { deliveryGroups: { nodes: [] } }, hasNext: false }])
    expect(await readShopifyResponse(response)).toEqual({ data: { cart: { id: 'cart', deliveryGroups: { nodes: [] } } }, hasNext: false })
  })
  it('supports incremental patches', async () => {
    expect(await readShopifyResponse(multipart([{ data: { cart: {} }, hasNext: true }, { incremental: [{ path: ['cart'], data: { value: 1 } }], hasNext: false }]))).toMatchObject({ data: { cart: { value: 1 } } })
  })
  it('rejects truncated, errored and unsafe patches', async () => {
    for (const response of [multipart([{ data: {}, hasNext: true }]), multipart([{ data: {}, hasNext: false }], false), multipart([{ data: {}, hasNext: true }, { errors: [{ message: 'private' }], hasNext: false }]), multipart([{ data: {}, hasNext: true }, { path: ['__proto__'], data: {}, hasNext: false }])]) {
      await expect(readShopifyResponse(response)).rejects.toThrow()
    }
  })
  it('rejects responses exceeding bounds and stalled streams', async () => {
    await expect(readShopifyResponse(new Response('12345'), { maxBytes: 4 })).rejects.toThrow()
    const stalled = new Response(new ReadableStream({ start() {} }))
    await expect(readShopifyResponse(stalled, { timeoutMs: 5 })).rejects.toThrow()
  })
})
