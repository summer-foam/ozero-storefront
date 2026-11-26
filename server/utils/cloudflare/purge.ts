import { createHash } from 'node:crypto'

export interface CloudflarePurgeConfig {
  apiToken?: string
  zoneId?: string
  purgeEnabled?: boolean | string
  siteUrl?: string
}

export type CloudflarePurgeInput =
  | { purgeEverything: true }
  | { files: string[]; purgeEverything?: false }

export interface CloudflarePurgeResult {
  status: 'purged' | 'skipped' | 'failed'
  mode?: 'everything' | 'files'
  zoneId?: string
  purgedCount?: number
  batches?: number
  reason?: string
  error?: string
}

export type CloudflareFetcher = (
  url: string,
  init: {
    method: 'GET' | 'POST'
    headers: Record<string, string>
    body?: string
    signal?: AbortSignal
  },
) => Promise<{
  ok: boolean
  status: number
  json: () => Promise<unknown>
}>

interface CloudflareApiEnvelope<T = unknown> {
  success?: boolean
  errors?: Array<{ code?: number; message?: string }>
  result?: T
}

const CLOUDFLARE_API_BASE = 'https://api.cloudflare.com/client/v4'
const CLOUDFLARE_FILES_BATCH_LIMIT = 30
const ZONE_CACHE_TTL_MS = 60 * 60 * 1000
const REQUEST_TIMEOUT_MS = 10_000

const zoneCache = new Map<string, { zoneId: string; expiresAt: number }>()
const zoneInFlight = new Map<string, Promise<string>>()

export function clearCloudflareZoneCache(): void {
  zoneCache.clear()
  zoneInFlight.clear()
}

function isPurgeEnabled(value: boolean | string | undefined): boolean {
  if (value === undefined) return true
  if (typeof value === 'boolean') return value
  return value.trim().toLowerCase() !== 'false'
}

function parseHostname(siteUrl: string | undefined): string | null {
  const raw = String(siteUrl ?? '').trim()
  if (!raw) return null
  try {
    const parsed = new URL(raw)
    if (!['https:', 'http:'].includes(parsed.protocol)) return null
    const hostname = parsed.hostname.toLowerCase()
    if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost')
      || hostname === '127.0.0.1' || hostname === '::1' || hostname === '[::1]'
      || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname) || hostname.includes(':')) {
      return null
    }
    return hostname
  }
  catch {
    return null
  }
}

export function buildZoneLookupCandidates(hostname: string): string[] {
  const labels = hostname.toLowerCase().split('.').filter(Boolean)
  const candidates: string[] = []
  for (let index = 0; index <= labels.length - 2; index += 1) {
    candidates.push(labels.slice(index).join('.'))
  }
  return candidates
}

function tokenFingerprint(token: string): string {
  return createHash('sha256').update(token).digest('hex').slice(0, 16)
}

function sanitizeErrorMessage(message: unknown, token: string): string {
  const text = message instanceof Error ? message.message : String(message || 'Cloudflare API error')
  return token ? text.split(token).join('[REDACTED]') : text
}

