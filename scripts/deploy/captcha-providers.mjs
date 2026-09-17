export const CAPTCHA_PROVIDER_DEFINITIONS = Object.freeze([
  Object.freeze({
    key: 'contactCaptchaProvider',
    privateName: 'NUXT_CONTACT_CAPTCHA_PROVIDER',
    publicName: 'NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER',
  }),
  Object.freeze({
    key: 'guestOrderCaptchaProvider',
    privateName: 'NUXT_GUEST_ORDER_CAPTCHA_PROVIDER',
    publicName: 'NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER',
  }),
  Object.freeze({
    key: 'newsletterCaptchaProvider',
    privateName: 'NUXT_NEWSLETTER_CAPTCHA_PROVIDER',
    publicName: 'NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER',
  }),
  Object.freeze({
    key: 'loginCaptchaProvider',
    privateName: 'NUXT_LOGIN_CAPTCHA_PROVIDER',
    publicName: 'NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER',
  }),
])

const allowedProviders = new Set(['none', 'turnstile'])

function normalizeCaptchaProvider(name, value) {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !allowedProviders.has(value)) {
    throw new Error(`${name} must be exactly none or turnstile`)
  }
  return value
}

export function resolveCaptchaProviderPair({ privateName, privateValue, publicName, publicValue }) {
  const normalizedPrivate = normalizeCaptchaProvider(privateName, privateValue)
  const normalizedPublic = normalizeCaptchaProvider(publicName, publicValue)
  if (normalizedPrivate !== undefined && normalizedPublic !== undefined && normalizedPrivate !== normalizedPublic) {
    throw new Error(`Conflicting ${privateName} and ${publicName}`)
  }
  return normalizedPrivate ?? normalizedPublic ?? 'none'
}

export function resolveCaptchaProviders(environment = {}) {
  const providers = {}
  const alignedEnvironment = {}
  for (const definition of CAPTCHA_PROVIDER_DEFINITIONS) {
    const value = resolveCaptchaProviderPair({
      privateName: definition.privateName,
      privateValue: environment[definition.privateName],
      publicName: definition.publicName,
      publicValue: environment[definition.publicName],
    })
    providers[definition.key] = value
    alignedEnvironment[definition.privateName] = value
    alignedEnvironment[definition.publicName] = value
  }
  return { providers, environment: alignedEnvironment }
}

export function alignCaptchaProviderEnvironment(environment) {
  const resolved = resolveCaptchaProviders(environment)
  Object.assign(environment, resolved.environment)
  return resolved.providers
}
