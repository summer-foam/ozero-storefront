import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const headerPath = fileURLToPath(
  new URL('../../../../components/layout/AppHeader.vue', import.meta.url),
)

describe('AppHeader responsive search actions', () => {
  const source = readFileSync(headerPath, 'utf8')

  it('excludes the standalone search action from the desktop action list', () => {
    expect(source).toContain(
      "const desktopActions = computed(() => actions.value.filter((action) => action.key !== 'search'))",
    )
    expect(source).toContain(
      '<template v-for="action in desktopActions" :key="action.key">',
    )
  })

  it('keeps the mobile action list wired to the search action', () => {
    expect(source).toContain(
      "const mobileActions = computed(() => actions.value.filter((action) => action.key !== 'account'))",
    )
    expect(source).toContain(
      '<template v-for="action in mobileActions" :key="action.key">',
    )
    expect(source).toContain(
      "{ key: 'search', icon: 'i-lucide-search', label: t('common.actions.search'), onSelect: () => ui.openSearch() }",
    )
  })

  it('centers the desktop navigation with equal outer grid tracks', () => {
    expect(source).toContain(
      'class="container flex h-14 items-center justify-between md:grid md:grid-cols-[1fr_auto_1fr]"',
    )
    expect(source).toContain(
      'class="flex items-center gap-1 md:justify-self-end"',
    )
  })
})
