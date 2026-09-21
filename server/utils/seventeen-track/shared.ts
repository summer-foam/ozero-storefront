import { createSeventeenTrackClient } from './client'
let currentKey = ''
let client: ReturnType<typeof createSeventeenTrackClient> | undefined
/** Storefront reads and background synchronization share one provider rate gate. */
export function sharedSeventeenTrackClient(apiKey: string) {
  if (!client || currentKey !== apiKey) { client = createSeventeenTrackClient(apiKey); currentKey = apiKey }
  return client
}
