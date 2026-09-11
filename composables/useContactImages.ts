import { computed, getCurrentScope, onScopeDispose, ref, shallowRef } from 'vue'
import { CONTACT_MAX_ATTACHMENT_BYTES, CONTACT_MAX_FILES } from '~~/utils/contact'
import { compressContactImage, CONTACT_IMAGE_TYPES, CONTACT_SOURCE_BATCH_BYTES, CONTACT_SOURCE_MAX_BYTES } from '~~/utils/contact-image'

export interface ContactSelectedImage { id: number; file: File; originalBytes: number }

export function useContactImages(compress: typeof compressContactImage = compressContactImage) {
  const images = shallowRef<ContactSelectedImage[]>([])
  const processing = ref(false)
  const progress = ref({ current: 0, total: 0 })
  const error = ref('')
  const uncompressed = ref(false)
  const totalBytes = computed(() => images.value.reduce((sum, image) => sum + image.file.size, 0))
  let sequence = 0
  let generation = 0
  let controller: AbortController | undefined

  async function addFiles(files: File[]) {
    if (processing.value || !files.length) return
    error.value = ''
    if (images.value.length + files.length > CONTACT_MAX_FILES) { error.value = 'tooManyFiles'; return }
    if (files.some(file => !CONTACT_IMAGE_TYPES.includes(file.type as typeof CONTACT_IMAGE_TYPES[number]) || !file.size)) { error.value = 'fileType'; return }
    if (files.some(file => file.size > CONTACT_SOURCE_MAX_BYTES) || files.reduce((sum, file) => sum + file.size, 0) > CONTACT_SOURCE_BATCH_BYTES) { error.value = 'sourceTooLarge'; return }
    processing.value = true
    const current = ++generation
    controller = new AbortController()
    const batch: ContactSelectedImage[] = []
    let fallback = false
    try {
      for (const [index, source] of files.entries()) {
        progress.value = { current: index + 1, total: files.length }
        const result = await compress(source, controller.signal)
        if (current !== generation) return
        if (!result.file.size || !CONTACT_IMAGE_TYPES.includes(result.file.type as typeof CONTACT_IMAGE_TYPES[number])) throw new Error('compressionFailed')
        batch.push({ id: ++sequence, file: result.file, originalBytes: source.size })
        fallback ||= !result.compressed
      }
      if (totalBytes.value + batch.reduce((sum, image) => sum + image.file.size, 0) > CONTACT_MAX_ATTACHMENT_BYTES) throw new Error('tooLarge')
      images.value = [...images.value, ...batch]
      uncompressed.value ||= fallback
    } catch (value) {
      if (current !== generation) return
      error.value = value instanceof Error && value.message === 'tooLarge' ? 'tooLarge' : 'compressionFailed'
    } finally {
      if (current === generation) { processing.value = false; controller = undefined }
    }
  }
  function removeImage(id: number) {
    if (processing.value) return
    images.value = images.value.filter(image => image.id !== id)
    error.value = ''
    if (!images.value.length) uncompressed.value = false
  }
  function clearImages() {
    generation++
    controller?.abort()
    controller = undefined
    images.value = []
    processing.value = false
    error.value = ''
    uncompressed.value = false
  }
  if (getCurrentScope()) onScopeDispose(clearImages)
  return { images, processing, progress, error, uncompressed, totalBytes, addFiles, removeImage, clearImages }
}
