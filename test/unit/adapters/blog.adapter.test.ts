import { describe, it, expect } from 'vitest'
import { mapBlogPostSummary, mapBlogPost } from '../../../services/adapters/blog.adapter'

describe('mapBlogPostSummary', () => {
  it('maps backend fields to the stable summary shape', () => {
    expect(mapBlogPostSummary({ id: 2, keyName: 'hello', title: 'Hello' })).toEqual({
      id: '2',
      slug: 'hello',
      title: 'Hello',
    })
  })

  it('falls back through the slug and title chains', () => {
    expect(mapBlogPostSummary({ id: 2, name: 'N' })).toEqual({ id: '2', slug: '2', title: 'N' })
  })

  it('returns safe defaults for empty input', () => {
    expect(mapBlogPostSummary(undefined)).toEqual({ id: '', slug: '', title: '' })
  })

  it('returns safe defaults for malformed unknown input', () => {
    expect(mapBlogPostSummary('not a post')).toEqual({ id: '', slug: '', title: '' })
  })
})

describe('mapBlogPost', () => {
  it('extends the summary with content', () => {
    expect(mapBlogPost({ id: 2, title: 'T', content: 'body' })).toMatchObject({
      id: '2',
      title: 'T',
      content: 'body',
    })
  })

  it('falls back to details for content', () => {
    expect(mapBlogPost({ id: 2, details: 'd' }).content).toBe('d')
  })

  it('defaults content to empty string', () => {
    expect(mapBlogPost({ id: 2 }).content).toBe('')
  })
})
