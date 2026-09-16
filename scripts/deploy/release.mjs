import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseEnv } from 'node:util'

export const ALLOWED_SITE_URLS = Object.freeze(['https://ozero.cc', 'https://ozero.com'])

export function validateSiteUrl(siteUrl, name = 'SITE_URL') {
  if (!ALLOWED_SITE_URLS.includes(siteUrl)) {
    throw new Error(`Invalid ${name}; expected https://ozero.cc or https://ozero.com`)
  }
  return siteUrl
}

export function validateRelease(directory, environmentText) {
  const manifest = JSON.parse(readFileSync(join(directory, 'release.json'), 'utf8'))
  const env = parseEnv(environmentText)
  if (!/^[a-f0-9]{40}-\d+-\d+$/.test(manifest.id)) throw new Error('Invalid release id')
  validateSiteUrl(manifest.siteUrl, 'image SITE_URL')
  validateSiteUrl(env.NUXT_PUBLIC_SITE_URL, 'runtime SITE_URL')
  if (env.NUXT_PUBLIC_SITE_URL !== manifest.siteUrl) throw new Error('Build/runtime domain mismatch')
  if (manifest.nodeMajor !== 24 || manifest.platform !== 'linux' || manifest.arch !== 'x64') throw new Error('Requires a Linux x64 / Node 24 image')
  if (Number(process.versions.node.split('.')[0]) !== 24) throw new Error('Node major version mismatch')
  if (env.NUXT_PUBLIC_USE_MOCK !== 'false') throw new Error('NUXT_PUBLIC_USE_MOCK must be false')
  for (const key of ['NUXT_SHOPIFY_STORE_DOMAIN', 'NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN']) {
    if (!env[key]?.trim()) throw new Error(`Missing ${key}`)
  }
  if ((env.NUXT_CUSTOMER_SESSION_SECRET || '').length < 32) throw new Error('NUXT_CUSTOMER_SESSION_SECRET requires at least 32 characters')
  if (!existsSync(join(directory, '.output', 'server', 'index.mjs'))) throw new Error('Missing Nuxt server output')
  return { manifest, env }
}
