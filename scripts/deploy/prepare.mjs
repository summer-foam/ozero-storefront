import { cpSync, readFileSync } from 'node:fs'
import { validateRelease } from './release.mjs'

try {
  validateRelease('/app', readFileSync('/app/runtime.env', 'utf8'))
  // OpenResty serves this shared directory, including chunks absent from Nitro's manifest.
  // Preflight never starts Nuxt or touches account data.
  cpSync('/app/.output/public/_nuxt', '/shared-assets', { recursive: true })
  console.log('Image configuration and assets are ready')
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
