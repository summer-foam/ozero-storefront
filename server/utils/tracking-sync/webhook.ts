import { createHash, timingSafeEqual } from 'node:crypto'
import { createError, defineEventHandler, getHeader, setResponseHeader, type H3Event } from 'h3'
import { parseTrackingSignal } from '~~/services/adapters/seventeen-track-sync.adapter'
import { shopifyFulfillmentSignal } from '~~/services/adapters/shopify-tracking-sync.adapter'
import { verifyOrderWebhook } from '../account-orders/webhook'
import type { TrackingSignal } from './contracts'

interface WebhookRuntime {
  enabled: boolean; apiKey: string; shopDomain: string; shopSecret: string
  enqueueFulfillment(id: string): Promise<void>
  enqueueSignal(signal: TrackingSignal): Promise<void>
}
const failure = (statusCode: number) => createError({ statusCode, statusMessage: 'Tracking notification could not be accepted.' })
async function rawBody(event: H3Event): Promise<Buffer> {
  const max = 2_000_000, length = getHeader(event, 'content-length')
  if (length && (!/^\d+$/.test(length) || Number(length) > max)) throw failure(413)
  const chunks: Buffer[] = []
  let size = 0
  // Enforce the limit while reading, including chunked bodies without Content-Length.
  return new Promise((resolve, reject) => {
    const req = event.node.req
    const timeout = setTimeout(() => { cleanup(); req.resume(); reject(failure(408)) }, 10_000)
    function cleanup() { clearTimeout(timeout); req.off('data', data); req.off('end', end); req.off('error', error); req.off('aborted', aborted) }
    function data(chunk: Buffer | string) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk); size += bytes.length
      if (size > max) { cleanup(); req.resume(); reject(failure(413)); return }
      chunks.push(bytes)
    }
    function end() { cleanup(); if (size) resolve(Buffer.concat(chunks)); else reject(failure(400)) }
    function error() { cleanup(); reject(failure(400)) }
    function aborted() { error() }
    req.on('data', data); req.once('end', end); req.once('error', error); req.once('aborted', aborted)
  })
}
export function createTrackingWebhookHandlers(runtime: () => WebhookRuntime) {
  function handler(kind: 'tracking' | 'shopify') {
    return defineEventHandler(async event => {
      setResponseHeader(event, 'Cache-Control', 'no-store')
      let stage: 'configuration' | 'validation' | 'enqueue' = 'configuration'
      try {
        const config = runtime()
        if (!config.enabled) throw failure(503)
        stage = 'validation'
        if (event.method !== 'POST') throw failure(405)
        const raw = await rawBody(event)
        if (kind === 'tracking') {
          const signature = getHeader(event, 'sign') || ''
          if (!config.apiKey || !/^[a-fA-F0-9]{64}$/.test(signature)) throw failure(401)
          const expected = createHash('sha256').update(raw).update('/').update(config.apiKey).digest()
          if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) throw failure(401)
          const signal = parseTrackingSignal(JSON.parse(raw.toString('utf8')))
          stage = 'enqueue'; await config.enqueueSignal(signal)
        } else {
          try { verifyOrderWebhook(raw, getHeader(event, 'x-shopify-hmac-sha256'), config.shopSecret) } catch { throw failure(401) }
          if (getHeader(event, 'x-shopify-shop-domain') !== config.shopDomain) throw failure(401)
          if (!['fulfillments/create', 'fulfillments/update'].includes(getHeader(event, 'x-shopify-topic') || '')) throw failure(400)
          const id = shopifyFulfillmentSignal(raw)
          stage = 'enqueue'; await config.enqueueFulfillment(id)
        }
        return { ok: true }
      } catch (error) {
        const status = Number((error as { statusCode?: number }).statusCode)
        throw failure(stage !== 'validation' ? 503 : [400, 401, 405, 408, 413, 503].includes(status) ? status : 400)
      }
    })
  }
  return { tracking: handler('tracking'), shopify: handler('shopify') }
}
