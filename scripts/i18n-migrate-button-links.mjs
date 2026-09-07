import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parse } from 'vue/compiler-sfc'

async function vueFiles(root) {
  const entries = await readdir(root, { withFileTypes: true })
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(root, entry.name)
    if (entry.isDirectory()) return vueFiles(path)
    return entry.isFile() && entry.name.endsWith('.vue') ? [path] : []
  }))
  return nested.flat()
}

function collect(node, edits) {
  if (node.type === 1 && node.tag === 'UButton') {
    for (const prop of node.props ?? []) {
      if (prop.type !== 6 || prop.name !== 'to' || !prop.value?.content.startsWith('/')) continue
      const path = prop.value.content.replaceAll("'", "\\'")
      edits.push({
        start: prop.loc.start.offset,
        end: prop.loc.end.offset,
        value: `:to="localePath('${path}')"`,
      })
    }
  }
  for (const child of node.children ?? []) collect(child, edits)
}

let changedFiles = 0
let changedLinks = 0
for (const root of ['app', 'components']) {
  for (const file of await vueFiles(root)) {
    const source = await readFile(file, 'utf8')
    const { descriptor } = parse(source, { filename: file })
    if (!descriptor.template?.ast || !descriptor.scriptSetup) continue

    const edits = []
    collect(descriptor.template.ast, edits)
    if (!edits.length) continue

    if (!source.includes('const localePath = useLocalePath()')) {
      edits.push({
        start: descriptor.scriptSetup.loc.start.offset,
        end: descriptor.scriptSetup.loc.start.offset,
        value: '\nconst localePath = useLocalePath()',
      })
    }

    let next = source
    for (const edit of edits.sort((a, b) => b.start - a.start)) {
      next = `${next.slice(0, edit.start)}${edit.value}${next.slice(edit.end)}`
    }
    await writeFile(file, next)
    changedFiles += 1
    changedLinks += edits.filter(edit => edit.end > edit.start).length
  }
}

console.log(`Migrated ${changedLinks} button links in ${changedFiles} Vue files.`)