async function fetchJson<T>(
  fetcher: CloudflareFetcher,
  url: string,
  init: { method: 'GET' | 'POST'; token: string; body?: unknown },
): Promise<CloudflareApiEnvelope<T>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const response = await fetcher(url, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${init.token}`,
        'Content-Type': 'application/json',
      },
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
      signal: controller.signal,
    })
    const payload = await response.json().catch(() => null) as CloudflareApiEnvelope<T> | null
    if (!response.ok || !payload || payload.success !== true) {
      const firstError = payload?.errors?.[0]?.message
      throw new Error(firstError ? `Cloudflare API ${response.status}: ${firstError}` : `Cloudflare API returned HTTP ${response.status}`)
    }
    return payload
  }
  finally {
    clearTimeout(timer)
  }
}

export async function resolveCloudflareZoneId(
  config: CloudflarePurgeConfig,
  fetcher: CloudflareFetcher = globalThis.fetch as unknown as CloudflareFetcher,
  now: () => number = Date.now,
): Promise<string | null> {
  const explicitZoneId = String(config.zoneId ?? '').trim()
  if (explicitZoneId) return explicitZoneId

  const token = String(config.apiToken ?? '').trim()
  const hostname = parseHostname(config.siteUrl)
  if (!token || !hostname) return null

  const cacheKey = `${tokenFingerprint(token)}:${hostname}`
  const cached = zoneCache.get(cacheKey)
  if (cached && now() < cached.expiresAt) return cached.zoneId

  const active = zoneInFlight.get(cacheKey)
  if (active) return active

  const pending = (async () => {
    const candidates = buildZoneLookupCandidates(hostname)
    for (const candidate of candidates) {
      const payload = await fetchJson<Array<{ id?: string; name?: string; status?: string }>>(
        fetcher,
        `${CLOUDFLARE_API_BASE}/zones?name=${encodeURIComponent(candidate)}&status=active`,
        { method: 'GET', token },
      )
      const matched = Array.isArray(payload.result)
        ? payload.result.find(zone => typeof zone?.id === 'string' && zone.id.trim())
        : undefined
      if (matched?.id) {
        zoneCache.set(cacheKey, { zoneId: matched.id, expiresAt: now() + ZONE_CACHE_TTL_MS })
        return matched.id
      }
    }
    throw new Error(`No active Cloudflare zone found for ${hostname}`)
  })().finally(() => {
    if (zoneInFlight.get(cacheKey) === pending) zoneInFlight.delete(cacheKey)
  })

  zoneInFlight.set(cacheKey, pending)
  return pending
}

function normalizePurgeFiles(files: string[], siteUrl: string | undefined): string[] {
  const origin = parseHostname(siteUrl) ? new URL(String(siteUrl)).origin : null
  const unique = new Set<string>()
  for (const raw of files) {
    const trimmed = String(raw ?? '').trim()
    if (!trimmed) continue
    try {
      const url = new URL(trimmed)
      if (!['https:', 'http:'].includes(url.protocol)) continue
      if (origin && url.origin !== origin) continue
      unique.add(url.toString())
    }
    catch {
      continue
    }
  }
  return [...unique]
}

export async function purgeCloudflareCache(
  input: CloudflarePurgeInput,
  config: CloudflarePurgeConfig,
  fetcher: CloudflareFetcher = globalThis.fetch as unknown as CloudflareFetcher,
  now: () => number = Date.now,
): Promise<CloudflarePurgeResult> {
  if (!isPurgeEnabled(config.purgeEnabled)) {
    return { status: 'skipped', reason: 'disabled' }
  }

  const token = String(config.apiToken ?? '').trim()
  if (!token) {
    return { status: 'skipped', reason: 'missing-token' }
  }

  if (!('purgeEverything' in input && input.purgeEverything)) {
    const files = normalizePurgeFiles(input.files, config.siteUrl)
    if (!files.length) {
      return { status: 'skipped', reason: 'empty-files' }
    }
  }

  try {
    const zoneId = await resolveCloudflareZoneId(config, fetcher, now)
    if (!zoneId) {
      return { status: 'skipped', reason: 'local-or-invalid-site-url' }
    }

    const endpoint = `${CLOUDFLARE_API_BASE}/zones/${encodeURIComponent(zoneId)}/purge_cache`

    if ('purgeEverything' in input && input.purgeEverything) {
      await fetchJson(fetcher, endpoint, {
        method: 'POST',
        token,
        body: { purge_everything: true },
      })
      return {
        status: 'purged',
        mode: 'everything',
        zoneId,
        batches: 1,
      }
    }

    const files = normalizePurgeFiles(input.files, config.siteUrl)
    if (!files.length) {
      return { status: 'skipped', reason: 'empty-files' }
    }

    let batches = 0
    for (let index = 0; index < files.length; index += CLOUDFLARE_FILES_BATCH_LIMIT) {
      const chunk = files.slice(index, index + CLOUDFLARE_FILES_BATCH_LIMIT)
      await fetchJson(fetcher, endpoint, {
        method: 'POST',
        token,
        body: { files: chunk },
      })
      batches += 1
    }

    return {
      status: 'purged',
      mode: 'files',
      zoneId,
      purgedCount: files.length,
      batches,
    }
  }
  catch (error) {
    const sanitized = sanitizeErrorMessage(error, token)
    console.error('[cloudflare-purge] purge failed:', sanitized)
    return {
      status: 'failed',
      reason: 'upstream-error',
      error: sanitized,
    }
  }
}
