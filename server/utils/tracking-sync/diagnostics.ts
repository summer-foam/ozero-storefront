import { NewsletterConfigurationError, NewsletterServiceError } from '../shopify/admin'

export type TrackingSyncStage = 'discovery' | 'job' | 'reconciliation' | 'scheduler'
export type TrackingSyncErrorHandler = (error: unknown, stage: TrackingSyncStage) => void

/** Never log upstream messages, payloads, file paths or shipment identifiers. */
export function createTrackingSyncErrorReporter(warn: (message: string) => void = console.warn): TrackingSyncErrorHandler {
  const counts = new Map<string, number>()
  return (error, stage) => {
    let reason: string = 'unexpected_error'
    if (stage === 'reconciliation') reason = 'uncertain_write'
    else if (error instanceof NewsletterConfigurationError) reason = 'shopify_configuration'
    else if (error instanceof NewsletterServiceError) reason = `shopify_${error.reason}`
    else if (error instanceof Error && error.message === 'Tracking service unavailable') reason = 'tracking_provider_unavailable'
    else if (error && typeof error === 'object' && 'code' in error && ['EACCES', 'EPERM', 'ENOSPC', 'ENOENT', 'EIO'].includes(String(error.code))) reason = `storage_${String(error.code).toLowerCase()}`
    const key = `${stage}:${reason}`, failures = (counts.get(key) || 0) + 1
    counts.set(key, failures)
    if (failures === 1 || failures % 10 === 0) warn(`[tracking-sync] stage=${stage} reason=${reason} failures=${failures}; background work needs attention.`)
  }
}
