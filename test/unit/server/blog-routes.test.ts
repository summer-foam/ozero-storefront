import { readFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import * as h3 from 'h3'
import ts from 'typescript'
import { http, passthrough } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { server as mockServer } from '../../msw/server'
import { isBlogAccessible as realIsBlogAccessible } from '../../../config/blog'
import { parseBlogQuery } from '../../../server/utils/shopify/blog'
import { ShopifyConfigurationError } from '../../../services/shopify/storefront.client'
import { fetchBlogPage as realFetchBlogPage, fetchBlogPost as realFetchBlogPost } from '../../../services/shopify/blog'

const state = {
  enabled: false,
  runtime: {
    blogHandle: 'journal',
    public: { blogPreview: false as boolean | string, siteUrl: 'https://www.ozero.com' },
    shopify: { storeDomain: 'ozero.myshopify.com' },
  },
}
const fetchBlogPage = vi.fn()
const fetchBlogPost = vi.fn()
const createClient = vi.fn()

// import.meta.dev is a build-time constant. Compile the real route body for each
// mode, retaining real h3 handlers/query parsing and mocking only upstream I/O.
function loadRoute(file: string, dev: boolean): h3.EventHandler {
  const source = readFileSync(new URL(`../../../server/api/blog/${file}`, import.meta.url), 'utf8')
    .replace(/import\.meta\.dev/g, String(dev))
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const imports: Record<string, unknown> = {
    '~~/config/blog': { isBlogAccessible: (dev: boolean, preview: unknown) => state.enabled || realIsBlogAccessible(dev, preview) },
    '~~/services/shopify/blog': { fetchBlogPage, fetchBlogPost },
    '~~/server/utils/shopify/blog': { parseBlogQuery },
    '~~/services/shopify/storefront.client': { createConfiguredStorefrontGraphqlClient: createClient, ShopifyConfigurationError },
    'h3': h3,
    'nitropack/runtime': { useRuntimeConfig: () => state.runtime },
  }
  const exports: { default?: h3.EventHandler } = {}
  const globals = { ...h3, useRuntimeConfig: () => state.runtime }
  const evaluate = new Function('require', 'exports', ...Object.keys(globals), compiled)
  evaluate((id: string) => {
    if (!(id in imports)) throw new Error(`Unexpected route import: ${id}`)
    return imports[id]
  }, exports, ...Object.values(globals))
  if (!exports.default) throw new Error('Missing route handler')
  return exports.default
}

describe('Blog HTTP routes', () => {
  let server: Server | undefined
  let base: string
  const page = { posts: [], pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: null, endCursor: null } }

  async function start(dev: boolean) {
    const router = h3.createRouter()
    router.get('/api/blog', loadRoute('index.get.ts', dev))
    router.get('/api/blog/:slug', loadRoute('[slug].get.ts', dev))
    const app = h3.createApp()
    app.use(router)
    server = createServer(h3.toNodeListener(app))
    await new Promise<void>(resolve => server!.listen(0, '127.0.0.1', resolve))
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`
    mockServer.use(http.get(`${base}/*`, () => passthrough()))
  }

  async function get(path: string, status: number) {
    const response = await fetch(`${base}${path}`)
    expect(response.status).toBe(status)
    expect(response.headers.get('cache-control')).toBe('no-store')
    return response.json()
  }

  beforeEach(() => {
    state.enabled = false
    state.runtime.public.blogPreview = false
    fetchBlogPage.mockReset().mockResolvedValue(page)
    fetchBlogPost.mockReset().mockResolvedValue(null)
    createClient.mockReset().mockReturnValue({})
  })

  afterEach(async () => {
    if (server) {
      server.closeAllConnections()
      await new Promise<void>(resolve => server!.close(() => resolve()))
      server = undefined
    }
  })

  it.each([false, true])('returns 404 with publication disabled (dev=%s)', async (dev) => {
    await start(dev)
    await get('/api/blog', 404)
    await get('/api/blog/care', 404)
    expect(createClient).not.toHaveBeenCalled()
  })

  it.each([true, 'true'])('cannot bypass the production switch through runtime preview (%j) or query preview', async (preview) => {
    state.runtime.public.blogPreview = preview
    await start(false)
    await get('/api/blog?preview=true', 404)
    await get('/api/blog/care?preview=true', 404)
    expect(createClient).not.toHaveBeenCalled()
  })

  it('returns 503 for missing configuration during dev preview', async () => {
    state.runtime.public.blogPreview = true
    createClient.mockImplementation(() => { throw new ShopifyConfigurationError('private missing token') })
    await start(true)
    for (const path of ['/api/blog', '/api/blog/care']) {
      const body = await get(path, 503)
      expect(JSON.stringify(body)).not.toContain('private missing token')
    }
  })

  it('rejects invalid list queries and detail handles before upstream requests', async () => {
    state.enabled = true
    await start(false)
    for (const query of ['category=unknown', 'after=a&before=b', 'after=a&after=b', 'preview=true', `after=${'a'.repeat(1025)}`]) {
      await get(`/api/blog?${query}`, 400)
    }
    await get('/api/blog/invalid.handle', 400)
    expect(createClient).not.toHaveBeenCalled()
  })

  it('returns 404 for an absent article but 502 for any upstream error including upstream 404', async () => {
    state.enabled = true
    await start(false)
    await get('/api/blog/missing', 404)
    for (const error of [new Error('private upstream detail'), h3.createError({ statusCode: 404, statusMessage: 'private upstream detail' })]) {
      fetchBlogPost.mockRejectedValueOnce(error)
      const body = await get('/api/blog/care', 502)
      expect(JSON.stringify(body)).not.toContain('private upstream detail')
    }
    fetchBlogPage.mockRejectedValueOnce(new Error('private upstream detail'))
    expect(JSON.stringify(await get('/api/blog', 502))).not.toContain('private upstream detail')
  })

  it('returns 503 for a configured blog missing upstream', async () => {
    state.enabled = true
    fetchBlogPage.mockRejectedValueOnce(new ShopifyConfigurationError('Configured blog is unavailable'))
    fetchBlogPost.mockRejectedValueOnce(new ShopifyConfigurationError('Configured blog is unavailable'))
    await start(false)
    await get('/api/blog', 503)
    await get('/api/blog/care', 503)
  })

  it('maps oversized upstream article bodies to 502 on list and detail routes', async () => {
    state.enabled = true
    const article = { id: 'a1', handle: 'care', title: 'Care', contentHtml: '雪'.repeat(350_000), publishedAt: '2026-01-01T00:00:00Z', tags: [] }
    const query = vi.fn().mockResolvedValue({ blog: {
      articleByHandle: article,
      articles: { nodes: [article], pageInfo: { hasNextPage: false, hasPreviousPage: false, startCursor: 'a', endCursor: 'a' } },
    } })
    createClient.mockReturnValue({ query })
    fetchBlogPage.mockImplementation(realFetchBlogPage)
    fetchBlogPost.mockImplementation(realFetchBlogPost)
    await start(false)
    for (const path of ['/api/blog', '/api/blog/care']) {
      expect(JSON.stringify(await get(path, 502))).not.toContain('exceeds size limit')
    }
    expect(query).toHaveBeenCalledTimes(2)
  })

  it.each([true, 'true'])('returns successful dev preview responses with no-store (preview=%j)', async (preview) => {
    state.runtime.public.blogPreview = preview
    const article = { id: 'article-1', slug: 'care', title: 'Care' }
    fetchBlogPost.mockResolvedValueOnce(article)
    await start(true)
    expect(await get('/api/blog?category=care&after=cursor', 200)).toEqual(page)
    expect(fetchBlogPage).toHaveBeenCalledWith({}, 'journal', { category: 'care', after: 'cursor' }, ['ozero.myshopify.com', 'www.ozero.com'])
    expect(await get('/api/blog/care', 200)).toEqual(article)
  })
})
