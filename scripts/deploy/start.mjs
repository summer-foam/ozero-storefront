import { readFileSync, realpathSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { alignCaptchaProviderEnvironment } from './captcha-providers.mjs'
import { validateRelease } from './release.mjs'

const defaultDirectory = realpathSync(join(dirname(fileURLToPath(import.meta.url)), '..'))
export { alignCaptchaProviderEnvironment }

export async function startStorefront(options = {}) {
  const directory = options.directory ?? defaultDirectory
  const environment = options.environment ?? process.env
  const readRuntimeEnv = options.readRuntimeEnv ?? (path => readFileSync(path, 'utf8'))
  const validate = options.validate ?? validateRelease
  const changeDirectory = options.changeDirectory ?? (path => process.chdir(path))
  const setUmask = options.setUmask ?? (value => process.umask(value))
  const importServer = options.importServer ?? (url => import(url))
  const { manifest, env } = validate(directory, readRuntimeEnv(join(directory, 'runtime.env')))

  Object.assign(environment, env, {
    NODE_ENV: 'production',
    HOST: '0.0.0.0', PORT: '3000', NITRO_HOST: '0.0.0.0', NITRO_PORT: '3000',
    OZERO_RELEASE_ID: manifest.id,
    NUXT_CUSTOMER_SESSION_DIR: '/app/.data/customer-sessions',
    NUXT_ACCOUNT_EMAIL_STORAGE_DIR: '/app/.data/account-email',
    NUXT_ACCOUNT_ORDERS_DIR: '/app/.data/account-orders',
    NUXT_SEVENTEEN_TRACK_SYNC_DIRECTORY: '/app/.data/tracking-sync',
  })
  alignCaptchaProviderEnvironment(environment)
  changeDirectory(directory)
  setUmask(0o007)
  await importServer(pathToFileURL(join(directory, '.output', 'server', 'index.mjs')).href)
}

const entryUrl = process.argv[1] ? pathToFileURL(resolve(process.argv[1])).href : ''
if (entryUrl === import.meta.url) await startStorefront()
