import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'

const root = fileURLToPath(new URL('../../', import.meta.url))

function deployCopySources() {
  const dockerfile = readFileSync(join(root, 'Dockerfile'), 'utf8')
  const instruction = dockerfile.split(/\r?\n/).find(line => /^COPY scripts\/deploy\/.+ \.\/deploy\/$/.test(line))
  assert.ok(instruction, 'Dockerfile must copy the runtime deploy wrapper files to /app/deploy')
  const fields = instruction.trim().split(/\s+/)
  assert.equal(fields[0], 'COPY')
  assert.equal(fields.at(-1), './deploy/')
  return fields.slice(1, -1)
}

test('imports and starts the wrapper from the actual packaged /app/deploy layout', async (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'ozero-packaged-layout-'))
  t.after(() => {
    assert.ok(resolve(temporary).startsWith(resolve(tmpdir()) + sep))
    assert.ok(temporary.includes('ozero-packaged-layout-'))
    rmSync(temporary, { recursive: true, force: true })
  })

  const app = join(temporary, 'app')
  const deploy = join(app, 'deploy')
  mkdirSync(deploy, { recursive: true })
  for (const source of deployCopySources()) {
    copyFileSync(join(root, source), join(deploy, basename(source)))
  }
  for (const wrapper of ['start.mjs', 'prepare.mjs', 'healthcheck.mjs']) {
    assert.equal(existsSync(join(deploy, wrapper)), true, `/app/deploy/${wrapper} must remain packaged`)
  }

  const packaged = await import(`${pathToFileURL(join(deploy, 'start.mjs')).href}?layout=${Date.now()}`)
  const environment = {}
  const imports = []
  await packaged.startStorefront({
    directory: app,
    environment,
    readRuntimeEnv: () => 'runtime fixture',
    validate: () => ({
      manifest: { id: `${'a'.repeat(40)}-1-1` },
      env: { NUXT_CONTACT_CAPTCHA_PROVIDER: 'turnstile' },
    }),
    changeDirectory: () => {},
    setUmask: () => {},
    importServer: async url => imports.push(String(url)),
  })

  assert.equal(environment.NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER, 'turnstile')
  assert.equal(imports.length, 1)
  assert.match(imports[0], /\/app\/\.output\/server\/index\.mjs$/)
})

test('keeps Dockerfile and workflow Node/pnpm versions and cache layering aligned', () => {
  const dockerfile = readFileSync(join(root, 'Dockerfile'), 'utf8')
  const workflow = readFileSync(join(root, '.github', 'workflows', 'deploy.yml'), 'utf8')
  const nodeVersion = readFileSync(join(root, '.node-version'), 'utf8').trim()
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
  const pnpmMatch = /^pnpm@([0-9]+\.[0-9]+\.[0-9]+)$/.exec(pkg.packageManager || '')
  assert.ok(pnpmMatch, 'package.json#packageManager must pin an exact pnpm version')

  assert.match(dockerfile, new RegExp(`^ARG NODE_VERSION=${nodeVersion.replaceAll('.', '\\.')}$`, 'm'))
  assert.match(dockerfile, new RegExp(`^ARG PNPM_VERSION=${pnpmMatch[1].replaceAll('.', '\\.')}$`, 'm'))

  const builderStage = dockerfile.split(/^FROM .+ AS runtime$/m)[0]
  const buildIndex = builderStage.indexOf('pnpm build')
  const releaseArgIndex = builderStage.indexOf('ARG RELEASE_ID')
  assert.ok(buildIndex > 0, 'Dockerfile builder stage must run pnpm build')
  assert.ok(releaseArgIndex > buildIndex, 'ARG RELEASE_ID must be declared after pnpm build to preserve build cache')

  assert.match(workflow, /PNPM_VERSION=\$\{\{ steps\.release\.outputs\.pnpm_version \}\}/)
  assert.match(workflow, /NUXT_DISABLE_REMOTE_FONT_PROVIDERS=\$\{\{ env\.NUXT_DISABLE_REMOTE_FONT_PROVIDERS \}\}/)
})
