import type { RawSpecsResponse } from '~~/services/adapters/spec.adapter'
import specsFixture from '~~/services/mocks/specs.fixture.json'

export async function getSpecs(): Promise<RawSpecsResponse> {
  return specsFixture as unknown as RawSpecsResponse
}
