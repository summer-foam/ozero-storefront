import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startStorefront } from './start.mjs'

const manifest = { id: `${'a'.repeat(40)}-1-1` }

function dependencies(runtime, environment = {}) {
  const imports = []
  return {
    environment,
    imports,
    options: {
      directory: '/app',
      environment,
      readRuntimeEnv: () => 'runtime fixture',
      validate: () => ({ manifest, env: runtime }),
      changeDirectory: () => {},
      setUmask: () => {},
      importServer: async (url) => {
        imports.push({ url: String(url), environment: { ...environment } })
      },
    },
  }
}

test('mirrors runtime-only private Managed providers before importing Nitro', async () => {
  const fixture = dependencies({
    NUXT_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
    NUXT_GUEST_ORDER_CAPTCHA_PROVIDER: 'none',
  })

  await startStorefront(fixture.options)

  assert.equal(fixture.imports.length, 1)
  assert.equal(fixture.imports[0].environment.NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER, 'turnstile')
  assert.equal(fixture.imports[0].environment.NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER, 'none')
})

test('mirrors runtime-only private Invisible providers before importing Nitro', async () => {
  const fixture = dependencies({
    NUXT_NEWSLETTER_CAPTCHA_PROVIDER: 'turnstile',
    NUXT_LOGIN_CAPTCHA_PROVIDER: 'none',
  })

  await startStorefront(fixture.options)

  assert.equal(fixture.imports.length, 1)
  assert.equal(fixture.imports[0].environment.NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER, 'turnstile')
  assert.equal(fixture.imports[0].environment.NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER, 'none')
})

test('accepts matching explicit private/public provider values', async () => {
  const fixture = dependencies({
    NUXT_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
    NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
  })

  await startStorefront(fixture.options)

  assert.equal(fixture.imports.length, 1)
  assert.equal(fixture.environment.NUXT_CONTACT_CAPTCHA_PROVIDER, 'turnstile')
  assert.equal(fixture.environment.NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER, 'turnstile')
})

test('rejects explicit private/public provider conflicts before importing Nitro', async () => {
  const fixture = dependencies({
    NUXT_GUEST_ORDER_CAPTCHA_PROVIDER: 'turnstile',
  }, {
    NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER: 'none',
  })

  await assert.rejects(
    startStorefront(fixture.options),
    /Conflicting NUXT_GUEST_ORDER_CAPTCHA_PROVIDER and NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER/,
  )
  assert.equal(fixture.imports.length, 0)
})

test('rejects an Invisible private/public provider conflict before importing Nitro', async () => {
  const fixture = dependencies({
    NUXT_LOGIN_CAPTCHA_PROVIDER: 'turnstile',
  }, {
    NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER: 'none',
  })

  await assert.rejects(
    startStorefront(fixture.options),
    /Conflicting NUXT_LOGIN_CAPTCHA_PROVIDER and NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER/,
  )
  assert.equal(fixture.imports.length, 0)
})

test('keeps a single explicit public provider in parity for server and client', async () => {
  const fixture = dependencies({
    NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER: 'turnstile',
  })

  await startStorefront(fixture.options)

  assert.equal(fixture.environment.NUXT_CONTACT_CAPTCHA_PROVIDER, 'turnstile')
  assert.equal(fixture.environment.NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER, 'turnstile')
})

test('rejects an unsupported provider before importing Nitro', async () => {
  const fixture = dependencies({
    NUXT_CONTACT_CAPTCHA_PROVIDER: 'recaptcha',
  })

  await assert.rejects(
    startStorefront(fixture.options),
    /NUXT_CONTACT_CAPTCHA_PROVIDER must be exactly none or turnstile/,
  )
  assert.equal(fixture.imports.length, 0)
})
