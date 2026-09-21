import type { ShipmentQueryContext } from '../seventeen-track/context'

export type TrackingStatus = 'CONFIRMED' | 'IN_TRANSIT' | 'OUT_FOR_DELIVERY' | 'READY_FOR_PICKUP' | 'ATTEMPTED_DELIVERY' | 'DELIVERED'
export interface Observation { number: string; carrier: number; status: TrackingStatus; happenedAt: string }
export interface TrackingSignal { number: string; carrier: number }
export interface TrackingEvent { status: TrackingStatus; happenedAt: string; message: string }
export interface TrackingJob {
  kind: 'job'; id: string; fulfillmentId: string; dueAt: number; createdAt: number; updatedAt: number; attempts: number
  bindings: TrackingSignal[]; terminal?: boolean; problem?: string; wake?: number; trackingKey?: string
  lastEvent?: TrackingEvent
  intent?: { event: TrackingEvent; trackingKey: string; uncertain: boolean }
}
export interface SignalRecord extends TrackingSignal { kind: 'signal'; id: string; createdAt: number; dueAt: number }
export interface DiscoveryRecord { kind: 'discovery'; id: string; dueAt: number; since: string; cursor: string | null; startedAt: string }
export type SyncRecord = TrackingJob | SignalRecord | DiscoveryRecord
export interface TrackingStore {
  get<T extends SyncRecord = SyncRecord>(id: string): Promise<T | null>
  put(record: SyncRecord): Promise<void>
  list<T extends SyncRecord = SyncRecord>(kind: SyncRecord['kind']): Promise<T[]>
  remove(id: string): Promise<void>
  update(id: string, update: (record: SyncRecord | null) => SyncRecord): Promise<void>
}
export interface FulfillmentSnapshot {
  id: string; createdAt: string; status: string; orderCancelled: boolean; displayStatus: string | null
  tracking: { number: string; company: string }[]; context: ShipmentQueryContext
  latestEvent: { status: string; happenedAt: string } | null
}
export interface TrackingGateway {
  fulfillment(id: string): Promise<FulfillmentSnapshot | null>
  hasEvent(id: string, message: string): Promise<boolean>
  writeEvent(id: string, event: TrackingEvent): Promise<void>
  discover(since: string, cursor: string | null): Promise<{ ids: string[]; cursor: string | null }>
}
/** A definite rejection is safe to retry; transport failures may have been accepted. */
export class TrackingWriteRejected extends Error {}
