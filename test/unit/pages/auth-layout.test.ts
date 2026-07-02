import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url))

describe('auth page layout', () => {
  it('uses a dedicated auth layout without storefront chrome', () => {
    const authLayoutPath = join(repoRoot, 'app/layouts/auth.vue')

    expect(existsSync(authLayoutPath)).toBe(true)

    const authLayout = readFileSync(authLayoutPath, 'utf8')

    expect(authLayout).not.toContain('<AppHeader')
    expect(authLayout).not.toContain('<AppFooter')
    expect(authLayout).not.toContain('<CartDrawer')
    expect(authLayout).not.toContain('<SearchModal')
  })

  it.each(['login.vue', 'register.vue', 'forgot-password.vue'])(
    '%s declares the auth layout',
    (page) => {
      const pageSource = readFileSync(join(repoRoot, 'app/pages', page), 'utf8')

      expect(pageSource).toContain("layout: 'auth'")
    },
  )
})
