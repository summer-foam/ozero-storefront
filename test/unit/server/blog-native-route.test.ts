import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({ accessible: true, blog: 'journal', slug: 'care-guide' }))
vi.mock('~~/config/blog', () => ({ isBlogAccessible: () => state.accessible }))
vi.mock('h3', async (original) => ({
  ...await original<typeof import('h3')>(),
  defineEventHandler: (handler: unknown) => handler,
  getRouterParam: (_event: unknown, key: 'blog' | 'slug') => state[key],
  setResponseHeader: vi.fn(),
  sendRedirect: (_event: unknown, location: string, statusCode: number) => ({ location, statusCode }),
}))
vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => ({ blogHandle: 'journal', public: { blogPreview: true } }) }))
const { default: handler } = await import('../../../server/routes/blogs/[blog]/[slug].get')
const run = () => handler({} as Parameters<typeof handler>[0])

describe('Shopify native blog alias', () => {
  beforeEach(() => Object.assign(state, { accessible: true, blog: 'journal', slug: 'care-guide' }))

  it('permanently redirects the configured blog to the English canonical path', () => {
    expect(run()).toEqual({ location: '/blog/care-guide', statusCode: 301 })
  })

  it('rejects other containers and disabled publication', () => {
    state.blog = 'news'
    expect(run).toThrow(expect.objectContaining({ statusCode: 404 }))
    state.blog = 'journal'
    state.accessible = false
    expect(run).toThrow(expect.objectContaining({ statusCode: 404 }))
  })

  it('rejects paths that could escape the article segment', () => {
    for (const slug of ['', '.', '..', 'a/b', 'a\\b', 'a\n']) {
      state.slug = slug
      expect(run).toThrow(expect.objectContaining({ statusCode: 404 }))
    }
    state.slug = 'article?preview=true'
    expect(run()).toEqual({ location: '/blog/article%3Fpreview%3Dtrue', statusCode: 301 })
  })
})
