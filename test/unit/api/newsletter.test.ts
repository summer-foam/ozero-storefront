import { beforeEach, describe, expect, it, vi } from 'vitest'
import { newsletterOffer } from '../../../config/newsletter-offer'
import { subscribeNewsletter } from '../../../services/api/newsletter'

const apiMocks = vi.hoisted(() => ({
  request: vi.fn(),
}))

vi.mock('../../../services/api/client', () => ({
  createApiClient: () => apiMocks.request,
}))

describe('newsletter api', () => {
  beforeEach(() => {
    apiMocks.request.mockReset()
  })

  it('defines the fixed newsletter discount offer without auto exchange', () => {
    expect(newsletterOffer).toEqual({
      code: 'WELCOME15',
      label: '15% off',
      terms: 'Valid online for a limited time. Exclusions and minimum purchase rules may apply.',
      autoExchange: false,
    })
  })

  it('submits newsletter email to Home Subscribe without duplicating the api prefix', async () => {
    apiMocks.request.mockResolvedValue({ msg: 'Subscribed.' })

    await expect(subscribeNewsletter('shopper@example.com')).resolves.toEqual({
      message: 'Subscribed.',
    })

    expect(apiMocks.request).toHaveBeenCalledWith('/Home/Subscribe', {
      method: 'POST',
      query: { email: 'shopper@example.com' },
    })
  })

  it('normalizes missing backend message to a stable fallback', async () => {
    apiMocks.request.mockResolvedValue({})

    await expect(subscribeNewsletter('shopper@example.com')).resolves.toEqual({
      message: 'Thanks for signing up.',
    })
  })
})
