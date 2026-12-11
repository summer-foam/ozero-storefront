import { createHmac, timingSafeEqual } from 'node:crypto'
import { ENABLED_STOREFRONT_MARKETS, localizeStorefrontPath } from '~~/config/storefront-markets'
import {
  purgeCloudflareCache,
  type CloudflareFetcher,
  type CloudflarePurgeConfig,
  type CloudflarePurgeResult,
} from '~~/server/utils/cloudflare/purge'
import { CustomerAuthError } from './customer-auth'
import { invalidateStorefrontCacheTags } from './storefront-cache'
import { matchesShopifyWebhookShop } from './webhook-shop'

export const STOREFRONT_SYNC_TOPICS = new Set([
  'products/create',
  'products/update',
  'products/delete',
  'inventory_levels/update',
  'collections/create',
  'collections/update',
  'collections/delete',
  'metaobjects/create',
  'metaobjects/update',
  'metaobjects/delete',
  'markets/create',
  'markets/update',
  'markets/delete',
  'shop/update',
  'locales/create',
  'locales/update',
  'menus/update',
  'pages/create',
  'pages/update',
  'pages/delete',
  'articles/create',
  'articles/update',
  'articles/delete',
])

export interface StorefrontSyncHeaders {
  signature?: string
  shop?: string
  topic?: string
  eventId?: string
}

export interface StorefrontSyncParsedEvent {
  topic: string
  eventId: string
  handle?: string
  resourceId?: string
  metaobjectType?: string
  tags: string[]
  cloudflare: { purgeEverything: true } | { paths: string[] }
}

export interface StorefrontSyncResult {
  ok: true
  deduplicated: boolean
  topic: string
  eventId: string
  invalidatedTags: string[]
  invalidatedCacheKeys: number
  cloudflarePurge: CloudflarePurgeResult | { status: 'queued'; mode: 'everything' | 'files'; queuedUrls?: number }
}

const MAX_WEBHOOK_BYTES = 2_000_000
const MAX_SEEN_EVENTS = 10_000
const EVENT_DEDUP_TTL_MS = 24 * 60 * 60 * 1000
const DEFAULT_COALESCE_MS = 1_500

const seenEvents = new Map<string, number>()

interface PendingCloudflareBatch {
  config: CloudflarePurgeConfig
  fetcher?: CloudflareFetcher
  purgeEverything: boolean
  files: Set<string>
  timer: ReturnType<typeof setTimeout> | null
  waiters: Array<(result: CloudflarePurgeResult) => void>
}

let pendingBatch: PendingCloudflareBatch | null = null

const bad = () => new CustomerAuthError(401, 'Invalid webhook.')
const validEventId = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(value)

function hmacMatches(expected: Buffer, encoded: string): boolean {
  if (!/^[A-Za-z0-9+/]{43}=$/.test(encoded)) return false
  const received = Buffer.from(encoded, 'base64')
  return expected.length === received.length && timingSafeEqual(expected, received)
}

function parseObjectBody(raw: Buffer): Record<string, unknown> {
  try {
    const normalizedJson = raw
      .toString('utf8')
      .replace(/("(?:id|inventory_item_id|product_id)"\s*:\s*)(\d+)(?=\s*[,}])/g, '$1"$2"')
    const parsed = JSON.parse(normalizedJson) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw bad()
    return parsed as Record<string, unknown>
  }
  catch {
    throw bad()
  }
}

function validHandle(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 255 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(trimmed)) {
    return undefined
  }
  return trimmed
}

function validNumericId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return /^[1-9]\d{0,24}$/.test(trimmed) ? trimmed : undefined
}

function resolveMetaobjectTags(type: string | undefined): string[] {
  const normalized = (type ?? '').trim().toLowerCase()
  if (normalized.startsWith('home_')) {
    return ['home', 'content', 'metaobjects', 'collections']
  }
  if (['announcement_bar', 'social_link', 'newsletter_promotion'].includes(normalized)) {
    return ['chrome', 'content', 'metaobjects']
  }
  if (normalized.includes('size_guide')) {
    return ['size-guide', 'content', 'metaobjects']
  }
  if (normalized.includes('support') || normalized.includes('faq') || normalized.includes('about')) {
    return ['support', 'content', 'metaobjects']
  }
  return ['home', 'chrome', 'content', 'metaobjects', 'collections', 'search', 'support', 'size-guide']
}

export function expandLocalizedCloudflareUrls(siteUrl: string | undefined, paths: string[]): string[] {
  const rawSiteUrl = String(siteUrl ?? '').trim()
  if (!rawSiteUrl) return []
  let origin: string
  try {
    origin = new URL(rawSiteUrl).origin
  }
  catch {
    return []
  }

  const urls = new Set<string>()
  const locales = ENABLED_STOREFRONT_MARKETS.map(market => market.locale)
  for (const path of paths) {
    if (path === '/sitemap.xml') {
      urls.add(`${origin}/sitemap.xml`)
      continue
    }
    for (const locale of locales) {
      urls.add(`${origin}${localizeStorefrontPath(path, locale)}`)
    }
  }
  return [...urls]
}

