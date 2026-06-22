import type { AccessLogDto } from '~~/types/analytics'

/**
 * Build a fire-and-forget access-logger bound to an API client.
 * Call this once inside Nuxt context (a plugin) so `createApiClient()` reads
 * runtime config there; the returned function can then run from any callback.
 *
 * Path casing copied verbatim from the backend: POST /accessLog/SaveAccessLog.
 * TODO: verify whether a Bearer token is required for guests on the live API
 * (the Apifox "Bearer required" flag is a folder-wide default hint).
 */
export function createAccessLogger(): (dto: AccessLogDto) => Promise<void> {
  const client = createApiClient()
  return (dto: AccessLogDto): Promise<void> =>
    client('/accessLog/SaveAccessLog', {
      method: 'POST',
      body: dto,
    }) as unknown as Promise<void>
}
