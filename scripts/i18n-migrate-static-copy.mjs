import { readFile, readdir, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { parse } from 'vue/compiler-sfc'

const ROOTS = ['app', 'components']
const ATTRIBUTES = new Set(['alt', 'aria-label', 'placeholder', 'title'])
const ALLOWLIST = new Set(['OZERO', 'PayPal', 'Stripe Express', 'MOCK-PENDING', 'shopper@example.com', 'SKU:'])

async function vueFiles(root) {
  const entries = await readdir(root, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(root, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.isFile() && entry.name.endsWith('.vue') ? [path] : []
  }))
  return nested.flat()
}

function hasWords(value) {
  return /\p{L}{2,}/u.test(value)
}

function collect(node, output, file) {
  if (node.type === 2) {
    const value = node.content.trim().replace(/\s+/g, ' ')
    if (hasWords(value) && !ALLOWLIST.has(value)) {
      const raw = node.loc.source
      output.push({
        file,
        kind: 'text',
        value,
        start: node.loc.start.offset,
        end: node.loc.end.offset,
        leading: raw.match(/^\s*/)?.[0] ?? '',
        trailing: raw.match(/\s*$/)?.[0] ?? '',
      })
    }
  }

  if (node.type === 1) {
    for (const prop of node.props ?? []) {
      if (prop.type !== 6 || !ATTRIBUTES.has(prop.name) || !prop.value) continue
      const value = prop.value.content.trim()
      if (!hasWords(value) || ALLOWLIST.has(value)) continue
      output.push({
        file,
        kind: prop.name,
        value,
        start: prop.loc.start.offset,
        end: prop.loc.end.offset,
      })
    }
  }

  for (const child of node.children ?? []) collect(child, output, file)
}

function hash(value) {
  let result = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index)
    result = Math.imul(result, 16777619)
  }
  return (result >>> 0).toString(36)
}

function keyFor(value) {
  const words = value.toLowerCase().match(/[a-z\d]+/g) ?? ['copy']
  const [first = 'copy', ...rest] = words.slice(0, 8)
  const readable = `${first}${rest.map(word => `${word[0]?.toUpperCase() ?? ''}${word.slice(1)}`).join('')}`
  return `${readable.slice(0, 64)}_${hash(value)}`
}

const translations = JSON.parse(await readFile('scripts/i18n-ja-static-copy.json', 'utf8'))
const files = (await Promise.all(ROOTS.map(vueFiles))).flat()
const occurrences = []

for (const file of files) {
  const source = await readFile(file, 'utf8')
  const { descriptor } = parse(source, { filename: file })
  if (descriptor.template?.ast) collect(descriptor.template.ast, occurrences, file)
}

const values = [...new Set(occurrences.map(item => item.value))].sort((a, b) => a.localeCompare(b))
const missing = values.filter(value => !translations[value])
const extra = Object.keys(translations).filter(value => !values.includes(value))
if (missing.length || extra.length) {
  if (missing.length) console.error(`Missing Japanese translations:\n${missing.join('\n')}`)
  if (extra.length) console.error(`Unused Japanese translations:\n${extra.join('\n')}`)
  process.exit(1)
}

const english = {}
const japanese = {}
for (const value of values) {
  const key = keyFor(value)
  english[key] = value
  japanese[key] = translations[value]
}

await writeFile('i18n/locales/en/copy.json', `${JSON.stringify({ copy: english }, null, 2)}\n`)
await writeFile('i18n/locales/ja/copy.json', `${JSON.stringify({ copy: japanese }, null, 2)}\n`)

let changedFiles = 0
for (const file of files) {
  const edits = occurrences.filter(item => item.file === file)
  if (!edits.length) continue
  let source = await readFile(file, 'utf8')
  for (const edit of edits.sort((a, b) => b.start - a.start)) {
    const key = `copy.${keyFor(edit.value)}`
    const replacement = edit.kind === 'text'
      ? `${edit.leading}{{ $t('${key}') }}${edit.trailing}`
      : `:${edit.kind}="$t('${key}')"`
    source = `${source.slice(0, edit.start)}${replacement}${source.slice(edit.end)}`
  }
  await writeFile(file, source)
  changedFiles += 1
}

console.log(`Migrated ${occurrences.length} occurrences (${values.length} unique) in ${changedFiles} Vue files.`)
console.log(`Catalogs: ${relative('.', 'i18n/locales/en/copy.json')}, ${relative('.', 'i18n/locales/ja/copy.json')}`)
