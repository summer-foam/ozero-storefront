import { describe, expect, it, vi } from 'vitest'
import { useGuestOrderLookup } from '../../../composables/useGuestOrderLookup'
import type { GuestOrder } from '../../../types/guest-order'

const input = { orderNumber: '#1001', email: 'shopper@example.com' }
const order = { number: '#1001' } as GuestOrder

describe('guest order lookup state', () => {
  it('forwards a verified CAPTCHA token only as request input', async () => {
    const request = vi.fn().mockResolvedValue(order)
    const lookup = useGuestOrderLookup(request)

    await lookup.lookup({ ...input, captchaToken: 'single-use-token' })

    expect(request).toHaveBeenCalledExactlyOnceWith({ ...input, captchaToken: 'single-use-token' })
  })

  it('only publishes the latest response and clears sensitive state during another lookup', async () => {
    let first!: (order: GuestOrder) => void
    const request = vi.fn().mockImplementationOnce(() => new Promise<GuestOrder>(resolve => { first = resolve })).mockResolvedValueOnce({ ...order, number: '#1002' })
    const lookup = useGuestOrderLookup(request)
    const pending = lookup.lookup(input)
    await lookup.lookup({ ...input, orderNumber: '#1002' })
    first(order); await pending
    expect(lookup.order.value?.number).toBe('#1002')
    lookup.clear()
    expect(lookup.order.value).toBeNull()
    expect(lookup.pending.value).toBe(false)
  })
  it('discarded requests cannot resurrect results after inputs change', async () => {
    let finish!: (order: GuestOrder) => void
    const lookup = useGuestOrderLookup(() => new Promise(resolve => { finish = resolve }))
    const pending = lookup.lookup(input); lookup.clear(); finish(order); await pending
    expect(lookup.order.value).toBeNull()
  })
  it.each([[400, 'invalid'], [404, 'notFound'], [429, 'rateLimited'], [403, 'verification'], [502, 'unavailable'], [503, 'unavailable']])('maps HTTP %s without displaying server messages', async (status, expected) => {
    const lookup = useGuestOrderLookup(async () => { throw { status, message: 'sensitive-email' } })
    await lookup.lookup(input)
    expect(lookup.errorCode.value).toBe(expected)
    expect(lookup.order.value).toBeNull()
  })
})
