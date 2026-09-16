import { Readable } from 'node:stream'
import { createEvent, type H3Event } from 'h3'
import { describe, expect, it } from 'vitest'
import { readBoundedJson } from '../../../server/utils/security/json-mutation'

function requestEvent(body: string | Buffer, headers: Record<string, string> = {}): H3Event {
  const request = Readable.from([body]) as Readable & {
    headers: Record<string, string>
    socket: { remoteAddress: string }
  }
  request.headers = {
    'content-type': 'application/json',
    origin: 'https://shop.test',
    'sec-fetch-site': 'same-origin',
    ...headers,
  }
  request.socket = { remoteAddress: '203.0.113.7' }
  return createEvent(request as never, { setHeader() {}, getHeader() {} } as never)
}

const policy = { allowedOrigin: 'https://shop.test', maxBytes: 64 }

describe('bounded JSON mutation reader', () => {
  it('requires an exact Origin header', async () => {
    await expect(readBoundedJson(requestEvent('{}'), policy)).resolves.toEqual({})
    await expect(readBoundedJson(requestEvent('{}', { origin: 'https://evil.test' }), policy)).rejects.toMatchObject({ statusCode: 403 })
    await expect(readBoundedJson(requestEvent('{}', { origin: '' }), policy)).rejects.toMatchObject({ statusCode: 403 })
  })

  it('fails closed when the allowed origin is missing or is not an exact origin', async () => {
    await expect(readBoundedJson(requestEvent('{}'), { ...policy, allowedOrigin: '' })).rejects.toMatchObject({ statusCode: 503 })
    await expect(readBoundedJson(requestEvent('{}'), { ...policy, allowedOrigin: 'https://shop.test/path' })).rejects.toMatchObject({ statusCode: 503 })
  })

  it('rejects cross-site fetch metadata', async () => {
    await expect(readBoundedJson(requestEvent('{}', { 'sec-fetch-site': 'cross-site' }), policy)).rejects.toMatchObject({ statusCode: 403 })
    await expect(readBoundedJson(requestEvent('{}', { 'sec-fetch-site': '' }), policy)).resolves.toEqual({})
  })

  it('requires application/json while accepting parameters and casing', async () => {
    await expect(readBoundedJson(requestEvent('{}', { 'content-type': 'text/plain' }), policy)).rejects.toMatchObject({ statusCode: 415 })
    await expect(readBoundedJson(requestEvent('{}', { 'content-type': 'Application/JSON; charset=utf-8' }), policy)).resolves.toEqual({})
  })

  it('rejects an oversized declared Content-Length before consuming the body', async () => {
    let consumed = false
    const body = Readable.from((async function* () { consumed = true; yield '{}' })()) as Readable & {
      headers: Record<string, string>
      socket: { remoteAddress: string }
    }
    body.headers = { 'content-type': 'application/json', origin: 'https://shop.test', 'content-length': '65' }
    body.socket = { remoteAddress: '203.0.113.7' }
    const event = createEvent(body as never, { setHeader() {}, getHeader() {} } as never)

    await expect(readBoundedJson(event, policy)).rejects.toMatchObject({ statusCode: 413 })
    expect(consumed).toBe(false)
  })

  it('rejects actual streamed bytes beyond the limit', async () => {
    await expect(readBoundedJson(requestEvent('123456'), { ...policy, maxBytes: 5 })).rejects.toMatchObject({ statusCode: 413 })
  })

  it('measures UTF-8 bytes rather than JavaScript characters', async () => {
    const body = '{"value":"雪"}'
    const bytes = Buffer.byteLength(body, 'utf8')
    await expect(readBoundedJson(requestEvent(body), { ...policy, maxBytes: bytes })).resolves.toEqual({ value: '雪' })
    await expect(readBoundedJson(requestEvent(body), { ...policy, maxBytes: bytes - 1 })).rejects.toMatchObject({ statusCode: 413 })
  })

  it('returns a sanitized bad-request error for invalid JSON', async () => {
    const result = readBoundedJson(requestEvent('{"email":"private@example.com"'), policy)
    await expect(result).rejects.toMatchObject({ statusCode: 400 })
    await expect(result).rejects.not.toThrow(/private@example\.com/)
  })
})
