import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  buildZoneLookupCandidates,
  clearCloudflareZoneCache,
  purgeCloudflareCache,
  resolveCloudflareZoneId,
  type CloudflareFetcher,
} from '../../../server/utils/cloudflare/purge'

function jsonResponse(ok: boolean, status: number, body: unknown) {
  return {
    ok,
    status,
    json: async () => body,
  }
}

describe('Cloudflare CDN cache purge client', () => {
  beforeEach(() => {
    clearCloudflareZoneCache()
  })

  it('skips gracefully when token is missing, purge is disabled, or siteUrl is localhost', async () => {
    const fetcher = vi.fn() as unknown as CloudflareFetcher

    expect(await purgeCloudflareCache({ purgeEverything: true }, { apiToken: '', siteUrl: 'https://ozero.com' }, fetcher)).toEqual({
      status: 'skipped',
      reason: 'missing-token',
    })
    expect(await purgeCloudflareCache({ purgeEverything: true }, { apiToken: 'tok', purgeEnabled: false, siteUrl: 'https://ozero.com' }, fetcher)).toEqual({
      status: 'skipped',
      reason: 'disabled',
    })
    expect(await purgeCloudflareCache({ purgeEverything: true }, { apiToken: 'tok', siteUrl: 'http://localhost:3000' }, fetcher)).toEqual({
      status: 'skipped',
      reason: 'local-or-invalid-site-url',
    })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('auto-discovers and caches Zone ID by walking up subdomain labels from siteUrl', async () => {
    expect(buildZoneLookupCandidates('shop.staging.ozero.com')).toEqual([
      'shop.staging.ozero.com',
      'staging.ozero.com',
      'ozero.com',
    ])

    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(true, 200, { success: true, result: [] }))
      .mockResolvedValueOnce(jsonResponse(true, 200, { success: true, result: [{ id: 'zone_ozero_123', name: 'ozero.com' }] }))
      .mockResolvedValue(jsonResponse(true, 200, { success: true, result: { id: 'zone_ozero_123' } })) as unknown as CloudflareFetcher & ReturnType<typeof vi.fn>

    const zone1 = await resolveCloudflareZoneId({ apiToken: 'cf-secret-token', siteUrl: 'https://shop.ozero.com' }, fetcher)
    const zone2 = await resolveCloudflareZoneId({ apiToken: 'cf-secret-token', siteUrl: 'https://shop.ozero.com' }, fetcher)

    expect(zone1).toBe('zone_ozero_123')
    expect(zone2).toBe('zone_ozero_123')
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://api.cloudflare.com/client/v4/zones?name=shop.ozero.com&status=active')
    expect(fetcher.mock.calls[1]?.[0]).toBe('https://api.cloudflare.com/client/v4/zones?name=ozero.com&status=active')
  })

  it('chunks targeted URL purges to at most 30 URLs per Cloudflare request', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(true, 200, { success: true, result: [{ id: 'zone_1' }] }))
      .mockResolvedValue(jsonResponse(true, 200, { success: true, result: { id: 'zone_1' } })) as unknown as CloudflareFetcher & ReturnType<typeof vi.fn>

    const files = [
      ...Array.from({ length: 65 }, (_, index) => `https://ozero.com/product/glove-${index}`),
      'https://ozero.com/product/glove-0', // duplicate
      'https://evil.example/product/glove-0', // cross-origin ignored
    ]

    const result = await purgeCloudflareCache(
      { files },
      { apiToken: 'cf-secret-token', siteUrl: 'https://ozero.com' },
      fetcher,
    )

    expect(result).toEqual({
      status: 'purged',
      mode: 'files',
      zoneId: 'zone_1',
      purgedCount: 65,
      batches: 3,
    })
    expect(fetcher).toHaveBeenCalledTimes(4)
    expect(JSON.parse(fetcher.mock.calls[1]?.[1].body ?? '{}').files).toHaveLength(30)
    expect(JSON.parse(fetcher.mock.calls[2]?.[1].body ?? '{}').files).toHaveLength(30)
    expect(JSON.parse(fetcher.mock.calls[3]?.[1].body ?? '{}').files).toHaveLength(5)
  })

  it('supports purge_everything and isolates upstream errors without leaking the token', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const secretToken = 'super-secret-cf-token'
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(true, 200, { success: true, result: { id: 'zone_explicit' } }))
      .mockRejectedValueOnce(new Error(`failed with ${secretToken}`)) as unknown as CloudflareFetcher & ReturnType<typeof vi.fn>

    const ok = await purgeCloudflareCache(
      { purgeEverything: true },
      { apiToken: secretToken, zoneId: 'zone_explicit', siteUrl: 'https://ozero.com' },
      fetcher,
    )
    expect(ok).toEqual({
      status: 'purged',
      mode: 'everything',
      zoneId: 'zone_explicit',
      batches: 1,
    })
    expect(JSON.parse(fetcher.mock.calls[0]?.[1].body ?? '{}')).toEqual({ purge_everything: true })

    const failed = await purgeCloudflareCache(
      { purgeEverything: true },
      { apiToken: secretToken, zoneId: 'zone_explicit', siteUrl: 'https://ozero.com' },
      fetcher,
    )
    expect(failed.status).toBe('failed')
    expect(failed.error).not.toContain(secretToken)
    expect(failed.error).toContain('[REDACTED]')
    errorSpy.mockRestore()
  })
})
