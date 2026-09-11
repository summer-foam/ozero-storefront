import { createHmac, timingSafeEqual, createHash } from 'node:crypto'
import { mkdir, readFile, open, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { CustomerAuthError } from '../shopify/customer-auth'
import { orderLock } from './ledger'

export function verifyOrderWebhook(raw: Buffer, signature: string | undefined, secret: string) {
  if (!secret || !signature || !/^[A-Za-z0-9+/]{43}=$/.test(signature)) throw new CustomerAuthError(401, 'Invalid webhook signature.')
  const expected = createHmac('sha256', secret).update(raw).digest(), received = Buffer.from(signature, 'base64')
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) throw new CustomerAuthError(401, 'Invalid webhook signature.')
}
export async function processOrderWebhook(input: { directory: string; eventId: string; topic: string; raw: Buffer; reconcile: (orderId: string) => Promise<void>; resolveReturnOrder?: (returnId: string) => Promise<string | null> }) {
  if (!/^[A-Za-z0-9_-]{16,100}$/.test(input.eventId)) throw new CustomerAuthError(400, 'Invalid webhook event ID.')
  if (!['orders/updated', 'orders/cancelled', 'orders/paid', 'refunds/create', 'returns/approve', 'returns/decline', 'returns/close', 'returns/update', 'fulfillments/update', 'fulfillments/create'].includes(input.topic)) throw new CustomerAuthError(400, 'Unsupported webhook topic.')
  const hash = createHash('sha256').update(`${input.topic}:${input.eventId}`).digest('hex')
  return orderLock(`webhook:${hash}`, async () => {
    const base = join(input.directory, 'webhooks'), path = join(base, `${hash}.json`)
    try { if (JSON.parse(await readFile(path, 'utf8')).done) return { ok: true, duplicate: true } } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
    // Shopify REST webhook IDs can exceed JS's safe integer range; preserve their decimal text.
    const body = JSON.parse(input.raw.toString('utf8').replace(/("(?:id|order_id)"\s*:\s*)(\d+)(?=\s*[,}])/g, '$1"$2"')) as Record<string, unknown>
    const nestedOrder = body.order as { id?: string; admin_graphql_api_id?: string } | undefined
    const identifier = input.topic.startsWith('orders/') ? body.admin_graphql_api_id || body.id : body.order_id || nestedOrder?.admin_graphql_api_id || nestedOrder?.id
    let orderId = typeof identifier === 'string' && /^gid:\/\/shopify\/Order\/\d+$/.test(identifier) ? identifier : /^\d+$/.test(String(identifier)) ? `gid://shopify/Order/${identifier}` : null
    if (!orderId && input.topic.startsWith('returns/') && typeof body.admin_graphql_api_id === 'string' && /^gid:\/\/shopify\/Return\/\d+$/.test(body.admin_graphql_api_id)) orderId = await input.resolveReturnOrder?.(body.admin_graphql_api_id) || null
    if (!orderId) throw new CustomerAuthError(400, 'Webhook does not contain a valid order ID.')
    // Events are signals only. Re-read Shopify; payload order and money fields never update the ledger.
    await input.reconcile(orderId)
    await mkdir(base, { recursive: true, mode: 0o700 })
    const temporary = `${path}.tmp`, handle = await open(temporary, 'w', 0o600)
    try { await handle.writeFile(JSON.stringify({ done: true, processedAt: new Date().toISOString() })); await handle.sync() } finally { await handle.close() }
    await rename(temporary, path)
    return { ok: true, duplicate: false }
  })
}
