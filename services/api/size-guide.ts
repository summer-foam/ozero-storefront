import type { SizeGuideResponse } from '~~/types/size-guide'

export function getSizeGuide(): Promise<SizeGuideResponse> {
  return $fetch<SizeGuideResponse>('/api/shopify/size-guide', { timeout: 15000, retry: 0 })
}
