// Download pinned upstream TTFs and licenses. Builds use committed WOFF2s offline.
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../../', import.meta.url))
const output = path.resolve(process.argv[2] || path.join(root, 'tmp/noto-source'))
const sources = JSON.parse(await readFile(new URL('./sources.json', import.meta.url), 'utf8'))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
await mkdir(output, { recursive: true })
for (const tag of ['jp', 'kr']) {
  const source = sources[tag]
  for (const [file, url, checksum] of [
    [source.file, source.url, source.sha256],
    [`OFL-${tag}.txt`, source.licenseUrl, source.licenseSha256],
  ]) {
    const target = path.join(output, file)
    const cached = await readFile(target).catch(() => null)
    if (cached && hash(cached) === checksum) {
      console.log(`Verified ${file}`)
      continue
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(120_000) })
        if (!response.ok) throw new Error(`HTTP ${response.status}: ${url}`)
        const bytes = Buffer.from(await response.arrayBuffer())
        if (hash(bytes) !== checksum) throw new Error(`SHA256 mismatch: ${file}`)
        await writeFile(target, bytes)
        console.log(`Downloaded and verified ${file}`)
        break
      }
      catch (error) {
        if (attempt === 2) throw error
        console.log(`Retrying ${file}: ${error.message}`)
      }
    }
  }
}
