// Read-only credential/transport check. Does not register numbers or spend registration quota.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

if (!process.argv.includes('--live')) throw new Error('Pass --live to check your configured 17TRACK API account.')
const envIndex = process.argv.indexOf('--env')
const envFile = resolve(envIndex >= 0 ? process.argv[envIndex + 1] || '' : '.env.development')
if (existsSync(envFile)) process.loadEnvFile(envFile)
const apiKey = process.env.NUXT_SEVENTEEN_TRACK_API_KEY?.trim()
if (!apiKey) throw new Error('NUXT_SEVENTEEN_TRACK_API_KEY is not configured.')
try {
  const response = await fetch('https://api.17track.net/track/v2.4/gettracklist', {
    method: 'POST', headers: { 'content-type': 'application/json', '17token': apiKey },
    body: JSON.stringify({ page_no: 1 }), redirect: 'error', signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const result = await response.json()
  if (result.code !== 0 || result.data?.errors?.length || !Array.isArray(result.data?.accepted)) {
    throw new Error('API code ' + String(result.code) + '; error codes ' + (result.data?.errors || []).map(item => item.code).join(','))
  }
  console.log('PASS: 17TRACK API credentials and v2.4 connectivity verified; first-page records: ' + result.data.accepted.length)
  console.log('No tracking numbers were registered. A shipped Shopify order is needed to verify the customer timeline end to end.')
} catch (error) {
  // Fetch errors may contain request headers; print only the sanitized diagnosis.
  console.error('17TRACK read-only check failed: ' + (error.cause?.code || (error.message?.startsWith('HTTP ') || error.message?.startsWith('API code ') ? error.message : 'network or invalid response')))
  process.exitCode = 1
}
