import type { RawSpecsResponse } from '~~/services/adapters/spec.adapter'
import specsFixture from '~~/services/mocks/specs.fixture.json'

export async function getSpecs(): Promise<RawSpecsResponse> {
  const config = useRuntimeConfig()
  // TODO: remove the mock short-circuit once the backend is verified live
  // (set NUXT_PUBLIC_USE_MOCK=false to use the real endpoint).
  if (config.public.useMock) return specsFixture as unknown as RawSpecsResponse
  return createApiClient()('/Specifications/GetSpecs') as unknown as Promise<RawSpecsResponse>
}
