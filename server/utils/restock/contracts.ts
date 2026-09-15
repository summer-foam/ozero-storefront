import type { RestockSubscription, RestockSubscribeInput } from '~~/types/restock'

export interface SubscriptionRecord extends RestockSubscription {
  kind: 'subscription'
  customerId: string
  generation: string
  inventoryItemId: string
}
export interface RestockMessage {
  from?: string
  to: string; subject: string; text: string; html: string; idempotencyKey: string
}
export interface DeliveryRecord {
  kind: 'delivery'; id: string; subscriptionId: string; generation: string; customerId: string
  status: 'prepared' | 'sending' | 'accepted' | 'delivered' | 'failed' | 'uncertain' | 'cancelled' | 'bounced' | 'complained'
  message: RestockMessage
  firstAttemptAt: number | null; attempts: number; nextAttemptAt: number | null
  providerId: string | null; updatedAt: number; receiptAt?: number
}
export interface EventRecord {
  kind: 'event'; id: string; status: 'pending' | 'done'; topic: string
  inventoryItemId?: string; productId?: string
  customerId?: string
  providerId?: string; deliveryId?: string; receiptType?: string; receiptAt?: number
  createdAt: number; dueAt: number
}
export type RestockRecord = SubscriptionRecord | DeliveryRecord | EventRecord
export interface RestockFilter {
  kind: RestockRecord['kind']; customerId?: string; variantId?: string; inventoryItemId?: string
  productId?: string; status?: string; providerId?: string
}
export interface RestockStore {
  get<T extends RestockRecord>(id: string): Promise<T | null>
  put(record: RestockRecord): Promise<void>
  list<T extends RestockRecord>(filter: RestockFilter): Promise<T[]>
}
export interface RestockVariant {
  variantId: string; productId: string; inventoryItemId: string; title: string; variantTitle: string
  image: string; productUrl: string; available: boolean; inStock: boolean; tracked: boolean
}
export interface RestockGateway {
  variant(variantId: string, country: string, locale: string): Promise<RestockVariant | null>
  customerEmail(customerId: string): Promise<string | null>
}
export interface RestockMail {
  from?: string
  send(message: RestockMessage, deliveryId: string): Promise<{ id: string }>
}
export interface RestockService {
  subscribe(customerId: string, input: RestockSubscribeInput): Promise<RestockSubscription>
  list(customerId: string): Promise<RestockSubscription[]>
  cancel(customerId: string, id: string): Promise<void>
  reconcile(filter?: { inventoryItemId?: string; productId?: string }): Promise<void>
  retry(deliveryId: string): Promise<void>
  receipt(event: EventRecord): Promise<void>
}
