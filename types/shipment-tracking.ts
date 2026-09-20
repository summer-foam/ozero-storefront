export type ShipmentStatus = 'Unknown' | 'NotFound' | 'InfoReceived' | 'InTransit' | 'Expired' | 'AvailableForPickup' | 'OutForDelivery' | 'DeliveryFailure' | 'Delivered' | 'Exception'
export interface ShipmentEvent {
  occurredAt: string | null
  rawTime: string
  description: string
  translation: { language: string; description: string } | null
  location: string
  carrier: string
}
export interface ShipmentTimeline {
  state: 'ready' | 'pending' | 'unavailable' | 'needs_info'
  status: ShipmentStatus
  carrierCode: number | null
  updatedAt: string | null
  events: ShipmentEvent[]
}
export interface ShipmentTracking {
  company: string
  number: string
  url: string
  timeline?: ShipmentTimeline
}
