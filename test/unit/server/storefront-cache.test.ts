import { createStorage } from 'unstorage'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildStorefrontCacheKey,
  clearStorefrontCache,
  getStorefrontCacheSnapshot,
  invalidateStorefrontCacheTags,
  setStorefrontCacheStorage,
  withStorefrontCache,
} from '../../../server/utils/shopify/storefront-cache'

describe('unified Nitro storefront tagged cache', () => {
  beforeEach(async () => {
    setStorefrontCacheStorage(createStorage())
    await clearStorefrontCache()
  })

  afterEach(() => {
    setStorefrontCacheStorage(null)
  })

  it('builds deterministic cache keys regardless of param key ordering', () => {
    const a = buildStorefrontCacheKey({
      domain: 'Ozero.MyShopify.com',
      endpoint: 'catalog',
      country: 'us',
      language: 'en',
      params: { b: 2, a: 1, nested: { z: true, y: false }, omitted: undefined },
    })
    const b = buildStorefrontCacheKey({
      domain: 'ozero.myshopify.com',
      endpoint: 'catalog',
      country: 'US',
      language: 'EN',
      params: { nested: { y: false, z: true }, a: 1, b: 2 },
    })
    expect(a).toBe(b)
  })

  it('caches hits, respects TTL, and deduplicates concurrent in-flight callers (stampede protection)', async () => {
    const clock = 1_000
    let resolveLoader!: (value: { ok: number }) => void
    const loader = vi.fn().mockImplementation(
      () => new Promise<{ ok: number }>((resolve) => { resolveLoader = resolve }),
    )

    const p1 = withStorefrontCache({
      key: 'test:stampede',
      ttlSeconds: 60,
      tags: ['catalog'],
      now: () => clock,
      loader,
    })
    const p2 = withStorefrontCache({
      key: 'test:stampede',
      ttlSeconds: 60,
      tags: ['catalog'],
      now: () => clock,
      loader,
    })

    await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(1))
    resolveLoader({ ok: 1 })
    await expect(Promise.all([p1, p2])).resolves.toEqual([{ ok: 1 }, { ok: 1 }])

    const hit = await withStorefrontCache({
      key: 'test:stampede',
      ttlSeconds: 60,
      tags: ['catalog'],
      now: () => clock + 30_000,
      loader,
    })
    expect(hit).toEqual({ ok: 1 })
    expect(loader).toHaveBeenCalledTimes(1)

    loader.mockResolvedValueOnce({ ok: 2 })
    const expired = await withStorefrontCache({
      key: 'test:stampede',
      ttlSeconds: 60,
      tags: ['catalog'],
      now: () => clock + 61_000,
      loader,
    })
    expect(expired).toEqual({ ok: 2 })
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('never caches rejected loaders or values rejected by shouldCache', async () => {
    const failing = vi.fn()
      .mockRejectedValueOnce(new Error('upstream 502'))
      .mockResolvedValueOnce({ source: 'fallback' })
      .mockResolvedValueOnce({ source: 'shopify' })

    await expect(withStorefrontCache({
      key: 'test:no-error-cache',
      tags: ['markets'],
      loader: failing,
    })).rejects.toThrow('upstream 502')

    const fallback = await withStorefrontCache({
      key: 'test:no-error-cache',
      tags: ['markets'],
      shouldCache: value => value.source === 'shopify',
      loader: failing,
    })
    expect(fallback).toEqual({ source: 'fallback' })

    const live = await withStorefrontCache({
      key: 'test:no-error-cache',
      tags: ['markets'],
      shouldCache: value => value.source === 'shopify',
      loader: failing,
    })
    expect(live).toEqual({ source: 'shopify' })
    expect(failing).toHaveBeenCalledTimes(3)
  })

  it('invalidates only matching tags including dynamically resolved product tags', async () => {
    const productLoader = vi.fn().mockResolvedValue({ id: 'gid://shopify/Product/99', slug: 'winter-glove' })
    const blogLoader = vi.fn().mockResolvedValue({ posts: ['a'] })

    await withStorefrontCache({
      key: 'product:winter-glove',
      tags: ['catalog'],
      resolveTags: value => [`product:${value.slug}`, `product-id:${value.id}`],
      loader: productLoader,
    })
    await withStorefrontCache({
      key: 'blog:list',
      tags: ['blog'],
      loader: blogLoader,
    })

    const result = await invalidateStorefrontCacheTags(['product-id:gid://shopify/Product/99'])
    expect(result.count).toBe(1)
    expect(getStorefrontCacheSnapshot().keyCount).toBe(1)

    await withStorefrontCache({ key: 'blog:list', tags: ['blog'], loader: blogLoader })
    expect(blogLoader).toHaveBeenCalledTimes(1)

    productLoader.mockResolvedValueOnce({ id: 'gid://shopify/Product/99', slug: 'winter-glove-v2' })
    const refreshed = await withStorefrontCache({
      key: 'product:winter-glove',
      tags: ['catalog'],
      resolveTags: value => [`product:${value.slug}`, `product-id:${value.id}`],
      loader: productLoader,
    })
    expect(refreshed.slug).toBe('winter-glove-v2')
    expect(productLoader).toHaveBeenCalledTimes(2)
  })

  it('prevents an in-flight pre-webhook load from re-poisoning the cache after invalidation', async () => {
    let finishStale!: (value: string) => void
    const loader = vi.fn()
      .mockImplementationOnce(() => new Promise<string>((resolve) => { finishStale = resolve }))
      .mockResolvedValueOnce('fresh-after-webhook')

    const stalePromise = withStorefrontCache({
      key: 'product:race',
      tags: ['catalog', 'product:race'],
      loader,
    })

    await vi.waitFor(() => expect(finishStale).toBeTypeOf('function'))
    await invalidateStorefrontCacheTags(['product:race'])
    finishStale('stale-before-webhook')
    await expect(stalePromise).resolves.toBe('stale-before-webhook')

    const fresh = await withStorefrontCache({
      key: 'product:race',
      tags: ['catalog', 'product:race'],
      loader,
    })
    expect(fresh).toBe('fresh-after-webhook')
    expect(loader).toHaveBeenCalledTimes(2)
  })
})
