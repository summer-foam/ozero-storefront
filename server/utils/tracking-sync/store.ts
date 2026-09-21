import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { mkdir, open, readFile, readdir, rename, unlink } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { SyncRecord, TrackingStore } from './contracts'

const locks = new Map<string, Promise<unknown>>()
async function locked<T>(key: string, work: () => Promise<T>): Promise<T> {
  const pending = (locks.get(key) || Promise.resolve()).catch(() => {}).then(work)
  locks.set(key, pending)
  try { return await pending } finally { if (locks.get(key) === pending) locks.delete(key) }
}

export function createTrackingSyncStore(directory: string, secret: string): TrackingStore {
  if (!directory || secret.length < 32) throw new Error('Invalid tracking storage configuration')
  const root = resolve(directory), key = createHash('sha256').update(secret).digest()
  const pathFor = (id: string) => join(root, `${createHash('sha256').update(id).digest('hex')}.json`)
  async function read(path: string): Promise<SyncRecord | null> {
    let content: string
    try { content = await readFile(path, 'utf8') } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
    const bytes = Buffer.from(content, 'base64'), decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
    decipher.setAuthTag(bytes.subarray(12, 28))
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()) as SyncRecord
  }
  async function save(record: SyncRecord) {
    await mkdir(root, { recursive: true, mode: 0o700 })
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv)
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(record)), cipher.final()])
    const path = pathFor(record.id), temporary = `${path}.${randomBytes(8).toString('hex')}.tmp`
    const handle = await open(temporary, 'wx', 0o600)
    try { await handle.writeFile(Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64')); await handle.sync() } finally { await handle.close() }
    await rename(temporary, path)
    // Directory fsync makes the rename durable on the production Linux filesystem.
    if (process.platform !== 'win32') { const dir = await open(root, 'r'); try { await dir.sync() } finally { await dir.close() } }
  }
  return {
    async get<T extends SyncRecord>(id: string) { return await read(pathFor(id)) as T | null },
    put: record => locked(pathFor(record.id), () => save(record)),
    update: (id, update) => locked(pathFor(id), async () => { const record = update(await read(pathFor(id))); if (record.id !== id) throw new Error('Record ID mismatch'); await save(record) }),
    remove: id => locked(pathFor(id), async () => { try { await unlink(pathFor(id)) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error } }),
    async list<T extends SyncRecord>(kind: SyncRecord['kind']) {
      await mkdir(root, { recursive: true, mode: 0o700 })
      const rows: T[] = []
      for (const name of await readdir(root)) {
        if (!/^[a-f0-9]{64}\.json$/.test(name)) continue
        const row = await read(join(root, name))
        if (row?.kind === kind) rows.push(row as T)
      }
      return rows
    },
  }
}
