/* Runs only in a dedicated Worker: image decoding and encoding never block form input. */
self.onmessage = async ({ data }) => {
  const { id, file, maxBytes } = data
  if (typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined'
    || typeof OffscreenCanvas.prototype.convertToBlob !== 'function') {
    self.postMessage({ id, unsupported: true })
    return
  }
  let bitmap
  try {
    if (!(file instanceof Blob) || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
      || !file.size || file.size > 20_000_000 || maxBytes !== 2_000_000) throw new Error('Invalid image')
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 50_000_000) throw new Error('Image dimensions too large')
    let scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height))
    const canvas = new OffscreenCanvas(1, 1)
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    for (let attempt = 0; attempt < 4; attempt++) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      // Re-encoding strips metadata. JPEG's white background preserves transparent product photos.
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const quality of [0.86, 0.76, 0.64]) {
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality })
        if (blob.size > 0 && blob.size <= maxBytes) {
          self.postMessage({ id, blob })
          return
        }
      }
      scale *= 0.75
    }
    throw new Error('Image cannot fit the attachment limit')
  } catch {
    self.postMessage({ id, error: 'compressionFailed' })
  } finally {
    bitmap?.close()
  }
}
