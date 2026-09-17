import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, sep } from 'node:path'
import { validateRelease } from './release.mjs'

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'ozero-image-test-'))
  t.after(() => {
    assert.ok(resolve(directory).startsWith(resolve(tmpdir()) + sep))
    assert.ok(directory.includes('ozero-image-test-'))
    rmSync(directory, { recursive: true, force: true })
  })
  const manifest = { id: 'a'.repeat(40) + '-1-1', siteUrl: 'https://ozero.cc', nodeMajor: 24, platform: 'linux', arch: 'x64' }
  mkdirSync(join(directory, '.output', 'server'), { recursive: true })
  writeFileSync(join(directory, '.output', 'server', 'index.mjs'), '')
  writeFileSync(join(directory, 'release.json'), JSON.stringify(manifest))
  const env = 'NUXT_PUBLIC_SITE_URL=https://ozero.cc\nNUXT_PUBLIC_USE_MOCK=false\nNUXT_SHOPIFY_STORE_DOMAIN=test.myshopify.com\nNUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN="literal$token#value"\nNUXT_CUSTOMER_SESSION_SECRET=' + 'x'.repeat(40)
  return { directory, manifest, env }
}

test('validates a container image and preserves literal dotenv credentials', t => {
  const f = fixture(t)
  const result = validateRelease(f.directory, f.env)
  assert.equal(result.manifest.id, f.manifest.id)
  assert.equal(result.env.NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN, 'literal$token#value')
})

test('rejects build/runtime domain mismatch before starting the application', t => {
  const f = fixture(t)
  assert.throws(() => validateRelease(f.directory, f.env.replace('https://ozero.cc', 'https://ozero.com')), /domain/)
})

test('accepts both exact deployment origins', t => {
  const f = fixture(t)
  assert.equal(validateRelease(f.directory, f.env).manifest.siteUrl, 'https://ozero.cc')
  writeFileSync(join(f.directory, 'release.json'), JSON.stringify({ ...f.manifest, siteUrl: 'https://ozero.com' }))
  assert.equal(validateRelease(f.directory, f.env.replaceAll('https://ozero.cc', 'https://ozero.com')).manifest.siteUrl, 'https://ozero.com')
})

test('rejects invalid image and runtime origins independently', t => {
  const f = fixture(t)
  const invalidOrigins = [
    '',
    'https://www.ozero.cc',
    'https://www.ozero.com',
    'http://ozero.cc',
    'http://ozero.com',
    'https://ozero.cc/',
    'https://ozero.com/path',
    'https://ozero.com?preview=1',
    'https://ozero.com#preview',
    'https://user:password@ozero.com',
  ]
  for (const siteUrl of invalidOrigins) {
    writeFileSync(join(f.directory, 'release.json'), JSON.stringify({ ...f.manifest, siteUrl }))
    assert.throws(() => validateRelease(f.directory, f.env), /SITE_URL/)
  }

  writeFileSync(join(f.directory, 'release.json'), JSON.stringify(f.manifest))
  for (const siteUrl of invalidOrigins) {
    const env = f.env.replace('NUXT_PUBLIC_SITE_URL=https://ozero.cc', `NUXT_PUBLIC_SITE_URL=${JSON.stringify(siteUrl)}`)
    assert.throws(() => validateRelease(f.directory, env), /SITE_URL/)
  }
  assert.throws(() => validateRelease(f.directory, f.env.replace('NUXT_PUBLIC_SITE_URL=https://ozero.cc\n', '')), /SITE_URL/)
})

test('rejects preview data, missing credentials and weak session keys', t => {
  const f = fixture(t)
  assert.throws(() => validateRelease(f.directory, f.env.replace('USE_MOCK=false', 'USE_MOCK=true')), /USE_MOCK/)
  assert.throws(() => validateRelease(f.directory, f.env.replace('"literal$token#value"', '')), /PRIVATE_TOKEN/)
  assert.throws(() => validateRelease(f.directory, f.env.replace('x'.repeat(40), 'short')), /SESSION_SECRET/)
})

test('rejects incompatible image metadata', t => {
  const f = fixture(t)
  writeFileSync(join(f.directory, 'release.json'), JSON.stringify({ ...f.manifest, platform: 'win32' }))
  assert.throws(() => validateRelease(f.directory, f.env), /Linux/)
})
