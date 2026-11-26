import { createHash } from 'node:crypto'
import { useStorage } from 'nitropack/runtime'
import { createStorage, type Storage } from 'unstorage'
import { clearNewsletterPromotionCache } from './newsletter-promotion'

interface StorefrontCacheEntry<T> {
  value: T
  expiresAt: number
  tags: string[]
}

export interface StorefrontCacheOptions<T> {
  key: string
  ttlSeconds?: number
  tags: string[]
  resolveTags?: (value: T) => string[]
  shouldCache?: (value: T) => boolean
  now?: () => number
  loader: () => Promise<T>
}

export interface StorefrontCacheInvalidationResult {
  invalidatedTags: string[]
  invalidatedKeys: string[]
  count: number
}

const CACHE_PREFIX = 'ozero:storefront:'
const DEFAULT_TTL_SECONDS = 300
const MAX_TRACKED_KEYS = 5_000

let customStorage: Storage | null = null
let fallbackStorage: Storage | null = null
let sequence = 0

const tagToKeys = new Map<string, Set<string>>()
const keyToTags = new Map<string, Set<string>>()
const tagLastInvalidatedSeq = new Map<string, number>()
const inFlight = new Map<string, Promise<unknown>>()

function resolveStorage(): Storage {
  if (customStorage) return customStorage
  try {
    const storage = typeof useStorage === 'function' ? useStorage('cache') : null
    if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
      return storage
    }
  }
  catch {
    // Standalone Vitest runs without a booted Nitro runtime.
  }
  return fallbackStorage ??= createStorage()
}

function normalizeTags(tags: Iterable<string>): string[] {
  const result = new Set<string>()
  for (const raw of tags) {
    const tag = String(raw ?? '').trim()
    if (tag) result.add(tag)
  }
  return [...result]
}

function unregisterKey(storageKey: string): void {
  const existing = keyToTags.get(storageKey)
  if (!existing) return
  for (const tag of existing) {
    const keys = tagToKeys.get(tag)
    if (!keys) continue
    keys.delete(storageKey)
    if (!keys.size) tagToKeys.delete(tag)
  }
  keyToTags.delete(storageKey)
}

function registerKeyTags(storageKey: string, tags: string[], storage: Storage): void {
  unregisterKey(storageKey)
  if (!tags.length) return

  if (keyToTags.size >= MAX_TRACKED_KEYS) {
    const oldestKey = keyToTags.keys().next().value
    if (oldestKey) {
      unregisterKey(oldestKey)
      void storage.removeItem(oldestKey).catch(() => {})
    }
  }

  const tagSet = new Set(tags)
  keyToTags.set(storageKey, tagSet)
  for (const tag of tagSet) {
    let keys = tagToKeys.get(tag)
    if (!keys) {
      keys = new Set()
      tagToKeys.set(tag, keys)
    }
    keys.add(storageKey)
  }
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, entryValue]) => entryValue !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
  return `{${entries.map(([key, entryValue]) => `${JSON.stringify(key)}:${stableSerialize(entryValue)}`).join(',')}}`
}

export function buildStorefrontCacheKey(parts: {
  domain?: string
  endpoint: string
  country?: string
  language?: string
  params?: Record<string, unknown>
}): string {
  const domain = (parts.domain || 'default').trim().toLowerCase()
  const endpoint = parts.endpoint.trim().toLowerCase()
  const country = (parts.country || '-').trim().toUpperCase()
  const language = (parts.language || '-').trim().toUpperCase()
  const serializedParams = parts.params ? stableSerialize(parts.params) : ''
  const suffix = serializedParams && serializedParams !== '{}'
    ? `:${createHash('sha256').update(serializedParams).digest('hex').slice(0, 24)}`
    : ''
  return `${endpoint}:${domain}:${country}:${language}${suffix}`
}

export function setStorefrontCacheStorage(storage: Storage | null): void {
  customStorage = storage
}

export async function clearStorefrontCache(): Promise<void> {
  const storage = resolveStorage()
  const keys = [...keyToTags.keys()]
  tagToKeys.clear()
  keyToTags.clear()
  tagLastInvalidatedSeq.clear()
  inFlight.clear()
  clearNewsletterPromotionCache()
  await Promise.all(keys.map(key => storage.removeItem(key).catch(() => {})))
}

export function withStorefrontCache<T>(options: StorefrontCacheOptions<T>): Promise<T> {
  const storage = resolveStorage()
  const storageKey = `${CACHE_PREFIX}${options.key}`
  const now = options.now ?? Date.now
  const ttlMs = Math.max(1, options.ttlSeconds ?? DEFAULT_TTL_SECONDS) * 1000
  const baseTags = normalizeTags(options.tags)

  const active = inFlight.get(storageKey) as Promise<T> | undefined
  if (active) return active

  const startedAtSeq = ++sequence
  const pending = (async () => {
    const cached = await storage.getItem<StorefrontCacheEntry<T>>(storageKey).catch(() => null)
    if (cached && typeof cached === 'object' && typeof cached.expiresAt === 'number') {
      if (cached.expiresAt > now()) {
        return cached.value
      }
      unregisterKey(storageKey)
      await storage.removeItem(storageKey).catch(() => {})
    }

    const value = await options.loader()
    if (options.shouldCache && !options.shouldCache(value)) {
      return value
    }
    const allTags = normalizeTags([
      ...baseTags,
      ...(options.resolveTags ? options.resolveTags(value) : []),
    ])
    const invalidatedWhileLoading = allTags.some(
      tag => (tagLastInvalidatedSeq.get(tag) ?? 0) > startedAtSeq,
    )
    if (!invalidatedWhileLoading) {
      const entry: StorefrontCacheEntry<T> = {
        value,
        expiresAt: now() + ttlMs,
        tags: allTags,
      }
      registerKeyTags(storageKey, allTags, storage)
      await storage.setItem(storageKey, entry).catch(() => {
        unregisterKey(storageKey)
      })
    }
    return value
  })().finally(() => {
    if (inFlight.get(storageKey) === pending) {
      inFlight.delete(storageKey)
    }
  })

  inFlight.set(storageKey, pending)
  return pending
}

export async function invalidateStorefrontCacheTags(
  tags: string[],
): Promise<StorefrontCacheInvalidationResult> {
  const normalized = normalizeTags(tags)
  if (!normalized.length) {
    return { invalidatedTags: [], invalidatedKeys: [], count: 0 }
  }

  const storage = resolveStorage()
  const seq = ++sequence
  const keysToDelete = new Set<string>()

  for (const tag of normalized) {
    tagLastInvalidatedSeq.set(tag, seq)
    const matchingKeys = tagToKeys.get(tag)
    if (!matchingKeys) continue
    for (const key of matchingKeys) {
      keysToDelete.add(key)
    }
  }

  if (normalized.some(tag => tag === 'metaobjects' || tag === 'chrome' || tag === 'content')) {
    clearNewsletterPromotionCache()
  }

  const invalidatedKeys = [...keysToDelete]
  for (const key of invalidatedKeys) {
    unregisterKey(key)
    inFlight.delete(key)
  }

  await Promise.all(invalidatedKeys.map(key => storage.removeItem(key).catch(() => {})))

  return {
    invalidatedTags: normalized,
    invalidatedKeys,
    count: invalidatedKeys.length,
  }
}

export function getStorefrontCacheSnapshot() {
  return {
    keyCount: keyToTags.size,
    tagCount: tagToKeys.size,
    inFlightCount: inFlight.size,
  }
}
