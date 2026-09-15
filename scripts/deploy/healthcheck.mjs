import { readFileSync } from 'node:fs'

try {
  const expected = JSON.parse(readFileSync('/app/release.json', 'utf8')).id
  const response = await fetch('http://127.0.0.1:3000/api/health', { signal: AbortSignal.timeout(3000), redirect: 'error' })
  const body = await response.json()
  if (response.status !== 200 || body.status !== 'ok' || body.release !== expected) process.exitCode = 1
} catch { process.exitCode = 1 }
