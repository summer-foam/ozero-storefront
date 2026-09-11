import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { parseEnv } from 'node:util'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolve, sep } from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
for (const name of ['.env.development', '.env.account-dev']) {
  if (existsSync(name)) Object.assign(process.env, parseEnv(readFileSync(name, 'utf8')))
}
const site = new URL(process.env.NUXT_PUBLIC_SITE_URL || '')
if (site.protocol !== 'https:' || site.username || site.password || site.pathname !== '/' || site.search || site.hash) throw new Error('Set NUXT_PUBLIC_SITE_URL to the HTTPS tunnel origin in .env.account-dev')
process.env.NODE_ENV = 'production'
process.env.NITRO_HOST = '127.0.0.1'
process.env.NITRO_PORT = '4173'
process.env.HOST = '127.0.0.1'
process.env.PORT = '4173'
process.env.NUXT_PUBLIC_USE_MOCK = 'false'
process.env.NUXT_ACCOUNT_ORDERS_MANUAL_FULFILLMENT_VERIFIED = 'false'
console.log(`Account development origin: ${site.origin}`)
const buildsRoot = resolve('.data/account-dev/builds')
const manifestPath = resolve('.data/account-dev/active-build.json')
if (process.argv.includes('--check')) {
  for (const key of ['NUXT_SHOPIFY_STORE_DOMAIN','NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID','NUXT_SHOPIFY_ADMIN_CLIENT_ID','NUXT_SHOPIFY_ADMIN_CLIENT_SECRET','NUXT_CUSTOMER_SESSION_SECRET','NUXT_ACCOUNT_EMAIL_FROM','NUXT_ACCOUNT_EMAIL_RESEND_API_KEY']) console.log(`${key}: ${process.env[key] ? 'configured' : 'missing'}`)
} else if (process.argv.includes('--build')) {
  const output = resolve(buildsRoot, randomUUID())
  const { loadNuxt, build: buildNuxt } = await import('nuxt')
  const nuxt = await loadNuxt({ cwd: root, dev: false, overrides: {
    buildDir: resolve('.data/account-dev/nuxt-build'),
    nitro: { output: { dir: output, serverDir: resolve(output, 'server'), publicDir: resolve(output, 'public') } },
  } })
  try { await buildNuxt(nuxt) } finally { await nuxt.close() }
  if (!existsSync(resolve(output, 'server/index.mjs'))) throw new Error('Account build is incomplete')
  mkdirSync(resolve('.data/account-dev'), { recursive: true })
  writeFileSync(`${manifestPath}.tmp`, JSON.stringify({ output }))
  renameSync(`${manifestPath}.tmp`, manifestPath)
  console.log('Independent account build ready. Run node scripts/shopify-account-dev.mjs to start it.')
} else {
  if (!existsSync(manifestPath)) throw new Error('Run node scripts/shopify-account-dev.mjs --build first')
  const { output } = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (typeof output !== 'string' || !resolve(output).startsWith(`${buildsRoot}${sep}`)) throw new Error('Invalid account build path')
  const entry = resolve(output, 'server/index.mjs')
  if (!existsSync(entry)) throw new Error('Account build is missing; run with --build first')
  await import(pathToFileURL(entry).href)
}
