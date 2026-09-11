import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, readdir, open } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import type { OrderRequest } from '~~/types/customer-order'
import { CustomerAuthError } from '../shopify/customer-auth'

export interface OrderRecord extends OrderRequest {
  customerId: string
  fingerprint: string
  baselineReturnIds?: string[]
  nativeRefundId?: string
  jobId?: string
  decisionReason?: string
  requiresRefund?: boolean
  merchantApproved?: boolean
}
const locks = new Map<string, Promise<unknown>>()
export async function orderLock<T>(key: string, work: () => Promise<T>): Promise<T> {
  const next = (locks.get(key) || Promise.resolve()).catch(() => {}).then(work)
  locks.set(key, next)
  try { return await next } finally { if (locks.get(key) === next) locks.delete(key) }
}
export function createOrderLedger(directory: string, secret: string) {
  if (!directory || secret.length < 32) throw new CustomerAuthError(503, 'Order requests are not configured.')
  const base = resolve(directory)
  const key = createHash('sha256').update(secret).digest()
  const filename = (id: string) => join(base, `${createHash('sha256').update(id).digest('hex')}.json`)
  async function write(record: OrderRecord) {
    await mkdir(base, { recursive: true, mode: 0o700 })
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(record)), cipher.final()])
    const value = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')
    const path = filename(record.id), temporary = `${path}.${randomBytes(12).toString('hex')}.tmp`
    const handle = await open(temporary, 'wx', 0o600)
    try { await handle.writeFile(value); await handle.sync() } finally { await handle.close() }
    await rename(temporary, path)
  }
  async function readPath(path: string): Promise<OrderRecord | null> {
    let raw: string
    try { raw = await readFile(path, 'utf8') } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
    // Corruption fails closed; never reinterpret an unreadable ledger as a new intent.
    const bytes = Buffer.from(raw, 'base64'), decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
    decipher.setAuthTag(bytes.subarray(12, 28))
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()) as OrderRecord
  }
  return {
    write,
    read: (id: string) => readPath(filename(id)),
    async list(customerId?: string, orderId?: string) {
      await mkdir(base, { recursive: true, mode: 0o700 })
      const records: OrderRecord[] = []
      for (const name of await readdir(base)) {
        if (!/^[a-f0-9]{64}\.json$/.test(name)) continue
        const record = await readPath(join(base, name))
        if (record && (!customerId || record.customerId === customerId) && (!orderId || record.orderId === orderId)) records.push(record)
      }
      return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },
  }
}
export type OrderLedger = ReturnType<typeof createOrderLedger>
export function publicOrderRequest(record: OrderRecord): OrderRequest {
  return { id: record.id, orderId: record.orderId, action: record.action, status: record.status, payload: record.payload, createdAt: record.createdAt, updatedAt: record.updatedAt, message: record.message, nativeReturnId: record.nativeReturnId, adminUrl: record.adminUrl }
}
