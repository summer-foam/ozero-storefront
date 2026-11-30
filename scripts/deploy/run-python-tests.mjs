import { spawnSync } from 'node:child_process'

const candidates = process.platform === 'win32' ? ['python', 'python3'] : ['python3', 'python']
const unittestArgs = ['-m', 'unittest', 'discover', '-s', 'scripts/deploy', '-p', '*_test.py']

for (const executable of candidates) {
  const probe = spawnSync(executable, ['--version'], { stdio: 'ignore' })
  if (probe.error || probe.status !== 0) continue

  const result = spawnSync(executable, unittestArgs, { stdio: 'inherit' })
  if (result.error) {
    console.error(`Failed to execute ${executable}: ${result.error.message}`)
    process.exit(1)
  }
  process.exit(result.status ?? 1)
}

console.error('Python 3 is required to run deployment script tests (tried python3 and python)')
process.exit(1)
