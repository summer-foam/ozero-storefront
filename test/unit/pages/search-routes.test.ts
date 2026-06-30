import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url))

describe('search routes', () => {
  it('has a landing page for /search in addition to keyword routes', () => {
    expect(existsSync(join(repoRoot, 'app/pages/search/index.vue'))).toBe(true)
    expect(existsSync(join(repoRoot, 'app/pages/search/[keyword].vue'))).toBe(true)
  })
})
