// @vitest-environment nuxt

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useNewsletterSubscription } from '~~/composables/useNewsletterSubscription'

const api = vi.hoisted(() => ({ subscribeNewsletter: vi.fn() }))
vi.mock('~~/services/api/newsletter', () => api)

beforeEach(() => vi.resetAllMocks())

describe('newsletter challenge orchestration', () => {
  it('executes immediately before every POST and resets after success or request failure', async () => {
    const events: string[] = []
    const tokens = [' newsletter-token-1 ', 'newsletter-token-2']
    const executeChallenge = vi.fn(async () => {
      const token = tokens.shift()!
      events.push(`execute:${token}`)
      return token
    })
    const resetChallenge = vi.fn(() => events.push('reset'))
    api.subscribeNewsletter
      .mockImplementationOnce(async (_email: string, token: string) => {
        events.push(`post:${token}`)
        return { message: 'Subscribed.' }
      })
      .mockImplementationOnce(async (_email: string, token: string) => {
        events.push(`post:${token}`)
        throw new Error('unavailable')
      })
    const subscription = useNewsletterSubscription({
      captchaProvider: () => 'turnstile',
      executeChallenge,
      resetChallenge,
    })

    await expect(subscription.subscribe('shopper@example.com')).resolves.toBe(true)
    await expect(subscription.subscribe('shopper@example.com')).rejects.toThrow('unavailable')

    expect(api.subscribeNewsletter.mock.calls).toEqual([
      ['shopper@example.com', 'newsletter-token-1'],
      ['shopper@example.com', 'newsletter-token-2'],
    ])
    expect(events).toEqual([
      'execute: newsletter-token-1 ', 'post:newsletter-token-1', 'reset',
      'execute:newsletter-token-2', 'post:newsletter-token-2', 'reset',
    ])
    expect(subscription.submitting.value).toBe(false)
  })

  it('resets and permits retry when the challenge itself fails', async () => {
    const executeChallenge = vi.fn()
      .mockRejectedValueOnce(new Error('challenge unavailable'))
      .mockResolvedValueOnce('fresh-token')
    const resetChallenge = vi.fn()
    api.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const subscription = useNewsletterSubscription({
      captchaProvider: () => 'turnstile',
      executeChallenge,
      resetChallenge,
    })

    await expect(subscription.subscribe('shopper@example.com')).rejects.toThrow('challenge unavailable')
    expect(api.subscribeNewsletter).not.toHaveBeenCalled()
    expect(resetChallenge).toHaveBeenCalledTimes(1)

    await expect(subscription.subscribe('shopper@example.com')).resolves.toBe(true)
    expect(api.subscribeNewsletter).toHaveBeenCalledExactlyOnceWith('shopper@example.com', 'fresh-token')
    expect(resetChallenge).toHaveBeenCalledTimes(2)
  })

  it('rejects a blank newsletter challenge before the POST and resets exactly once', async () => {
    const executeChallenge = vi.fn().mockResolvedValue('   ')
    const resetChallenge = vi.fn()
    const subscription = useNewsletterSubscription({
      captchaProvider: () => 'turnstile',
      executeChallenge,
      resetChallenge,
    })

    await expect(subscription.subscribe('shopper@example.com')).rejects.toThrow('Newsletter challenge is unavailable')

    expect(api.subscribeNewsletter).not.toHaveBeenCalled()
    expect(resetChallenge).toHaveBeenCalledOnce()
    expect(subscription.submitting.value).toBe(false)
  })

  it('preserves provider-none behavior without rendering or executing a challenge', async () => {
    const executeChallenge = vi.fn()
    const resetChallenge = vi.fn()
    api.subscribeNewsletter.mockResolvedValue({ message: 'Subscribed.' })
    const subscription = useNewsletterSubscription({
      captchaProvider: () => 'none',
      executeChallenge,
      resetChallenge,
    })

    await expect(subscription.subscribe('shopper@example.com')).resolves.toBe(true)

    expect(api.subscribeNewsletter).toHaveBeenCalledExactlyOnceWith('shopper@example.com')
    expect(executeChallenge).not.toHaveBeenCalled()
    expect(resetChallenge).not.toHaveBeenCalled()
  })

  it('fails closed before the POST for an unknown provider', async () => {
    const subscription = useNewsletterSubscription({ captchaProvider: () => 'unexpected-provider' })

    await expect(subscription.subscribe('shopper@example.com')).rejects.toThrow('Newsletter challenge is unavailable')

    expect(api.subscribeNewsletter).not.toHaveBeenCalled()
    expect(subscription.submitting.value).toBe(false)
  })
})
