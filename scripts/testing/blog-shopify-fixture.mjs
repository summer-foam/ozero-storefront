/**
 * TEST ONLY. Explicit Node --import / NODE_OPTIONS preload; never import in runtime.
 * Only the exact fictional host below is intercepted. Other fetches pass through.
 * This exercises Nuxt SSR with upstream fixtures, not real Shopify integration.
 */
const host = 'blog-fixture.myshopify.com'
const originalFetch = globalThis.fetch.bind(globalThis)
const article = {
  id: 'gid://shopify/Article/900000001',
  handle: 'fixture-care',
  title: 'SSR fixture glove care',
  contentHtml: '<h2 id="fixture-washing">Wash your gloves</h2><p>SSR fixture body: wash gently in cool water.</p><h3 id="fixture-drying">Dry your gloves</h3><p>SSR fixture body: air dry away from direct heat.</p>',
  excerpt: 'An isolated SSR fixture for glove care.',
  publishedAt: '2025-01-15T12:00:00Z',
  tags: ['category:care'],
  authorV2: { name: 'OZERO' },
  image: null,
  seo: { title: 'SSR fixture glove care', description: 'An isolated SSR fixture for glove care.' },
}
const cursor = 'Zml4dHVyZS1jYXJl'

globalThis.fetch = async function blogFixtureFetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : String(input))
  if (url.hostname !== host) return originalFetch(input, init)

  // Never send an unhandled request to the fictional host over the network.
  const request = new Request(input, init)
  if (request.signal.aborted) throw request.signal.reason
  if (url.protocol !== 'https:' || url.port || !/^\/api\/\d{4}-\d{2}\/graphql\.json$/.test(url.pathname)
    || url.search || request.method !== 'POST') throw new Error('[blog fixture] Unexpected endpoint or method')
  if (request.headers.get('Shopify-Storefront-Private-Token') !== 'fixture') throw new Error('[blog fixture] Expected test token "fixture"')
  const { query, variables = {} } = await request.json()
  const operation = typeof query === 'string' ? /^\s*query\s+(\w+)\b/.exec(query)?.[1] : undefined
  if (variables.handle !== 'journal') throw new Error('[blog fixture] Expected blog handle "journal"')
  let data
  if (operation === 'Journal') {
    if (variables.after || variables.before) throw new Error('[blog fixture] Pagination beyond the single fixture page is unsupported')
    const nodes = !variables.query || variables.query === 'tag:"category:care" AND tag_not:"category:buying-guides"' ? [article] : []
    data = { blog: { articles: { nodes, pageInfo: {
      hasNextPage: false, hasPreviousPage: false,
      startCursor: nodes.length ? cursor : null, endCursor: nodes.length ? cursor : null,
    } } } }
  } else if (operation === 'JournalArticle') {
    data = { blog: { articleByHandle: variables.slug === article.handle ? article : null } }
  } else if (operation === 'JournalArticleProducts') {
    data = { blog: { articleByHandle: variables.slug === article.handle ? { relatedProducts: null } : null } }
  } else {
    throw new Error(`[blog fixture] Unsupported GraphQL operation: ${operation ?? 'unnamed'}`)
  }
  return Response.json({ data, extensions: { context: { country: 'US', language: 'EN' } } })
}
