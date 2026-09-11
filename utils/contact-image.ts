export const CONTACT_SOURCE_MAX_BYTES = 20_000_000
export const CONTACT_SOURCE_BATCH_BYTES = 50_000_000
export const CONTACT_IMAGE_TARGET_BYTES = 2_000_000
export const CONTACT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export interface CompressedContactImage { file: File; compressed: boolean }

/** One worker per image bounds memory and lets callers cancel without blocking the UI. */
export function compressContactImage(file: File, signal?: AbortSignal): Promise<CompressedContactImage> {
  if (signal?.aborted) return Promise.reject(new Error('cancelled'))
  if (typeof Worker === 'undefined') return Promise.resolve({ file, compressed: false })
  return new Promise((resolve, reject) => {
    let worker: Worker
    try {
      worker = new Worker(new URL('../app/workers/contact-image.worker.js', import.meta.url), { type: 'module' })
    } catch {
      reject(new Error('compressionFailed'))
      return
    }
    const cleanup = () => { clearTimeout(timer); worker.terminate(); signal?.removeEventListener('abort', abort) }
    const abort = () => { cleanup(); reject(new Error('cancelled')) }
    const timer = setTimeout(() => { cleanup(); reject(new Error('compressionFailed')) }, 30_000)
    signal?.addEventListener('abort', abort, { once: true })
    worker.onerror = () => { cleanup(); reject(new Error('compressionFailed')) }
    worker.onmessageerror = () => { cleanup(); reject(new Error('compressionFailed')) }
    worker.onmessage = ({ data }) => {
      cleanup()
      if (data?.unsupported) { resolve({ file, compressed: false }); return }
      if (!(data?.blob instanceof Blob) || !data.blob.size || data.blob.size > CONTACT_IMAGE_TARGET_BYTES
        || !CONTACT_IMAGE_TYPES.includes(data.blob.type as typeof CONTACT_IMAGE_TYPES[number])) {
        reject(new Error('compressionFailed'))
        return
      }
      const extension = data.blob.type === 'image/png' ? 'png' : data.blob.type === 'image/webp' ? 'webp' : 'jpg'
      const name = file.name.replace(/\.[^.]+$/, '').slice(0, 100) || 'photo'
      resolve({ file: new File([data.blob], `${name}.${extension}`, { type: data.blob.type }), compressed: true })
    }
    try { worker.postMessage({ id: 1, file, maxBytes: CONTACT_IMAGE_TARGET_BYTES }) }
    catch { cleanup(); reject(new Error('compressionFailed')) }
  })
}

export async function contactImageBase64(file: File): Promise<string> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 8192) chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 8192)))
  return btoa(chunks.join(''))
}

export function formatContactImageSize(bytes: number): string {
  return bytes < 1_000_000 ? `${Math.max(1, Math.ceil(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(2)} MB`
}
