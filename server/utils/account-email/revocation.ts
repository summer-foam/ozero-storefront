import { accountEmailStore } from './config'
import type { EmailStore } from './storage'
import { useRuntimeConfig } from 'nitropack/runtime'
import { createShopifyAdminClient } from '../shopify/admin'
import { createEmailCustomerGateway } from './customer'

interface RevocableSession { user: { id: string }; issuedAt?: number }

interface RevocationJournal { challenge?: { state: string; newEmail?: string; confirmedAt?: number } }

export function createEmailRevocations(store: EmailStore, readEmail?: (customerId: string) => Promise<string>, now = Date.now) {
  return {
    async markCustomerSessionsRevoked(customerId: string, at = Date.now()) {
      await store.lock(`revocation:${customerId}`, async () => {
        const previous = await store.read<{ revokedAt: number }>(`revocation:${customerId}`)
        await store.write(`revocation:${customerId}`, { revokedAt: Math.max(previous?.revokedAt || 0, at) })
      })
    },
    async isCustomerSessionRevoked(session: RevocableSession): Promise<boolean> {
      const [marker, initial] = await Promise.all([
        store.read<{ revokedAt: number }>(`revocation:${session.user.id}`),
        store.read<RevocationJournal>(`challenge:${session.user.id}`),
      ])
      let record = initial
      if (readEmail && record?.challenge && ['updating', 'uncertain'].includes(record.challenge.state)) {
        // After a process crash, a successful Shopify write can precede local confirmation.
        // Use the same lock as verification so a live mutation completes before reconciliation.
        record = await store.lock(`challenge:${session.user.id}`, async () => {
          const latest = await store.read<RevocationJournal>(`challenge:${session.user.id}`)
          const challenge = latest?.challenge
          if (challenge && ['updating', 'uncertain'].includes(challenge.state)
            && (await readEmail(session.user.id)).trim().toLowerCase() === challenge.newEmail) {
            challenge.state = 'confirmed'; challenge.confirmedAt ??= now()
            await store.write(`challenge:${session.user.id}`, latest)
          }
          return latest
        })
      }
      // Confirmed journal state also revokes, including a crash before the marker is persisted.
      const revokedAt = Math.max(marker?.revokedAt || 0, record?.challenge?.confirmedAt || 0)
      return revokedAt > 0 && (!Number.isFinite(session.issuedAt) || (session.issuedAt || 0) <= revokedAt)
    },
  }
}

export async function markCustomerSessionsRevoked(customerId: string, at = Date.now()) {
  return createEmailRevocations(accountEmailStore()).markCustomerSessionsRevoked(customerId, at)
}

export async function isCustomerSessionRevoked(session: RevocableSession) {
  return createEmailRevocations(accountEmailStore(), customerId =>
    createEmailCustomerGateway(createShopifyAdminClient(useRuntimeConfig().shopify)).readEmail(customerId),
  ).isCustomerSessionRevoked(session)
}
