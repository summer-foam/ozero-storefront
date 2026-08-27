import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url))

describe('search routes', () => {
  it('has a landing page for /search in addition to keyword routes', () => {
    expect(existsSync(join(repoRoot, 'app/pages/search/index.vue'))).toBe(true)
    expect(existsSync(join(repoRoot, 'app/pages/search/[keyword].vue'))).toBe(true)
  })

  it('wires submitted keyword routes to the typed product result flow', () => {
    const keywordSource = readFileSync(join(repoRoot, 'app/pages/search/[keyword].vue'), 'utf8')
    const landingSource = readFileSync(join(repoRoot, 'app/pages/search/index.vue'), 'utf8')

    expect(keywordSource).toContain('await useSearchResults(keyword)')
    expect(keywordSource).toContain('<SearchResults')
    expect(keywordSource).not.toContain('GetSearchDataSource')
    expect(landingSource).toContain('<SearchDiscovery')
    expect(keywordSource).toContain("robots: 'noindex,follow'")
  })
})
