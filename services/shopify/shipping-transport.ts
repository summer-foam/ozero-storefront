/** Shopify currently uses the path/data @defer protocol; incremental is also accepted. */
type JsonObject = Record<string, unknown>
const invalid = () => new Error('Shopify returned an incomplete or invalid response')
function object(value: unknown): value is JsonObject { return !!value && typeof value === 'object' && !Array.isArray(value) }
function assertSafe(value: unknown): void {
  if (!value || typeof value !== 'object') return
  for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw invalid()
    assertSafe(child)
  }
}
function patch(root: JsonObject, part: JsonObject): void {
  if (Array.isArray(part.errors) && part.errors.length) throw invalid()
  if (!Array.isArray(part.path) || !object(part.data)) throw invalid()
  let target: unknown = root.data
  for (const key of part.path) {
    if ((typeof key !== 'string' && typeof key !== 'number') || ['__proto__', 'constructor', 'prototype'].includes(String(key)) || !target || typeof target !== 'object' || !Object.prototype.hasOwnProperty.call(target, key)) throw invalid()
    target = (target as JsonObject)[key]
  }
  if (!object(target)) throw invalid()
  Object.assign(target, part.data)
}

export async function readShopifyResponse(response: Response, bounds: { maxBytes?: number; timeoutMs?: number } = {}): Promise<unknown> {
  const maxBytes = bounds.maxBytes ?? 2_000_000
  const reader = response.body?.getReader()
  if (!response.ok || !reader) throw invalid()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const text = await Promise.race([
      (async () => {
        let bytes = 0
        let result = ''
        const decoder = new TextDecoder('utf-8', { fatal: true })
        while (true) {
          const chunk = await reader.read()
          if (chunk.done) break
          bytes += chunk.value.byteLength
          if (bytes > maxBytes) throw invalid()
          result += decoder.decode(chunk.value, { stream: true })
        }
        return result + decoder.decode()
      })(),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(invalid()), bounds.timeoutMs ?? 20_000) }),
    ])
    const type = response.headers.get('content-type') || ''
    if (!type.toLowerCase().startsWith('multipart/mixed')) {
      const payload: unknown = JSON.parse(text)
      if (object(payload) && payload.hasNext === true) throw invalid()
      return payload
    }
    const boundary = /boundary=(?:"([^"]+)"|([^;\s]+))/i.exec(type)
    const token = boundary?.[1] ?? boundary?.[2]
    if (!token || token.length > 100) throw invalid()
    const sections = text.split(`--${token}`)
    if (sections[0]?.trim() || sections.at(-1)?.trim() !== '--') throw invalid()
    let result: JsonObject | undefined
    let complete = false
    for (const section of sections.slice(1, -1)) {
      if (complete) throw invalid()
      const separator = section.indexOf('\r\n\r\n')
      if (separator < 0 || !/content-type:\s*application\/json/i.test(section.slice(0, separator))) throw invalid()
      const part: unknown = JSON.parse(section.slice(separator + 4).trim())
      if (!object(part)) throw invalid()
      assertSafe(part)
      if (Array.isArray(part.errors) && part.errors.length) throw invalid()
      if (!result) {
        if (!object(part.data) || part.path !== undefined) throw invalid()
        result = part
      } else if (Array.isArray(part.incremental)) {
        for (const entry of part.incremental) { if (!object(entry)) throw invalid(); patch(result, entry) }
      } else if (part.path !== undefined) patch(result, part)
      else if (part.hasNext !== false) throw invalid()
      complete = part.hasNext === false
    }
    if (!result || !complete) throw invalid()
    result.hasNext = false
    return result
  } finally {
    if (timer) clearTimeout(timer)
    void reader.cancel().catch(() => {})
  }
}
