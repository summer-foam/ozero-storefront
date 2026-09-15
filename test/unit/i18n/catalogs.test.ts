import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  checkLocaleCatalogs,
  checkSourceMessageKeys,
  checkVueStaticCopy,
} from '../../../scripts/i18n-check.mjs'

function fixture(catalogs: Record<string, Record<string, unknown>>) {
  const root = mkdtempSync(join(tmpdir(), 'ozero-i18n-'))
  for (const [locale, messages] of Object.entries(catalogs)) {
    const directory = join(root, locale)
    mkdirSync(directory, { recursive: true })
    writeFileSync(join(directory, 'common.json'), JSON.stringify(messages))
  }
  return root
}

describe('locale catalog checker', () => {
  it('compares unique plural variables while still rejecting missing or extra variables', () => {
    const root = fixture({
      en: { common: { count: '{count} item for {name} | {count} items for {name}', bad: '{count} items' } },
      ko: { common: { count: '{name}님의 상품 {count}개', bad: '{total}개' } },
    })
    expect(checkLocaleCatalogs({ root, locales: ['en', 'ko'], domains: ['common'] })).toEqual([
      'ko/common.json: interpolation mismatch at common.bad (expected count; received total)',
    ])
  })
  it('accepts catalogs with identical non-empty leaf keys', () => {
    const root = fixture({
      en: { common: { retry: 'Retry', greeting: 'Hello {name}' } },
      ja: { common: { retry: '再試行', greeting: 'こんにちは、{name}' } },
      ko: { common: { retry: '다시 시도', greeting: '안녕하세요, {name}' } },
    })

    expect(checkLocaleCatalogs({ root, locales: ['en', 'ja', 'ko'], domains: ['common'] })).toEqual([])
  })

  it('reports missing, extra, blank, and interpolation mismatches', () => {
    const root = fixture({
      en: { common: { retry: 'Retry', greeting: 'Hello {name}' } },
      ja: { common: { retry: '', greeting: 'こんにちは' } },
      ko: { common: { retry: '다시 시도', extra: 'Extra', greeting: '안녕하세요, {name}' } },
    })

    expect(checkLocaleCatalogs({ root, locales: ['en', 'ja', 'ko'], domains: ['common'] })).toEqual([
      'ja/common.json: blank value at common.retry',
      'ja/common.json: interpolation mismatch at common.greeting (expected name; received none)',
      'ko/common.json: extra key common.extra',
    ])
  })

  it('reports blank English source values instead of treating them as valid keys', () => {
    const root = fixture({
      en: { common: { retry: '   ' } },
      ja: { common: { retry: '再試行' } },
    })

    expect(checkLocaleCatalogs({ root, locales: ['en', 'ja'], domains: ['common'] })).toContain(
      'en/common.json: blank value at common.retry',
    )
  })

  it('flags untranslated Japanese and Korean copy while allowing approved product names', () => {
    const root = fixture({
      en: { common: { retry: 'Retry', brand: 'OZERO' } },
      ja: { common: { retry: 'Retry', brand: 'OZERO' } },
      ko: { common: { retry: 'Retry', brand: 'OZERO' } },
    })

    expect(checkLocaleCatalogs({
      root,
      locales: ['en', 'ja', 'ko'],
      domains: ['common'],
      identicalAllowlist: ['common.brand'],
    })).toEqual([
      'ja/common.json: suspicious untranslated value at common.retry',
      'ko/common.json: suspicious untranslated value at common.retry',
    ])
  })

  it('reports message keys referenced by source but missing from English catalogs', () => {
    const root = fixture({
      en: { common: { retry: 'Retry' } },
    })
    const sourceRoot = join(root, 'source')
    mkdirSync(sourceRoot)
    writeFileSync(join(sourceRoot, 'Example.vue'), "<p>{{ $t('common.retry') }} {{ $t('common.missing') }}</p>")

    expect(checkSourceMessageKeys({ sourceRoot, catalogRoot: root, domains: ['common'] })).toEqual([
      'Example.vue: missing English message key common.missing',
    ])
  })

  it('finds visible Vue text and translatable static attributes but ignores bindings', () => {
    const root = fixture({ en: { common: { retry: 'Retry' } } })
    const sourceRoot = join(root, 'source')
    mkdirSync(sourceRoot)
    writeFileSync(
      join(sourceRoot, 'Example.vue'),
      '<template><button aria-label="Close dialog">Retry order</button><p>{{ message }}</p></template>',
    )

    expect(checkVueStaticCopy({ sourceRoot })).toEqual([
      'Example.vue: static aria-label "Close dialog"',
      'Example.vue: static text "Retry order"',
    ])
  })
})