export function parseShopifyStorefrontSyncEvent(
  raw: Buffer,
  headers: StorefrontSyncHeaders,
  config: { secret: string; storeDomain: string; allowedShopDomains?: readonly string[] },
): StorefrontSyncParsedEvent {
  const allowedDomains = config.allowedShopDomains?.length
    ? config.allowedShopDomains
    : config.storeDomain
      ? [config.storeDomain]
      : []

  if (
    !raw.length
    || raw.length > MAX_WEBHOOK_BYTES
    || !config.secret
    || !allowedDomains.length
    || !matchesShopifyWebhookShop(headers.shop, allowedDomains)
    || !validEventId(headers.eventId)
    || !hmacMatches(createHmac('sha256', config.secret).update(raw).digest(), headers.signature ?? '')
  ) {
    throw bad()
  }

  const topic = String(headers.topic ?? '').trim()
  if (!STOREFRONT_SYNC_TOPICS.has(topic)) {
    throw new CustomerAuthError(400, 'Unsupported webhook.')
  }

  const body = parseObjectBody(raw)
  const handle = validHandle(body.handle)
  const numericId = validNumericId(body.id)
  const metaobjectType = typeof body.type === 'string' ? body.type.trim() : undefined

  if (topic.startsWith('products/')) {
    const resourceId = numericId ? `gid://shopify/Product/${numericId}` : undefined
    return {
      topic,
      eventId: headers.eventId,
      ...(handle ? { handle } : {}),
      ...(resourceId ? { resourceId } : {}),
      tags: [
        'catalog',
        'collections',
        'search',
        'sitemap',
        'home',
        ...(handle ? [`product:${handle}`] : []),
        ...(resourceId ? [`product-id:${resourceId}`] : []),
      ],
      cloudflare: {
        paths: ['/', '/best-sellers', '/new-arrivals', '/only-at-ozero', '/sitemap.xml', ...(handle ? [`/product/${handle}`] : [])],
      },
    }
  }

  if (topic === 'inventory_levels/update') {
    const itemId = validNumericId(body.inventory_item_id)
    return {
      topic,
      eventId: headers.eventId,
      ...(itemId ? { resourceId: `gid://shopify/InventoryItem/${itemId}` } : {}),
      tags: ['catalog', 'search'],
      cloudflare: {
        paths: ['/', '/best-sellers', '/new-arrivals', '/only-at-ozero'],
      },
    }
  }

  if (topic.startsWith('collections/')) {
    const resourceId = numericId ? `gid://shopify/Collection/${numericId}` : undefined
    return {
      topic,
      eventId: headers.eventId,
      ...(handle ? { handle } : {}),
      ...(resourceId ? { resourceId } : {}),
      tags: [
        'catalog',
        'collections',
        'home',
        'search',
        'sitemap',
        ...(handle ? [`collection:${handle}`] : []),
      ],
      cloudflare: {
        paths: ['/', '/collections', '/sitemap.xml', ...(handle ? [`/collections/${handle}`] : []),
          ...(!handle || handle === 'only-at-ozero' ? ['/only-at-ozero'] : [])],
      },
    }
  }

  if (topic.startsWith('metaobjects/')) {
    return {
      topic,
      eventId: headers.eventId,
      ...(handle ? { handle } : {}),
      ...(metaobjectType ? { metaobjectType } : {}),
      tags: resolveMetaobjectTags(metaobjectType),
      cloudflare: { purgeEverything: true },
    }
  }

  if (topic.startsWith('markets/') || topic.startsWith('locales/') || topic === 'shop/update') {
    return {
      topic,
      eventId: headers.eventId,
      tags: [
        'markets',
        'catalog',
        'collections',
        'home',
        'chrome',
        'content',
        'support',
        'size-guide',
        'search',
        'shipping',
        'sitemap',
      ],
      cloudflare: { purgeEverything: true },
    }
  }

  if (topic === 'menus/update') {
    return {
      topic,
      eventId: headers.eventId,
      tags: ['chrome', 'menus', 'content'],
      cloudflare: { purgeEverything: true },
    }
  }

  if (topic.startsWith('articles/')) {
    return {
      topic,
      eventId: headers.eventId,
      ...(handle ? { handle } : {}),
      tags: ['search'],
      cloudflare: {
        paths: ['/', '/blog', '/sitemap.xml', ...(handle ? [`/blog/${handle}`] : [])],
      },
    }
  }

  // pages/*
  return {
    topic,
    eventId: headers.eventId,
    ...(handle ? { handle } : {}),
    tags: ['support', 'content', 'size-guide'],
    cloudflare: {
      paths: [
        '/about',
        '/faq',
        '/help',
        '/contact',
        '/size-guide',
        '/policies/shipping',
        '/policies/returns',
        '/policies/privacy',
        '/policies/terms',
      ],
    },
  }
}

