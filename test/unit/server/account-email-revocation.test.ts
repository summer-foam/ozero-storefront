import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmailStore } from '../../../server/utils/account-email/storage'
import { createEmailRevocations } from '../../../server/utils/account-email/revocation'

let dir: string
const customerId = 'gid://shopify/Customer/7'
const store = () => createEmailStore(dir, 'unit-test-revocation-secret-at-least-thirty-two')
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'ozero-revocation-')) })
afterEach(async () => { await rm(dir, { recursive: true, force: true }) })
describe('durable email session revocation', () => {
  it('rejects old and legacy sessions across restart while accepting a new sign-in', async () => {
    await createEmailRevocations(store()).markCustomerSessionsRevoked(customerId, 1000)
    const revocations = createEmailRevocations(store())
    expect(await revocations.isCustomerSessionRevoked({ user: { id: customerId }, issuedAt: 1000 })).toBe(true)
    expect(await revocations.isCustomerSessionRevoked({ user: { id: customerId } })).toBe(true)
    expect(await revocations.isCustomerSessionRevoked({ user: { id: customerId }, issuedAt: 1001 })).toBe(false)
    expect(await revocations.isCustomerSessionRevoked({ user: { id: 'gid://shopify/Customer/8' }, issuedAt: 0 })).toBe(false)
  })
  it('never reduces revocation time when a late retry arrives', async () => {
    await createEmailRevocations(store()).markCustomerSessionsRevoked(customerId, 2000)
    await createEmailRevocations(store()).markCustomerSessionsRevoked(customerId, 1000)
    expect(await createEmailRevocations(store()).isCustomerSessionRevoked({ user: { id: customerId }, issuedAt: 1500 })).toBe(true)
  })
  it('honors a confirmed update after a crash before the standalone marker write', async () => {
    await store().write(`challenge:${customerId}`, { challenge: { state: 'confirmed', confirmedAt: 2000 } })
    expect(await createEmailRevocations(store()).isCustomerSessionRevoked({ user: { id: customerId }, issuedAt: 1500 })).toBe(true)
  })
  it('reconciles a crash after Shopify applied the write but before a confirmation journal write', async () => {
    await store().write(`challenge:${customerId}`, { challenge: { state: 'updating', newEmail: 'new@example.com' } })
    const revocations = createEmailRevocations(store(), async id => { expect(id).toBe(customerId); return 'new@example.com' }, () => 2000)
    expect(await revocations.isCustomerSessionRevoked({ user: { id: customerId }, issuedAt: 1500 })).toBe(true)
    expect(await createEmailRevocations(store()).isCustomerSessionRevoked({ user: { id: customerId }, issuedAt: 1500 })).toBe(true)
  })
})
