// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createCheckoutKitSession } from '../../../../services/shopify/checkout-kit'

// The external SDK owns cross-origin messages and the actual browser window.
// Exercise our lifecycle controller with the SDK's public DOM event boundary.
class CheckoutElement extends EventTarget {
  src = 'https://store.myshopify.com/checkouts/cn/fresh'
  open = vi.fn()
  focus = vi.fn()
  close = vi.fn(() => this.dispatchEvent(new Event('close')))
  remove = vi.fn()
  emit(name: string, detail?: unknown) { this.dispatchEvent(new CustomEvent(name, { detail })) }
}
const checkout = { id: 'checkout-1', status: 'completed', order: { id: 'order-1', label: '#1001', permalinkUrl: 'https://store.myshopify.com/orders/1' } }
afterEach(() => vi.useRealTimers())

describe('Checkout Kit lifecycle', () => {
  it('requires a buyer action to open and does not treat closing as completion', async () => {
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    expect(session.state.status).toBe('ready')
    expect(element.open).not.toHaveBeenCalled()
    session.open()
    element.emit('start', { checkout: { ...checkout, status: 'incomplete', order: undefined } })
    expect(session.state.status).toBe('active')
    element.emit('close')
    expect(await session.result).toEqual({ status: 'closed' })
    expect(session.state.receipt).toBeUndefined()
    session.dispose()
  })
  it('closes once on completion, retaining only the order label and a safe status link', async () => {
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    session.open()
    element.emit('complete', { checkout: { ...checkout, buyer: { email: 'private@example.com' } } })
    expect(await session.result).toEqual({ status: 'completed', receipt: { label: '#1001', orderUrl: 'https://store.myshopify.com/orders/1' } })
    expect(element.close).toHaveBeenCalledTimes(1)
    element.emit('complete', { checkout })
    expect(element.close).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(session.state)).not.toContain('private@example.com')
    expect(session.state.status).toBe('completed')
    session.dispose()
  })
  it.each(['javascript:alert(1)', 'https://evil.test/order', 'https://user:pass@store.myshopify.com/orders/1'])('drops an unsafe order link %s', async (permalinkUrl) => {
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    session.open()
    element.emit('complete', { checkout: { ...checkout, order: { ...checkout.order, permalinkUrl } } })
    expect((await session.result).receipt).toEqual({ label: '#1001' })
    session.dispose()
  })
  it('keeps an error session open without leaking diagnostic details', () => {
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    session.open()
    element.emit('error', { error: { code: 'sdk_error', message: 'private failure details' } })
    expect(session.state.status).toBe('error')
    expect(element.close).not.toHaveBeenCalled()
    expect(session.state.receipt).toBeUndefined()
    expect(JSON.stringify(session.state)).not.toContain('private failure details')
    session.dispose()
  })
  it('marks blocked popup attempts as unconfirmed immediately', () => {
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    session.open()
    element.emit('blocked', { code: 'popup_blocked' })
    expect(session.state.status).toBe('unconfirmed')
    expect(session.state.events).toContain('blocked')
    expect(session.state.receipt).toBeUndefined()
    session.dispose()
  })
  it('shows an unconfirmed state when opening is blocked or no lifecycle event arrives', () => {
    vi.useFakeTimers()
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    session.open()
    session.open()
    expect(element.open).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(15000)
    expect(session.state.status).toBe('unconfirmed')
    expect(session.state.receipt).toBeUndefined()
    session.dispose()
  })
  it('rejects malformed completion and ignores events after cancellation', async () => {
    const element = new CheckoutElement()
    const session = createCheckoutKitSession(element)
    session.open()
    element.emit('complete', { checkout: { status: 'incomplete' } })
    expect(session.state.status).not.toBe('completed')
    session.cancel()
    element.emit('complete', { checkout })
    expect(await session.result).toEqual({ status: 'closed' })
    expect(session.state.receipt).toBeUndefined()
    session.dispose()
  })
  it('disposes pending sessions without a success result or late notifications', async () => {
    const element = new CheckoutElement()
    const update = vi.fn()
    const session = createCheckoutKitSession(element, update)
    session.open()
    session.dispose()
    update.mockClear()
    element.emit('complete', { checkout })
    expect(await session.result).toEqual({ status: 'closed' })
    expect(update).not.toHaveBeenCalled()
    expect(element.remove).toHaveBeenCalledTimes(1)
  })
})

it('retains checkout identity for an automatic verified guest lookup', async () => {
  const element = new CheckoutElement()
  const session = createCheckoutKitSession(element)
  element.emit('complete', { checkout: { ...checkout, buyer: { email: ' Buyer@Example.com ', firstName: 'Private' }, order: { ...checkout.order, id: 'gid://shopify/Order/123' } } })
  const receipt = (await session.result).receipt
  expect(receipt).toMatchObject({ guestLookup: { orderNumber: '#1001', orderId: 'gid://shopify/Order/123', email: 'buyer@example.com' } })
  expect(JSON.stringify(receipt)).not.toContain('Private')
  session.dispose()
})

it('normalizes a numeric Shopify order ID without using the confirmation label as the order number', async () => {
  const element = new CheckoutElement()
  const session = createCheckoutKitSession(element)
  element.emit('complete', { checkout: { ...checkout, buyer: { email: 'buyer@example.com' }, order: { ...checkout.order, id: '6375027310727', label: 'CONFIRMATION' } } })
  expect((await session.result).receipt?.guestLookup).toEqual({ orderId: 'gid://shopify/Order/6375027310727', orderNumber: 'CONFIRMATION', email: 'buyer@example.com' })
  session.dispose()
})
