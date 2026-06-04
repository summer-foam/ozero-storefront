import { describe, it, expect } from 'vitest'
import { normalizeImageUrl } from '../../../utils/image'

describe('normalizeImageUrl', () => {
  it('returns the url when provided', () => {
    expect(normalizeImageUrl('https://cdn/x.jpg')).toBe('https://cdn/x.jpg')
  })

  it('falls back to placeholder when undefined', () => {
    expect(normalizeImageUrl()).toBe('/image/placeholder.png')
  })

  it('falls back to placeholder for empty string', () => {
    expect(normalizeImageUrl('')).toBe('/image/placeholder.png')
  })
})
