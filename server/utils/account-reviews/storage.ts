import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { ReviewSubmissionRecord, ReviewSubmissionStore } from './contracts'

const locks = new Map<string, Promise<unknown>>()

export function createReviewSubmissionStore(directory: string, secret: string): ReviewSubmissionStore {
  if (!directory || secret.length < 32) throw new CustomerAuthError(503, 'Review submission storage is not configured.')
  const base = resolve(directory)
  const key = createHash('sha256').update(`account-reviews:${secret}`).digest()
  const filename = (id: string) => join(base, createHmac('sha256', key).update(`file:${id}`).digest('hex') + '.json')
  const encode = (record: ReviewSubmissionRecord) => {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(record), 'utf8'), cipher.final()])
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url')
  }
  const decode = (raw: string): ReviewSubmissionRecord => {
    const value = Buffer.from(raw, 'base64url')
    const decipher = createDecipheriv('aes-256-gcm', key, value.subarray(0, 12))
    decipher.setAuthTag(value.subarray(12, 28))
    return JSON.parse(Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString('utf8')) as ReviewSubmissionRecord
  }
  async function atomicWrite(target: string, raw: string) {
    await mkdir(base, { recursive: true, mode: 0o700 })
    const temporary = `${target}.${randomBytes(8).toString('hex')}.tmp`
    const file = await open(temporary, 'wx', 0o600)
    try { await file.writeFile(raw, 'utf8'); await file.sync() } finally { await file.close() }
    await rename(temporary, target)
  }
  return {
    digest(value) { return createHmac('sha256', key).update(`value:${value}`).digest('base64url') },
    async read(id) {
      try { return decode(await readFile(filename(id), 'utf8')) } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
        throw new CustomerAuthError(503, 'Review submission storage is temporarily unavailable.')
      }
    },
    async claim(id, record) {
      await mkdir(base, { recursive: true, mode: 0o700 })
      try {
        const file = await open(filename(id), 'wx', 0o600)
        try { await file.writeFile(encode(record), 'utf8'); await file.sync() } finally { await file.close() }
        return true
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EEXIST') return false
        throw new CustomerAuthError(503, 'Review submission storage is temporarily unavailable.')
      }
    },
    async write(id, record) { await atomicWrite(filename(id), encode(record)) },
    async remove(id) {
      try { await unlink(filename(id)) } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new CustomerAuthError(503, 'Review submission storage is temporarily unavailable.')
      }
    },
    async lock<T>(id: string, work: () => Promise<T>): Promise<T> {
      const lockId = filename(id)
      const previous = locks.get(lockId) ?? Promise.resolve()
      const next = previous.catch(() => {}).then(work)
      locks.set(lockId, next)
      try { return await next } finally { if (locks.get(lockId) === next) locks.delete(lockId) }
    },
  }
}
