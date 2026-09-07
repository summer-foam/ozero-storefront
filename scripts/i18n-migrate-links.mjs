import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const SKIP = new Set([
  join('components', 'layout', 'AppHeader.vue'),
  join('components', 'layout', 'AppFooter.vue'),
])

async function vueFiles(root) {
  const entries = await readdir(root, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(root, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.isFile() && entry.name.endsWith('.vue') ? [path] : []
  }))
  return nested.flat()
}

let changed = 0
for (const root of ['app', 'components']) {
  for (const file of await vueFiles(root)) {
    if (SKIP.has(file)) continue
    const source = await readFile(file, 'utf8')
    const next = source
      .replace(/<NuxtLink(?=[\s>])/g, '<NuxtLinkLocale')
      .replaceAll('</NuxtLink>', '</NuxtLinkLocale>')
    if (source === next) continue
    await writeFile(file, next)
    changed += 1
  }
}

console.log(`Migrated locale-aware links in ${changed} Vue files.`)
