import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { mkdir, open, readFile, rename } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { CustomerAuthError } from '../shopify/customer-auth'

const locks = new Map<string, Promise<unknown>>()
export interface EmailStore {
  read<T>(id: string): Promise<T | null>
  write<T>(id: string, data: T): Promise<void>
  lock<T>(id: string, work: () => Promise<T>): Promise<T>
}

/** One Node worker per persistent directory, matching customer sessions. Never reset on corruption. */
export function createEmailStore(directory: string, secret: string): EmailStore {
  if (!directory || secret.length < 32) throw new CustomerAuthError(503, 'Account verification storage is not configured.')
  const base = resolve(directory)
  const key = createHash('sha256').update(`account-email:${secret}`).digest()
  const path = (id: string) => join(base, createHash('sha256').update(id).digest('hex') + '.json')
  return {
    async read<T>(id: string): Promise<T | null> {
      try {
        const raw = Buffer.from(await readFile(path(id), 'utf8'), 'base64url')
        const decipher = createDecipheriv('aes-256-gcm', key, raw.subarray(0, 12))
        decipher.setAuthTag(raw.subarray(12, 28))
        return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8')) as T
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw new CustomerAuthError(503, 'Account verification storage is temporarily unavailable.')
      }
    },
    async write<T>(id: string, data: T) {
      await mkdir(base, { recursive: true, mode: 0o700 })
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()])
      const raw = Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url')
      const target = path(id)
      const temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`
      const file = await open(temporary, 'wx', 0o600)
      try { await file.writeFile(raw, 'utf8'); await file.sync() } finally { await file.close() }
      await rename(temporary, target)
    },
    async lock<T>(id: string, work: () => Promise<T>): Promise<T> {
      const lockId = path(id)
      const previous = locks.get(lockId) ?? Promise.resolve()
      const next = previous.catch(() => {}).then(work)
      locks.set(lockId, next)
      try { return await next } finally { if (locks.get(lockId) === next) locks.delete(lockId) }
    },
  }
}
