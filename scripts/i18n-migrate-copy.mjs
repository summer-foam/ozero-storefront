import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, normalize } from 'node:path'
import { parse } from 'vue/compiler-sfc'

const ATTRIBUTES = new Set(['aria-label', 'placeholder', 'title'])
const DOMAINS = ['common', 'commerce', 'account', 'content']

function flatten(value, prefix = '', output = new Map()) {
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof child === 'string') output.set(child, path)
    else if (child && typeof child === 'object') flatten(child, path, output)
  }
  return output
}

function domainFor(file) {
  const path = normalize(file).replaceAll('\\', '/')
  if (/\/(account|auth)\//.test(path) || /\/(login|register|forgot-password)\.vue$/.test(path)) return 'account'
  if (/\/(cart|checkout|collection|collections|product|search|order|orders|payment)\//.test(path)
    || /\/(cart|checkout)\.vue$/.test(path)) return 'commerce'
  if (/\/layout\//.test(path) || /\/layouts\//.test(path) || /\/error\.vue$/.test(path)) return 'common'
  return 'content'
}

async function vueFiles(root) {
  const entries = await readdir(root, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(root, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.isFile() && entry.name.endsWith('.vue') ? [path] : []
  }))
  return nested.flat()
}

function collect(node, source, dictionaries, edits) {
  if (node.type === 2) {
    const value = node.content.trim().replace(/\s+/g, ' ')
    const key = dictionaries.find(dictionary => dictionary.has(value))?.get(value)
    if (key) {
      const raw = node.loc.source
      const leading = raw.match(/^\s*/)?.[0] ?? ''
      const trailing = raw.match(/\s*$/)?.[0] ?? ''
      edits.push({
        start: node.loc.start.offset,
        end: node.loc.end.offset,
        value: `${leading}{{ $t('${key}') }}${trailing}`,
      })
    }
  }

  if (node.type === 1) {
    for (const prop of node.props ?? []) {
      if (prop.type !== 6 || !ATTRIBUTES.has(prop.name) || !prop.value) continue
      const value = prop.value.content.trim()
      const key = dictionaries.find(dictionary => dictionary.has(value))?.get(value)
      if (!key) continue
      edits.push({
        start: prop.loc.start.offset,
        end: prop.loc.end.offset,
        value: `:${prop.name}="$t('${key}')"`,
      })
    }
  }

  for (const child of node.children ?? []) collect(child, source, dictionaries, edits)
}

const dictionaries = {}
for (const domain of DOMAINS) {
  dictionaries[domain] = flatten(JSON.parse(await readFile(join('i18n', 'locales', 'en', `${domain}.json`), 'utf8')))
}

let changedFiles = 0
let changedStrings = 0
for (const root of ['app', 'components']) {
  for (const file of await vueFiles(root)) {
    const source = await readFile(file, 'utf8')
    const { descriptor } = parse(source, { filename: file })
    if (!descriptor.template?.ast) continue

    const domain = domainFor(file)
    const edits = []
    collect(descriptor.template.ast, source, [dictionaries[domain], dictionaries.common], edits)
    if (!edits.length) continue

    let next = source
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      next = `${next.slice(0, edit.start)}${edit.value}${next.slice(edit.end)}`
    }
    await writeFile(file, next)
    changedFiles += 1
    changedStrings += edits.length
  }
}

console.log(`Migrated ${changedStrings} static strings in ${changedFiles} Vue files.`)
