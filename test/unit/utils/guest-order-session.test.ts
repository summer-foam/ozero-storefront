import { describe, expect, it } from 'vitest'
import { createGuestOrderSession } from '../../../utils/guest-order-session'
import type { GuestOrder } from '../../../types/guest-order'

function storage() {
  const values = new Map<string, string>()
  return { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value) }, removeItem: (key: string) => { values.delete(key) } }
}
const receipt = { label: '#1001', guestLookup: { orderNumber: '#1001', orderId: 'gid://shopify/Order/1', email: 'buyer@example.com' } }
const order = { number: '#1001', items: [], shipments: [], totals: {}, createdAt: '2026-09-20T00:00:00Z' } as unknown as GuestOrder

describe('guest order tab session', () => {
  it('restores the receipt and verified result after recreating page state', () => {
    const tab = storage()
    createGuestOrderSession(tab).saveReceipt(receipt)
    createGuestOrderSession(tab).saveOrder(receipt.guestLookup, order)
    const restored = createGuestOrderSession(tab).read('#1001')
    expect(restored?.receipt).toEqual(receipt)
    expect(restored?.order).toEqual(order)
    expect(createGuestOrderSession(tab).read('#1002')).toBeNull()
    expect(createGuestOrderSession(storage()).read()).toBeNull()
  })
  it('never persists privileged links, CAPTCHA tokens or unrelated results', () => {
    const tab = storage()
    const session = createGuestOrderSession(tab)
    session.saveReceipt({ ...receipt, orderUrl: 'https://shop.example/orders/secret' })
    session.saveOrder({ ...receipt.guestLookup, email: 'other@example.com', captchaToken: 'single-use' }, order)
    expect(session.read()?.order).toBeUndefined()
    expect(JSON.stringify(session.read())).not.toContain('secret')
    expect(JSON.stringify(session.read())).not.toContain('single-use')
  })
  it('replaces the previous order when another checkout completes and clears on request', () => {
    const session = createGuestOrderSession(storage())
    session.saveReceipt(receipt)
    session.saveOrder(receipt.guestLookup, order)
    session.saveReceipt({ label: '#1002' })
    expect(session.read('#1001')).toBeNull()
    expect(session.read()?.order).toBeUndefined()
    session.clear()
    expect(session.read()).toBeNull()
  })
  it('tolerates corrupt or blocked storage without breaking checkout', () => {
    const tab = { getItem: () => '{bad', setItem: () => { throw Error('blocked') }, removeItem: () => { throw Error('blocked') } }
    const session = createGuestOrderSession(tab)
    expect(session.read()).toBeNull()
    expect(() => session.saveReceipt(receipt)).not.toThrow()
    expect(() => session.clear()).not.toThrow()
  })
})
