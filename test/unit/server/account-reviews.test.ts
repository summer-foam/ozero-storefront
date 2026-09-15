import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createAccountReviewService } from '../../../server/utils/account-reviews/service'
import { createReviewSubmissionStore } from '../../../server/utils/account-reviews/storage'

const customerId = 'gid://shopify/Customer/7'
const orderId = 'gid://shopify/Order/8'
const lineItemId = 'gid://shopify/LineItem/9'
const session = { accessToken: 'customer-access', user: { id: customerId } }
const secret = 'unit-test-review-secret-never-use-in-production'
const order = () => ({
  id: orderId, number: '#1008', cancelledAt: null, paymentStatus: 'PAID',
  lines: [
    { id: lineItemId, productId: 'gid://shopify/Product/10', title: 'Gloves', variantTitle: 'Black', image: 'https://cdn.example/gloves.jpg' },
    { id: 'gid://shopify/LineItem/11', productId: null, title: 'Removed', variantTitle: '', image: '' },
  ],
})
let directory: string
let create: ReturnType<typeof vi.fn>
let readOrder: ReturnType<typeof vi.fn>
const input = { orderId, lineItemId, rating: 5, title: ' Warm ', body: ' Very warm ', requestId: 'review-request-0001' }

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'ozero-reviews-'))
  create = vi.fn().mockResolvedValue({ outcome: 'accepted' })
  readOrder = vi.fn().mockResolvedValue(order())
})
afterEach(async () => { await rm(directory, { recursive: true, force: true }); vi.restoreAllMocks() })

function build() {
  return createAccountReviewService({
    store: createReviewSubmissionStore(directory, secret),
    orders: { read: readOrder },
    identity: vi.fn().mockResolvedValue({ email: 'buyer@example.com', name: 'Jane Buyer' }),
    judgeMe: { list: vi.fn(), create },
  })
}

describe('account review eligibility and durable submission', () => {
  it('returns only purchased lines with valid products from an owned paid order', async () => {
    await expect(build().eligible(session, orderId)).resolves.toEqual({
      orderId, orderNumber: '#1008',
      products: [{ lineItemId, productId: 'gid://shopify/Product/10', title: 'Gloves', variantTitle: 'Black', image: 'https://cdn.example/gloves.jpg' }],
    })
    expect(readOrder).toHaveBeenCalledWith('customer-access', customerId, orderId)
  })

  it.each([
    { cancelledAt: '2026-09-01T00:00:00Z', paymentStatus: 'PAID' },
    { cancelledAt: null, paymentStatus: 'AUTHORIZED' },
    { cancelledAt: null, paymentStatus: 'REFUNDED' },
  ])('rejects ineligible order state %# before identity lookup or create', async state => {
    readOrder.mockResolvedValue({ ...order(), ...state })
    await expect(build().submit(session, input)).rejects.toMatchObject({ statusCode: 422 })
    expect(create).not.toHaveBeenCalled()
  })

  it('normalizes validated input and never accepts client identity fields', async () => {
    await expect(build().submit(session, input)).resolves.toEqual({ requestId: input.requestId, outcome: 'accepted' })
    expect(create).toHaveBeenCalledWith({ productId: 'gid://shopify/Product/10', email: 'buyer@example.com', name: 'Jane Buyer', rating: 5, title: 'Warm', body: 'Very warm' })
    for (const invalid of [
      { ...input, email: 'attacker@example.com' },
      { ...input, rating: 0 },
      { ...input, rating: 6 },
      { ...input, title: 'x'.repeat(121) },
      { ...input, body: '' },
      { ...input, body: 'x'.repeat(5001) },
      { ...input, requestId: 'short' },
    ]) await expect(build().submit(session, invalid)).rejects.toMatchObject({ statusCode: 400 })
  })

  it('serializes concurrent duplicates and replays accepted state after restart without another create', async () => {
    let release!: () => void
    create.mockImplementation(() => new Promise(resolve => { release = () => resolve({ outcome: 'accepted' }) }))
    const service = build()
    const first = service.submit(session, input)
    await vi.waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    const second = service.submit(session, input)
    release()
    await expect(Promise.all([first, second])).resolves.toEqual([
      { requestId: input.requestId, outcome: 'accepted' },
      { requestId: input.requestId, outcome: 'accepted' },
    ])
    create.mockClear()
    await expect(build().submit(session, input)).resolves.toEqual({ requestId: input.requestId, outcome: 'accepted' })
    expect(create).not.toHaveBeenCalled()
  })

  it('persists an uncertain outcome and never resends it after restart', async () => {
    create.mockRejectedValue(Object.assign(new Error('timeout'), { uncertain: true }))
    await expect(build().submit(session, input)).resolves.toEqual({ requestId: input.requestId, outcome: 'unknown' })
    create.mockClear()
    await expect(build().submit(session, input)).resolves.toEqual({ requestId: input.requestId, outcome: 'unknown' })
    expect(create).not.toHaveBeenCalled()
  })

  it('returns unknown rather than an unlockable storage error if final persistence fails after sending', async () => {
    const durable = createReviewSubmissionStore(directory, secret)
    create.mockRejectedValue(Object.assign(new Error('timeout'), { uncertain: true }))
    const service = createAccountReviewService({
      store: { ...durable, write: vi.fn().mockRejectedValue(new Error('disk unavailable')) },
      orders: { read: readOrder },
      identity: vi.fn().mockResolvedValue({ email: 'buyer@example.com', name: 'Jane Buyer' }),
      judgeMe: { list: vi.fn(), create },
    })
    await expect(service.submit(session, input)).resolves.toEqual({ requestId: input.requestId, outcome: 'unknown' })
    create.mockClear()
    await expect(build().submit(session, input)).resolves.toEqual({ requestId: input.requestId, outcome: 'unknown' })
    expect(create).not.toHaveBeenCalled()
  })

  it('rejects a reused request ID with changed content and a concurrent duplicate request ID', async () => {
    await build().submit(session, input)
    await expect(build().submit(session, { ...input, body: 'Changed' })).rejects.toMatchObject({ statusCode: 422 })
    await expect(build().submit(session, { ...input, requestId: 'review-request-0002' })).rejects.toMatchObject({ statusCode: 422 })
    expect(create).toHaveBeenCalledTimes(1)
  })

  it('removes accepted or uncertain locally claimed lines from later eligibility reads', async () => {
    const service = build()
    await service.submit(session, input)
    await expect(service.eligible(session, orderId)).resolves.toMatchObject({ products: [] })

    await rm(directory, { recursive: true, force: true })
    directory = await mkdtemp(join(tmpdir(), 'ozero-reviews-'))
    create.mockRejectedValue(Object.assign(new Error('timeout'), { uncertain: true }))
    const uncertain = build()
    await uncertain.submit(session, input)
    await expect(uncertain.eligible(session, orderId)).resolves.toMatchObject({ products: [] })
  })

  it('does not persist raw review content, email, customer ID, or request ID', async () => {
    await build().submit(session, input)
    for (const filename of await readdir(directory)) {
      const raw = await readFile(join(directory, filename), 'utf8')
      for (const value of [input.body, input.requestId, customerId, 'buyer@example.com']) expect(raw).not.toContain(value)
    }
  })
})
