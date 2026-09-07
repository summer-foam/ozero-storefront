import { readdir, readFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { parse } from 'vue/compiler-sfc'

const ROOTS = ['app', 'components']
const TRANSLATABLE_ATTRIBUTES = new Set(['alt', 'aria-label', 'placeholder', 'title'])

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
  return /[A-Za-z]{2,}/.test(value)
}

function visit(node, output, file) {
  if (node.type === 2) {
    const value = node.content.trim().replace(/\s+/g, ' ')
    if (hasWords(value)) output.push({ file, kind: 'text', value })
  }

  if (node.type === 1) {
    for (const prop of node.props ?? []) {
      if (prop.type !== 6 || !TRANSLATABLE_ATTRIBUTES.has(prop.name) || !prop.value) continue
      const value = prop.value.content.trim()
      if (hasWords(value)) output.push({ file, kind: prop.name, value })
    }
  }

  for (const child of node.children ?? []) visit(child, output, file)
}

const output = []
for (const root of ROOTS) {
  for (const file of await vueFiles(root)) {
    const source = await readFile(file, 'utf8')
    const { descriptor } = parse(source, { filename: file })
    if (descriptor.template?.ast) visit(descriptor.template.ast, output, relative('.', file))
  }
}

if (process.argv.includes('--short')) {
  const unique = [...new Set(output.map(item => item.value))]
    .filter(value => value.length <= 60)
    .sort((a, b) => a.localeCompare(b))
  process.stdout.write(`${unique.join('\n')}\n`)
}
else if (process.argv.includes('--summary')) {
  const unique = new Set(output.map(item => item.value))
  console.log(`Found ${output.length} static-string occurrences (${unique.size} unique) still outside catalogs.`)
}
else {
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`)
}
