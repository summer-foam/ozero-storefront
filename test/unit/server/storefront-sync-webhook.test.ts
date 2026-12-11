import { createHmac } from 'node:crypto'
import { createStorage } from 'unstorage'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearStorefrontCache,
  setStorefrontCacheStorage,
  withStorefrontCache,
} from '../../../server/utils/shopify/storefront-cache'
import {
  flushPendingCloudflarePurge,
  parseShopifyStorefrontSyncEvent,
  processShopifyStorefrontSyncEvent,
  resetStorefrontSyncState,
} from '../../../server/utils/shopify/sync'
import type { CloudflareFetcher } from '../../../server/utils/cloudflare/purge'

const secret = 'shopify-webhook-signing-secret'
const storeDomain = 'ozero-test.myshopify.com'

function signedHeaders(raw: Buffer, topic: string, eventId = 'evt_1234567890') {
  return {
    signature: createHmac('sha256', secret).update(raw).digest('base64'),
    shop: storeDomain,
    topic,
    eventId,
  }
}

describe('Shopify storefront sync webhook', () => {
  beforeEach(async () => {
    setStorefrontCacheStorage(createStorage())
    await clearStorefrontCache()
    resetStorefrontSyncState()
  })

  afterEach(() => {
    resetStorefrontSyncState()
    setStorefrontCacheStorage(null)
    vi.useRealTimers()
  })

  it('verifies HMAC signatures, shop domain, event ID, and supported topics', () => {
    const raw = Buffer.from('{"id":90071992547409999,"handle":"winter-glove"}')
    const parsed = parseShopifyStorefrontSyncEvent(raw, signedHeaders(raw, 'products/update'), { secret, storeDomain })

    expect(parsed).toMatchObject({
      topic: 'products/update',
      handle: 'winter-glove',
      resourceId: 'gid://shopify/Product/90071992547409999',
    })
    expect(parsed.tags).toEqual(expect.arrayContaining([
      'catalog',
      'product:winter-glove',
      'product-id:gid://shopify/Product/90071992547409999',
    ]))

    for (const override of [
      { signature: 'invalid' },
      { shop: 'wrong.myshopify.com' },
      { eventId: 'short' },
      { topic: 'orders/paid' },
    ]) {
      expect(() =>
        parseShopifyStorefrontSyncEvent(raw, { ...signedHeaders(raw, 'products/update'), ...override }, { secret, storeDomain }),
      ).toThrow()
    }
  })

  it('invalidates predictive results and schedules edge purges for journal routes on article updates', () => {
    const raw = Buffer.from('{"handle":"glove-care"}')
    const event = parseShopifyStorefrontSyncEvent(raw, signedHeaders(raw, 'articles/update'), { secret, storeDomain })

    expect(event.tags).toEqual(['search'])
    expect(event.cloudflare.paths).toEqual(['/', '/blog', '/sitemap.xml', '/blog/glove-care'])
  })

  it('revalidates the Only at OZERO listing when its collection changes', () => {
    const raw = Buffer.from('{"id":123,"handle":"only-at-ozero"}')
    const event = parseShopifyStorefrontSyncEvent(raw, signedHeaders(raw, 'collections/update'), { secret, storeDomain })

    expect(event.tags).toContain('collection:only-at-ozero')
    expect(event.cloudflare.paths).toContain('/only-at-ozero')
  })

  it('invalidates matching Nitro cache tags immediately and deduplicates duplicate event IDs', async () => {
    const productLoader = vi.fn().mockResolvedValue({ title: 'Glove' })
    await withStorefrontCache({
      key: 'catalog:winter-glove',
      tags: ['catalog', 'product:winter-glove'],
      loader: productLoader,
    })

    const raw = Buffer.from('{"id":101,"handle":"winter-glove"}')
    const event = parseShopifyStorefrontSyncEvent(raw, signedHeaders(raw, 'products/update', 'evt_dedup_1001'), { secret, storeDomain })
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, result: { id: 'zone_1' } }),
    }) as unknown as CloudflareFetcher & ReturnType<typeof vi.fn>

    const first = await processShopifyStorefrontSyncEvent(
      event,
      { apiToken: 'cf-token', zoneId: 'zone_1', siteUrl: 'https://ozero.com' },
      { coalesceMs: 0, fetcher },
    )
    expect(first).toMatchObject({
      ok: true,
      deduplicated: false,
      invalidatedCacheKeys: 1,
      cloudflarePurge: { status: 'purged', mode: 'files', batches: 1 },
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
    const body = JSON.parse(fetcher.mock.calls[0]?.[1].body ?? '{}') as { files: string[] }
    expect(body.files).toEqual(expect.arrayContaining([
      'https://ozero.com/product/winter-glove',
      'https://ozero.com/ja/product/winter-glove',
      'https://ozero.com/ko/product/winter-glove',
      'https://ozero.com/',
      'https://ozero.com/only-at-ozero',
      'https://ozero.com/ja/only-at-ozero',
      'https://ozero.com/ko/only-at-ozero',
      'https://ozero.com/sitemap.xml',
    ]))

    const duplicate = await processShopifyStorefrontSyncEvent(
      event,
      { apiToken: 'cf-token', zoneId: 'zone_1', siteUrl: 'https://ozero.com' },
      { coalesceMs: 0, fetcher },
    )
    expect(duplicate).toMatchObject({
      ok: true,
      deduplicated: true,
      invalidatedCacheKeys: 0,
      cloudflarePurge: { status: 'skipped', reason: 'duplicate-event' },
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it('coalesces burst webhook updates into a single Cloudflare purge batch', async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ success: true, result: { id: 'zone_1' } }),
    }) as unknown as CloudflareFetcher & ReturnType<typeof vi.fn>

    const cfConfig = { apiToken: 'cf-token', zoneId: 'zone_1', siteUrl: 'https://ozero.com' }

    const p1 = parseShopifyStorefrontSyncEvent(
      Buffer.from('{"id":1,"handle":"glove-one"}'),
      signedHeaders(Buffer.from('{"id":1,"handle":"glove-one"}'), 'products/update', 'evt_burst_1'),
      { secret, storeDomain },
    )
    const p2 = parseShopifyStorefrontSyncEvent(
      Buffer.from('{"inventory_item_id":222}'),
      signedHeaders(Buffer.from('{"inventory_item_id":222}'), 'inventory_levels/update', 'evt_burst_2'),
      { secret, storeDomain },
    )
    const p3 = parseShopifyStorefrontSyncEvent(
      Buffer.from('{"id":3,"type":"home_banner"}'),
      signedHeaders(Buffer.from('{"id":3,"type":"home_banner"}'), 'metaobjects/update', 'evt_burst_3'),
      { secret, storeDomain },
    )

    const r1 = await processShopifyStorefrontSyncEvent(p1, cfConfig, { coalesceMs: 1_000, fetcher })
    const r2 = await processShopifyStorefrontSyncEvent(p2, cfConfig, { coalesceMs: 1_000, fetcher })
    const r3 = await processShopifyStorefrontSyncEvent(p3, cfConfig, { coalesceMs: 1_000, fetcher })

    expect(r1.cloudflarePurge).toMatchObject({ status: 'queued', mode: 'files' })
    expect(r2.cloudflarePurge).toMatchObject({ status: 'queued', mode: 'files' })
    expect(r3.cloudflarePurge).toMatchObject({ status: 'queued', mode: 'everything' })
    expect(fetcher).not.toHaveBeenCalled()

    const flushed = await flushPendingCloudflarePurge()
    expect(flushed).toEqual({
      status: 'purged',
      mode: 'everything',
      zoneId: 'zone_1',
      batches: 1,
    })
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body ?? '{}')).toEqual({ purge_everything: true })
  })

  it('accepts canonical myshopify shop domain via allowedShopDomains while rejecting unrelated shops', () => {
    const raw = Buffer.from('{"id":42,"handle":"winter-glove"}')
    const canonicalShop = 'gv1j1n-cf.myshopify.com'
    const parsed = parseShopifyStorefrontSyncEvent(
      raw,
      { ...signedHeaders(raw, 'products/update', 'evt_canonical_1'), shop: canonicalShop },
      { secret, storeDomain: 'ozero-store.myshopify.com', allowedShopDomains: [canonicalShop, 'ozero-store.myshopify.com'] },
    )
    expect(parsed.handle).toBe('winter-glove')

    expect(() =>
      parseShopifyStorefrontSyncEvent(
        raw,
        { ...signedHeaders(raw, 'products/update', 'evt_canonical_2'), shop: 'other-store.myshopify.com' },
        { secret, storeDomain: 'ozero-store.myshopify.com', allowedShopDomains: [canonicalShop, 'ozero-store.myshopify.com'] },
      ),
    ).toThrow()
  })
})
