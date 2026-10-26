import { describe, expect, it, vi } from 'vitest'
import { createTrackingSyncErrorReporter } from '../../../server/utils/tracking-sync/diagnostics'
import { NewsletterServiceError, ShopifyAdminRequestRejected } from '../../../server/utils/shopify/admin'

describe('tracking sync diagnostics', () => {
  it('reports each failure category separately without exposing upstream data', () => {
    const warn = vi.fn(), report = createTrackingSyncErrorReporter(warn)
    report(new ShopifyAdminRequestRejected('authentication'), 'discovery')
    for (let n = 0; n < 10; n++) report(new NewsletterServiceError('throttled'), 'job')
    report(Object.assign(new Error('secret /private/customer@example.com'), { code: 'EACCES' }), 'scheduler')
    report(new Error('secret upstream payload'), 'job')
    report(undefined, 'reconciliation')
    expect(warn).toHaveBeenCalledTimes(6)
    const logs = warn.mock.calls.flat().join('\n')
    expect(logs).toContain('stage=discovery reason=shopify_authentication failures=1')
    expect(logs).toContain('stage=job reason=shopify_throttled failures=10')
    expect(logs).toContain('stage=scheduler reason=storage_eacces')
    expect(logs).toContain('reason=uncertain_write')
    expect(logs).not.toMatch(/secret|private|customer@|payload/)
  })
})
