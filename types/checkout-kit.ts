export type CheckoutKitStatus = 'idle' | 'preparing' | 'ready' | 'opening' | 'active' | 'unconfirmed' | 'error' | 'closed' | 'completed'

/** Client completion acknowledgement only; this is not proof of payment. */
export interface CheckoutKitReceipt { label?: string; orderUrl?: string }
export interface CheckoutKitState {
  status: CheckoutKitStatus
  events: string[]
  receipt?: CheckoutKitReceipt
}
export interface CheckoutKitResult { status: 'closed' | 'completed'; receipt?: CheckoutKitReceipt }
