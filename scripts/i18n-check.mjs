import { readFileSync, readdirSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'vue/compiler-sfc'

function flattenMessages(value, prefix = '', result = new Map()) {
  if (typeof value === 'string') {
    result.set(prefix, value)
    return result
  }

  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    result.set(prefix, value)
    return result
  }

  for (const [key, child] of Object.entries(value)) {
    flattenMessages(child, prefix ? `${prefix}.${key}` : key, result)
  }
  return result
}

function interpolationNames(value) {
  if (typeof value !== 'string') return []
  // Languages can use different plural branches and repeat variables within them.
  return [...new Set([...value.matchAll(/\{([\w-]+)\}/g)].map(match => match[1]))].sort()
}

export function checkLocaleCatalogs({ root, locales, domains, identicalAllowlist = [] }) {
  const errors = []
  const catalogs = new Map()
  const allowedIdenticalKeys = new Set(identicalAllowlist)

  for (const locale of locales) {
    const entries = new Map()
    for (const domain of domains) {
      const relativePath = `${locale}/${domain}.json`
      const messages = JSON.parse(readFileSync(resolve(root, relativePath), 'utf8'))
      for (const [key, value] of flattenMessages(messages)) {
        entries.set(key, { value, relativePath })
      }
    }
    catalogs.set(locale, entries)
  }

  const [baseLocale, ...translatedLocales] = locales
  const base = catalogs.get(baseLocale) ?? new Map()

  for (const [key, entry] of base) {
    if (typeof entry.value !== 'string' || !entry.value.trim()) {
      errors.push(`${entry.relativePath}: blank value at ${key}`)
    }
  }

  for (const locale of translatedLocales) {
    const translated = catalogs.get(locale) ?? new Map()

    for (const [key, baseEntry] of base) {
      const entry = translated.get(key)
      if (!entry) {
        errors.push(`${locale}/${baseEntry.relativePath.split('/').at(-1)}: missing key ${key}`)
        continue
      }
      if (typeof entry.value !== 'string' || !entry.value.trim()) {
        errors.push(`${entry.relativePath}: blank value at ${key}`)
      }
      const expected = interpolationNames(baseEntry.value)
      const received = interpolationNames(entry.value)
      if (expected.join(',') !== received.join(',')) {
        errors.push(
          `${entry.relativePath}: interpolation mismatch at ${key} `
          + `(expected ${expected.join(',') || 'none'}; received ${received.join(',') || 'none'})`,
        )
      }
      if (
        (locale === 'ja' || locale === 'ko')
        && typeof baseEntry.value === 'string'
        && entry.value.trim() === baseEntry.value.trim()
        && /[A-Za-z]{2,}/.test(entry.value)
        && !allowedIdenticalKeys.has(key)
      ) {
        errors.push(`${entry.relativePath}: suspicious untranslated value at ${key}`)
      }
    }

    for (const [key, entry] of translated) {
      if (!base.has(key)) errors.push(`${entry.relativePath}: extra key ${key}`)
    }
  }

  return errors.sort()
}

const TRANSLATABLE_ATTRIBUTES = new Set(['alt', 'aria-label', 'placeholder', 'title'])

function hasStaticWords(value) {
  return /\p{L}{2,}/u.test(value)
}

function collectVueStaticCopy(node, output, file, allowlist) {
  if (node.type === 2) {
    const value = node.content.trim().replace(/\s+/g, ' ')
    if (hasStaticWords(value) && !allowlist.has(value)) {
      output.push(`${file}: static text "${value}"`)
    }
  }

  if (node.type === 1) {
    for (const prop of node.props ?? []) {
      if (prop.type !== 6 || !TRANSLATABLE_ATTRIBUTES.has(prop.name) || !prop.value) continue
      const value = prop.value.content.trim()
      if (hasStaticWords(value) && !allowlist.has(value)) {
        output.push(`${file}: static ${prop.name} "${value}"`)
      }
    }
  }

  for (const child of node.children ?? []) collectVueStaticCopy(child, output, file, allowlist)
}

export function checkVueStaticCopy({ sourceRoot, allowlist = [] }) {
  const errors = []
  const allowedValues = new Set(allowlist)
  for (const file of sourceFiles(sourceRoot).filter(path => path.endsWith('.vue'))) {
    const source = readFileSync(file, 'utf8')
    const { descriptor } = parse(source, { filename: file })
    if (!descriptor.template?.ast) continue
    const relativePath = relative(sourceRoot, file).replaceAll('\\', '/')
    collectVueStaticCopy(descriptor.template.ast, errors, relativePath, allowedValues)
  }
  return errors.sort()
}

function sourceFiles(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(root, entry.name)
    if (entry.isDirectory()) return sourceFiles(path)
    return /\.(?:ts|vue)$/.test(entry.name) ? [path] : []
  })
}

export function checkSourceMessageKeys({ sourceRoot, catalogRoot, domains }) {
  const englishKeys = new Set()
  for (const domain of domains) {
    const messages = JSON.parse(readFileSync(resolve(catalogRoot, 'en', `${domain}.json`), 'utf8'))
    for (const key of flattenMessages(messages).keys()) englishKeys.add(key)
  }

  const errors = []
  const keyPattern = /(?:\$t|\bt)\(\s*['"]([a-z][\w.-]+)['"]/g
  for (const file of sourceFiles(sourceRoot)) {
    const source = readFileSync(file, 'utf8')
    for (const match of source.matchAll(keyPattern)) {
      if (!englishKeys.has(match[1])) {
        errors.push(`${relative(sourceRoot, file).replaceAll('\\', '/')}: missing English message key ${match[1]}`)
      }
    }
  }
  return [...new Set(errors)].sort()
}

const isCli = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isCli) {
  const root = resolve(process.cwd(), 'i18n/locales')
  const { ENABLED_STOREFRONT_MARKETS } = await import('../config/storefront-markets.ts')
  const locales = ENABLED_STOREFRONT_MARKETS.map(market => market.locale)
  const domains = ['common', 'commerce', 'account', 'content', 'copy']
  const errors = checkLocaleCatalogs({
    root,
    locales,
    domains,
    identicalAllowlist: ['common.brand', 'content.home.onlyAtOzero'],
  })
  for (const sourceRoot of ['app', 'components', 'composables', 'data', 'config', 'utils', 'services']) {
    errors.push(...checkSourceMessageKeys({
      sourceRoot: resolve(process.cwd(), sourceRoot),
      catalogRoot: root,
      domains,
    }))
  }
  for (const sourceRoot of ['app', 'components']) {
    errors.push(...checkVueStaticCopy({
      sourceRoot: resolve(process.cwd(), sourceRoot),
      allowlist: ['OZERO', 'PayPal', 'Stripe Express', 'MOCK-PENDING', 'shopper@example.com', 'SKU:'],
    }))
  }

  if (errors.length) {
    console.error(errors.join('\n'))
    process.exitCode = 1
  }
  else {
    console.log('i18n catalogs are complete and consistent')
  }
}