function recordSeenEvent(dedupKey: string, nowMs: number): boolean {
  for (const [key, expiresAt] of seenEvents) {
    if (expiresAt <= nowMs) seenEvents.delete(key)
    else break
  }

  const existingExpiry = seenEvents.get(dedupKey)
  if (existingExpiry !== undefined && existingExpiry > nowMs) {
    return false
  }

  if (seenEvents.size >= MAX_SEEN_EVENTS) {
    const oldest = seenEvents.keys().next().value
    if (oldest) seenEvents.delete(oldest)
  }

  seenEvents.set(dedupKey, nowMs + EVENT_DEDUP_TTL_MS)
  return true
}

export async function flushPendingCloudflarePurge(): Promise<CloudflarePurgeResult | null> {
  const batch = pendingBatch
  if (!batch) return null
  pendingBatch = null
  if (batch.timer) {
    clearTimeout(batch.timer)
    batch.timer = null
  }

  const input = batch.purgeEverything
    ? { purgeEverything: true as const }
    : { files: [...batch.files] }

  const result = await purgeCloudflareCache(input, batch.config, batch.fetcher)
  for (const resolve of batch.waiters) {
    resolve(result)
  }
  return result
}

function queueCloudflarePurge(
  event: StorefrontSyncParsedEvent,
  config: CloudflarePurgeConfig,
  options: { coalesceMs?: number; fetcher?: CloudflareFetcher },
): Promise<CloudflarePurgeResult> | { status: 'queued'; mode: 'everything' | 'files'; queuedUrls?: number } {
  const coalesceMs = options.coalesceMs ?? DEFAULT_COALESCE_MS
  const urls = 'purgeEverything' in event.cloudflare
    ? []
    : expandLocalizedCloudflareUrls(config.siteUrl, event.cloudflare.paths)

  if (coalesceMs <= 0) {
    const input = 'purgeEverything' in event.cloudflare
      ? { purgeEverything: true as const }
      : { files: urls }
    return purgeCloudflareCache(input, config, options.fetcher)
  }

  if (!pendingBatch) {
    pendingBatch = {
      config,
      fetcher: options.fetcher,
      purgeEverything: false,
      files: new Set<string>(),
      timer: null,
      waiters: [],
    }
  }
  else {
    pendingBatch.config = config
    if (options.fetcher) pendingBatch.fetcher = options.fetcher
  }

  if ('purgeEverything' in event.cloudflare) {
    pendingBatch.purgeEverything = true
  }
  else {
    for (const url of urls) pendingBatch.files.add(url)
  }

  if (!pendingBatch.timer) {
    pendingBatch.timer = setTimeout(() => {
      void flushPendingCloudflarePurge()
    }, coalesceMs)
    if (typeof pendingBatch.timer === 'object' && 'unref' in pendingBatch.timer) {
      pendingBatch.timer.unref()
    }
  }

  return pendingBatch.purgeEverything
    ? { status: 'queued', mode: 'everything' }
    : { status: 'queued', mode: 'files', queuedUrls: pendingBatch.files.size }
}

export async function processShopifyStorefrontSyncEvent(
  event: StorefrontSyncParsedEvent,
  cloudflareConfig: CloudflarePurgeConfig,
  options: {
    now?: () => number
    coalesceMs?: number
    fetcher?: CloudflareFetcher
  } = {},
): Promise<StorefrontSyncResult> {
  const nowMs = (options.now ?? Date.now)()
  const dedupKey = `${event.topic}:${event.eventId}`

  if (!recordSeenEvent(dedupKey, nowMs)) {
    return {
      ok: true,
      deduplicated: true,
      topic: event.topic,
      eventId: event.eventId,
      invalidatedTags: [],
      invalidatedCacheKeys: 0,
      cloudflarePurge: { status: 'skipped', reason: 'duplicate-event' },
    }
  }

  const invalidation = await invalidateStorefrontCacheTags(event.tags)
  const queuedOrPromise = queueCloudflarePurge(event, cloudflareConfig, options)
  const cloudflarePurge = queuedOrPromise instanceof Promise
    ? await queuedOrPromise
    : queuedOrPromise

  return {
    ok: true,
    deduplicated: false,
    topic: event.topic,
    eventId: event.eventId,
    invalidatedTags: invalidation.invalidatedTags,
    invalidatedCacheKeys: invalidation.count,
    cloudflarePurge,
  }
}

export function resetStorefrontSyncState(): void {
  seenEvents.clear()
  if (pendingBatch?.timer) {
    clearTimeout(pendingBatch.timer)
  }
  pendingBatch = null
}
