import { createError, getHeader, type H3Event } from 'h3'

export interface JsonMutationPolicy {
  allowedOrigin: string
  maxBytes: number
}

function requestError(statusCode: number, statusMessage: string) {
  return createError({ statusCode, statusMessage, message: statusMessage })
}

function configuredOrigin(allowedOrigin: string): string {
  try {
    const url = new URL(allowedOrigin)
    if (url.origin !== allowedOrigin) throw new Error('Origin must not include credentials, paths, query, or fragments.')
    return url.origin
  }
  catch {
    throw requestError(503, 'Request security is unavailable.')
  }
}

function configuredByteLimit(maxBytes: number): number {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) throw requestError(503, 'Request security is unavailable.')
  return maxBytes
}

export function assertJsonMutationRequest(event: H3Event, policy: JsonMutationPolicy): void {
  const expectedOrigin = configuredOrigin(policy.allowedOrigin)
  configuredByteLimit(policy.maxBytes)
  if (getHeader(event, 'origin') !== expectedOrigin) throw requestError(403, 'Request forbidden.')
  if (getHeader(event, 'sec-fetch-site')?.toLowerCase() === 'cross-site') throw requestError(403, 'Request forbidden.')
  if (getHeader(event, 'content-type')?.split(';', 1)[0]?.trim().toLowerCase() !== 'application/json') {
    throw requestError(415, 'JSON is required.')
  }
}

export async function readBoundedJsonBody<T>(event: H3Event, maxBytes: number): Promise<T> {
  const limit = configuredByteLimit(maxBytes)
  const declaredHeader = getHeader(event, 'content-length')
  if (declaredHeader !== undefined) {
    if (!/^\d+$/.test(declaredHeader)) throw requestError(400, 'Invalid request.')
    const declaredBytes = Number(declaredHeader)
    if (!Number.isSafeInteger(declaredBytes)) throw requestError(413, 'Request body is too large.')
    if (declaredBytes > limit) throw requestError(413, 'Request body is too large.')
  }

  const chunks: Buffer[] = []
  let actualBytes = 0
  for await (const value of event.node.req.iterator({ destroyOnReturn: false })) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
    actualBytes += chunk.length
    if (actualBytes > limit) {
      event.node.req.resume()
      throw requestError(413, 'Request body is too large.')
    }
    chunks.push(chunk)
  }

  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T
  }
  catch {
    throw requestError(400, 'Invalid JSON request.')
  }
}

export async function readBoundedJson<T>(event: H3Event, policy: JsonMutationPolicy): Promise<T> {
  assertJsonMutationRequest(event, policy)
  return readBoundedJsonBody<T>(event, policy.maxBytes)
}
