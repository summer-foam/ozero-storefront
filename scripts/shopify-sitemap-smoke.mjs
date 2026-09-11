import assert from 'node:assert/strict'

// Read-only check against a running Nuxt server configured with useMock=false.
const base = process.env.SITEMAP_SMOKE_BASE_URL || 'http://localhost:3000'
const json = async (path) => {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(60000) })
  assert.equal(response.status, 200, `JSON request failed: ${path}`)
  return response.json()
}
const text = async (path) => {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(60000) })
  assert.equal(response.status, 200, `Page request failed: ${path}`)
  return response.text()
}
const xmlLocs = xml => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
const source = await json('/api/__sitemap__/urls')
assert.ok(Array.isArray(source))
assert.equal(new Set(source.map(entry => entry.loc)).size, source.length, 'Duplicate source URLs')

const index = await text('/sitemap.xml')
const xmlPages = index.includes('<sitemapindex')
  ? await Promise.all(xmlLocs(index).map(url => text(new URL(url).pathname)))
  : [index]
const productBlocks = xmlPages.flatMap(xml => [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map(match => match[1]).filter(block => /<loc>[^<]*\/product\//.test(block)))
assert.equal(productBlocks.length, source.length, 'XML/source product counts differ')

for (const entry of source) {
  const matches = productBlocks.filter(block => new URL(xmlLocs(block)[0]).pathname === entry.loc)
  assert.equal(matches.length, 1, `Missing/duplicate XML entry: ${entry.loc}`)
  const block = matches[0]
  const url = new URL(xmlLocs(block)[0])
  assert.ok(!url.hostname.endsWith('.myshopify.com'), 'Expected the Nuxt site domain')
  assert.ok(entry.lastmod && block.includes('<lastmod>'), 'Missing Shopify lastmod')
  for (const alternate of entry.alternatives) {
    assert.ok(block.includes(`hreflang="${alternate.hreflang}"`), 'Missing hreflang')
    assert.ok(block.includes(`${alternate.href}"`), 'Missing alternate path')
  }
}

for (const market of [
  { prefix: '', country: 'US', language: 'EN' },
  { prefix: '/ja', country: 'JP', language: 'JA' },
]) {
  const catalogPaths = new Set()
  const cursors = new Set()
  let after = ''
  let pages = 0
  do {
    const query = new URLSearchParams({ operation: 'products', first: '2', country: market.country, language: market.language })
    if (after) query.set('after', after)
    const catalog = await json(`/api/shopify/catalog?${query}`)
    pages++
    for (const product of catalog.products) catalogPaths.add(`${market.prefix}/product/${product.slug}`)
    if (!catalog.pageInfo.hasNextPage) break
    after = catalog.pageInfo.endCursor
    assert.ok(after && !cursors.has(after), 'Invalid catalog pagination')
    cursors.add(after)
  } while (after)
  const sitemapPaths = source.filter(entry => market.prefix ? entry.loc.startsWith('/ja/') : !entry.loc.startsWith('/ja/'))
    .map(entry => entry.loc).sort()
  assert.deepEqual(sitemapPaths, [...catalogPaths].sort(), `Market catalog mismatch: ${market.country}`)
  if (sitemapPaths.length) {
    const path = sitemapPaths[0]
    const html = await text(path)
    const canonicalTag = html.match(/<link\b[^>]*rel="canonical"[^>]*>/)?.[0]
    const canonical = canonicalTag?.match(/href="([^"]+)"/)?.[1]
    assert.ok(canonical, 'Missing PDP canonical')
    const canonicalUrl = new URL(canonical)
    assert.equal(canonicalUrl.pathname, path)
    const sitemapUrl = new URL(xmlLocs(productBlocks.find(block => new URL(xmlLocs(block)[0]).pathname === path))[0])
    assert.equal(canonicalUrl.origin, sitemapUrl.origin, 'Sitemap/PDP domain mismatch')
  }
  console.log(`PASS ${market.country}: ${sitemapPaths.length} products, ${pages} catalog pages, XML and sample PDP canonical`)
}
console.log(`PASS ${source.length} product URLs across ${xmlPages.length} XML sitemaps; lastmod and hreflang present`)
