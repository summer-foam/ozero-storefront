import { describe, expect, it } from 'vitest'
import {
  alignCaptchaProviderEnvironment,
  resolveCaptchaProviders,
} from '../../../scripts/deploy/captcha-providers.mjs'

describe('captcha provider configuration', () => {
  it('defaults absent provider pairs to none without exposing unrelated environment values', () => {
    const result = resolveCaptchaProviders({ TURNSTILE_SECRET: 'server-only' })

    expect(result.providers).toEqual({
      contactCaptchaProvider: 'none',
      guestOrderCaptchaProvider: 'none',
      newsletterCaptchaProvider: 'none',
      loginCaptchaProvider: 'none',
    })
    expect(result.environment).not.toHaveProperty('TURNSTILE_SECRET')
  })

  it('mirrors a value supplied on either side of each private/public pair', () => {
    const result = resolveCaptchaProviders({
      NUXT_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
      NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER: 'turnstile',
    })

    expect(result.environment).toMatchObject({
      NUXT_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
      NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
      NUXT_GUEST_ORDER_CAPTCHA_PROVIDER: 'turnstile',
      NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER: 'turnstile',
    })
  })

  it.each(['', 'Turnstile', ' turnstile ', 'recaptcha'])(
    'rejects an inexact provider value: %j',
    (value) => {
      expect(() => resolveCaptchaProviders({ NUXT_CONTACT_CAPTCHA_PROVIDER: value }))
        .toThrow(/NUXT_CONTACT_CAPTCHA_PROVIDER must be exactly none or turnstile/)
    },
  )

  it('rejects an explicit private/public conflict', () => {
    expect(() => resolveCaptchaProviders({
      NUXT_LOGIN_CAPTCHA_PROVIDER: 'turnstile',
      NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER: 'none',
    })).toThrow(/Conflicting NUXT_LOGIN_CAPTCHA_PROVIDER and NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER/)
  })

  it('aligns only provider variables on a mutable launch environment', () => {
    const environment = {
      NUXT_NEWSLETTER_CAPTCHA_PROVIDER: 'turnstile',
      TURNSTILE_SECRET: 'server-only',
    }

    alignCaptchaProviderEnvironment(environment)

    expect(environment).toMatchObject({
      NUXT_NEWSLETTER_CAPTCHA_PROVIDER: 'turnstile',
      NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER: 'turnstile',
      TURNSTILE_SECRET: 'server-only',
    })
    expect(environment).not.toHaveProperty('NUXT_PUBLIC_TURNSTILE_SECRET')
  })
})
