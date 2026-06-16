import type { RawBroadcast } from '~~/services/adapters/announcement.adapter'
import announcementsFixture from '~~/services/mocks/announcements.fixture.json'

export async function getBroadcasts(): Promise<RawBroadcast[]> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=true to use the real endpoint).
  if (config.public.useMock) return announcementsFixture as unknown as RawBroadcast[]
  // TODO: GetBroadcasts is flagged Bearer-required in Apifox, but Home endpoints
  // verify anonymous live (docs/api-availability.md). Add token injection if it 401s.
  return createApiClient()('/Home/GetBroadcasts') as unknown as Promise<RawBroadcast[]>
}
