import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('nitropack/runtime', () => ({
  useRuntimeConfig: () => globalThis.useRuntimeConfig(),
}))

interface RuntimeConfigFixture {
  contactCaptchaProvider: string
  guestOrderCaptchaProvider: string
  newsletterCaptchaProvider: string
  loginCaptchaProvider: string
  public: Record<string, string>
}

function runtimeConfig(): RuntimeConfigFixture {
  return {
    contactCaptchaProvider: 'none',
    guestOrderCaptchaProvider: 'none',
    newsletterCaptchaProvider: 'none',
    loginCaptchaProvider: 'none',
    public: {
      contactCaptchaProvider: 'none',
      guestOrderCaptchaProvider: 'none',
      newsletterCaptchaProvider: 'none',
      loginCaptchaProvider: 'none',
    },
  }
}

async function loadPlugin(config: RuntimeConfigFixture) {
  let startup: (() => void) | undefined
  vi.stubGlobal('defineNitroPlugin', (callback: () => void) => {
    startup = callback
    return callback
  })
  vi.stubGlobal('useRuntimeConfig', () => config)
  vi.resetModules()
  await import('../../../server/plugins/captcha-provider-parity')
  if (!startup) throw new Error('Nitro startup plugin was not registered')
  return startup
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('captcha provider Nitro startup parity', () => {
  it('accepts a private runtime override when the built public default already mirrors it', async () => {
    vi.stubEnv('NUXT_GUEST_ORDER_CAPTCHA_PROVIDER', 'turnstile')
    const config = runtimeConfig()
    config.guestOrderCaptchaProvider = 'turnstile'
    config.public.guestOrderCaptchaProvider = 'turnstile'
    Object.freeze(config.public)
    Object.freeze(config)
    const startup = await loadPlugin(config)

    expect(() => startup()).not.toThrow()
  })

  it('fails startup for explicit runtime provider conflicts', async () => {
    vi.stubEnv('NUXT_NEWSLETTER_CAPTCHA_PROVIDER', 'turnstile')
    vi.stubEnv('NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER', 'none')
    const startup = await loadPlugin(runtimeConfig())

    expect(() => startup()).toThrow(
      /Conflicting NUXT_NEWSLETTER_CAPTCHA_PROVIDER and NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER/,
    )
  })

  it('fails startup when a built runtime config contains an unsupported provider', async () => {
    const config = runtimeConfig()
    config.contactCaptchaProvider = 'recaptcha'
    config.public.contactCaptchaProvider = 'recaptcha'
    const startup = await loadPlugin(config)

    expect(() => startup()).toThrow(/contactCaptchaProvider must be exactly none or turnstile/)
  })

  it('fails startup when a one-sided runtime override diverges from the built public default', async () => {
    vi.stubEnv('NUXT_LOGIN_CAPTCHA_PROVIDER', 'turnstile')
    const startup = await loadPlugin(runtimeConfig())

    expect(() => startup()).toThrow(
      /loginCaptchaProvider runtime config does not match the resolved NUXT_LOGIN_CAPTCHA_PROVIDER\/NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER value/,
    )
  })
})
