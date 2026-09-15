import { readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { validateRelease } from './release.mjs'

const directory = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '..'))
const { manifest, env } = validateRelease(directory, readFileSync(join(directory, 'runtime.env'), 'utf8'))
Object.assign(process.env, env, {
  NODE_ENV: 'production',
  HOST: '0.0.0.0', PORT: '3000', NITRO_HOST: '0.0.0.0', NITRO_PORT: '3000',
  OZERO_RELEASE_ID: manifest.id,
  NUXT_CUSTOMER_SESSION_DIR: '/app/.data/customer-sessions',
  NUXT_ACCOUNT_EMAIL_STORAGE_DIR: '/app/.data/account-email',
  NUXT_ACCOUNT_ORDERS_DIR: '/app/.data/account-orders',
})
process.chdir(directory)
process.umask(0o007)
await import(pathToFileURL(join(directory, '.output', 'server', 'index.mjs')).href)
