import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmailChangeService } from '../../../server/utils/account-email/service'
import { createEmailStore } from '../../../server/utils/account-email/storage'
import type { AccountMailMessage } from '../../../server/utils/account-mail/transport'

let dir: string
let time: number
let sent: AccountMailMessage[]
let email: string
let mode: 'ok' | 'lost' | 'unknown' | 'reject'
let writes: string[]
let revoked: string[]
let failMail: boolean
const session = { user: { id: 'gid://shopify/Customer/7', email: 'old@example.com' }, sessionKey: 'session-7' }
const secret = 'unit-test-email-secret-never-use-in-production'
const build = () => createEmailChangeService({
  store: createEmailStore(dir, secret), secret, now: () => time,
  mail: { send: async (message) => { if (failMail) throw new Error('secret provider detail'); sent.push(message) } },
  customers: {
    readEmail: async () => email,
    updateEmail: async (id, next) => {
      writes.push(id)
      if (mode === 'reject') return { ok: false as const }
      if (mode !== 'unknown') email = next
      if (mode === 'unknown' || mode === 'lost') throw new Error('token secret timeout')
      return { ok: true as const }
    },
  },
  revoke: async id => { revoked.push(id) },
})
const codes = () => ({ oldCode: sent[0]!.text.match(/\b\d{6}\b/)![0], newCode: sent[1]!.text.match(/\b\d{6}\b/)![0] })
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'ozero-email-')); time = Date.now(); sent = []; writes = []; revoked = []; email = 'old@example.com'; mode = 'ok'; failMail = false })
afterEach(async () => { await rm(dir, { recursive: true, force: true }); vi.restoreAllMocks() })

describe('durable customer email verification', () => {
  it('preserves Korean for both verification and change notices across restart', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com', locale: 'ko' })
    expect(sent[0]!.subject).toBe('OZERO 이메일 주소 변경 인증 코드')
    expect(sent[0]!.text).toContain('현재 이메일')
    expect(sent[1]!.text).toContain('새 이메일')
    await build().verify(session, { requestId: start.requestId, ...codes() })
    expect(sent.slice(2).map(mail => mail.subject)).toEqual(['OZERO 이메일 주소가 변경되었습니다', 'OZERO 이메일 주소가 변경되었습니다'])
  })
  it('requires both codes, binds the customer ID and consumes the request once across restart', async () => {
    const start = await build().start(session, { newEmail: 'New@Example.com', locale: 'ja' })
    expect(sent.map(m => m.to)).toEqual(['old@example.com', 'new@example.com'])
    expect(JSON.stringify(start)).not.toContain(codes().oldCode)
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).resolves.toEqual({ ok: true, requiresLogin: true })
    expect(email).toBe('new@example.com'); expect(writes).toEqual([session.user.id]); expect(revoked).toEqual([session.user.id])
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).rejects.toMatchObject({ statusCode: 409 })
    expect(writes).toHaveLength(1)
  })
  it('rejects a wrong customer or session before any update', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com' })
    for (const other of [{ ...session, sessionKey: 'other' }, { ...session, user: { ...session.user, id: 'gid://shopify/Customer/8' } }]) {
      await expect(build().verify(other, { requestId: start.requestId, ...codes() })).rejects.toMatchObject({ statusCode: 400 })
    }
    expect(writes).toEqual([])
  })
  it('persists five-attempt lockout and rejects otherwise valid codes after exhaustion', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com' })
    for (let i = 0; i < 5; i++) await expect(build().verify(session, { requestId: start.requestId, oldCode: 'bad', newCode: 'bad' })).rejects.toMatchObject({ statusCode: 400 })
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).rejects.toMatchObject({ statusCode: 400 })
    expect(writes).toEqual([])
  })
  it('expires codes after ten minutes', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com' }); time += 600_001
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).rejects.toMatchObject({ statusCode: 400 }); expect(writes).toEqual([])
  })
  it('enforces persisted cooldown across target changes and caps hourly sends', async () => {
    await build().start(session, { newEmail: 'new@example.com' })
    await expect(build().start(session, { newEmail: 'other@example.com' })).rejects.toMatchObject({ statusCode: 429 })
    for (let i = 0; i < 4; i++) { time += 60_001; await build().start(session, { newEmail: 'new@example.com' }) }
    time += 60_001
    await expect(build().start(session, { newEmail: 'new@example.com' })).rejects.toMatchObject({ statusCode: 429 })
  })
  it('keeps delivery failures safe and counted in the resend limit', async () => {
    failMail = true
    await expect(build().start(session, { newEmail: 'new@example.com' })).rejects.toThrow('Verification email could not be delivered. Please retry later.')
    await expect(build().start(session, { newEmail: 'new@example.com' })).rejects.toMatchObject({ statusCode: 429 }); expect(writes).toEqual([])
  })
  it('reconciles a lost mutation response and revokes sessions once confirmed', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com' }); mode = 'lost'
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).resolves.toMatchObject({ ok: true })
    expect(writes).toHaveLength(1); expect(revoked).toHaveLength(1)
  })
  it('never resends an uncertain update, even after restart and code expiry', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com' }); mode = 'unknown'
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).rejects.toMatchObject({ statusCode: 409 })
    time += 700_000
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).rejects.toMatchObject({ statusCode: 409 })
    await expect(build().start(session, { newEmail: 'another@example.com' })).rejects.toMatchObject({ statusCode: 409 })
    expect(writes).toHaveLength(1); expect(revoked).toEqual([])
    email = 'new@example.com'
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).resolves.toMatchObject({ ok: true }); expect(writes).toHaveLength(1)
  })
  it('serializes concurrent verifications to a single mutation', async () => {
    const service = build(); const start = await service.start(session, { newEmail: 'new@example.com' })
    const results = await Promise.allSettled([service.verify(session, { requestId: start.requestId, ...codes() }), build().verify(session, { requestId: start.requestId, ...codes() })])
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1); expect(writes).toHaveLength(1)
  })
  it('does not roll back the email when final notification fails', async () => {
    const start = await build().start(session, { newEmail: 'new@example.com' }); failMail = true
    await expect(build().verify(session, { requestId: start.requestId, ...codes() })).resolves.toMatchObject({ ok: true }); expect(email).toBe('new@example.com')
  })
  it('stores no raw OTPs, email addresses or session identifiers on disk', async () => {
    await build().start(session, { newEmail: 'new@example.com' })
    for (const filename of await readdir(dir)) { const raw = await readFile(join(dir, filename), 'utf8'); for (const value of [codes().oldCode, codes().newCode, session.sessionKey, email]) expect(raw).not.toContain(value) }
  })
  it('rejects same email, injection, malformed input and stale identity', async () => {
    for (const newEmail of ['old@example.com', 'bad', 'new@example.com\r\nBcc:attacker@example.com']) await expect(build().start(session, { newEmail })).rejects.toMatchObject({ statusCode: 400 })
    email = 'changed-elsewhere@example.com'
    await expect(build().start(session, { newEmail: 'new@example.com' })).rejects.toMatchObject({ statusCode: 409 }); expect(sent).toEqual([])
  })
})
