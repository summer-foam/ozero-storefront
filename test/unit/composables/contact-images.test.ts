import { effectScope } from 'vue'
import { describe, expect, it } from 'vitest'
import { useContactImages } from '../../../composables/useContactImages'

const file = (name = 'glove.jpg', size = 20) => new File([new Uint8Array(size)], name, { type: 'image/jpeg' })
const compressed = async (source: File) => ({ file: source, compressed: true })

describe('contact image selection', () => {
  it('keeps five images, rejects a sixth and allows replacement after removal', async () => {
    const scope = effectScope()
    const images = scope.run(() => useContactImages(compressed))!
    await images.addFiles(Array.from({ length: 5 }, (_, i) => file(`${i}.jpg`)))
    expect(images.images.value).toHaveLength(5)
    await images.addFiles([file('six.jpg')])
    expect(images.error.value).toBe('tooManyFiles')
    expect(images.images.value).toHaveLength(5)
    images.removeImage(images.images.value[0]!.id)
    await images.addFiles([file('replacement.jpg')])
    expect(images.images.value.at(-1)!.file.name).toBe('replacement.jpg')
    scope.stop()
  })

  it('enforces the total after compression at the 10 MB boundary', async () => {
    const scope = effectScope()
    const images = scope.run(() => useContactImages(compressed))!
    await images.addFiles([file('a.jpg', 5_000_000), file('b.jpg', 5_000_000)])
    expect(images.totalBytes.value).toBe(10_000_000)
    await images.addFiles([file('c.jpg', 1)])
    expect(images.error.value).toBe('tooLarge')
    expect(images.images.value).toHaveLength(2)
    scope.stop()
  })

  it('does not commit a partial batch when compression fails', async () => {
    const scope = effectScope()
    const images = scope.run(() => useContactImages(async source => {
      if (source.name === 'bad.jpg') throw new Error('compressionFailed')
      return compressed(source)
    }))!
    await images.addFiles([file('existing.jpg')])
    await images.addFiles([file('good.jpg'), file('bad.jpg')])
    expect(images.images.value.map(image => image.file.name)).toEqual(['existing.jpg'])
    expect(images.processing.value).toBe(false)
    expect(images.error.value).toBe('compressionFailed')
    scope.stop()
  })

  it('ignores a compression result after the owning scope is disposed', async () => {
    let finish!: (value: { file: File; compressed: boolean }) => void
    const scope = effectScope()
    const images = scope.run(() => useContactImages(() => new Promise(resolve => { finish = resolve })))!
    const pending = images.addFiles([file()])
    scope.stop()
    finish({ file: file(), compressed: true })
    await pending
    expect(images.images.value).toEqual([])
  })
})
