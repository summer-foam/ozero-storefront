/** Read-only SSR check against a running build. No cart writes or checkout requests. */
import assert from 'node:assert/strict'

const base = new URL(process.argv[2] || 'http://127.0.0.1:3026')
const handle = process.argv[3]
if (!['http:', 'https:'].includes(base.protocol)) throw new Error('Expected an HTTP(S) base URL')
if (handle && !/^[a-z0-9-]+$/.test(handle)) throw new Error('Expected a product handle')

async function read(path) {
  const response = await fetch(new URL(path, base), {
    signal: AbortSignal.timeout(30_000),
    redirect: 'manual',
    headers: { 'accept-language': 'ko-KR,ko;q=0.9', cookie: 'i18n_redirected=ko' },
  })
  return { response, html: await response.text() }
}

function attribute(tag, name) {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`, 'i'))?.[1]
}

let checked = 0
for (const [prefix, language] of [['', 'en-US'], ['/ko', 'ko-KR'], ['/ja', 'ja-JP']]) {
  for (const suffix of ['', '/collections/all', '/cart', ...(handle ? [`/product/${handle}`] : [])]) {
    const path = `${prefix}${suffix}` || '/'
    const { response, html } = await read(path)
    assert.equal(response.status, 200, `${path}: status`)
    assert.equal(response.headers.get('location'), null, `${path}: unexpected locale redirect`)
    assert.equal(attribute(html.match(/<html\b[^>]*>/i)?.[0] || '', 'lang'), language, `${path}: language`)
    const tags = html.match(/<(?:meta|link)\b[^>]*>/gi) || []
    const canonical = tags.find(tag => attribute(tag, 'rel') === 'canonical')
    assert.ok(canonical, `${path}: canonical missing`)
    assert.equal(new URL(attribute(canonical, 'href')).pathname.replace(/\/$/, '') || '/', path, `${path}: canonical`)
    const robots = tags.find(tag => attribute(tag, 'name') === 'robots')
    const directives = attribute(robots || '', 'content') || ''
    const header = response.headers.get('x-robots-tag') || ''
    const noindex = Boolean(prefix) || suffix === '/cart'
    for (const [source, value] of [['meta', directives], ['header', header]]) {
      assert.equal(/\bnoindex\b/.test(value), noindex, `${path}: ${source} indexing policy`)
    }
    if (suffix === '/cart') {
      assert.match(response.headers.get('cache-control') || '', /private.*no-store/, `${path}: cart cache`)
      assert.match(header, /nofollow/, `${path}: cart follow policy`)
    }
    if (noindex) {
      assert.equal(tags.filter(tag => attribute(tag, 'rel') === 'alternate' && attribute(tag, 'hreflang')).length, 0, `${path}: preview/private hreflang`)
    }
    console.log(`PASS ${path} (${language}; ${header})`)
    checked++
  }
}

for (const [path, status] of [
  ['/api/shopify/catalog?operation=products&first=1&country=KR&language=JA', 400],
  ['/product/definitely-missing-i18n-smoke-20260914', 404],
]) {
  const { response } = await read(path)
  assert.equal(response.status, status, `${path}: status`)
  console.log(`PASS ${path} (${status})`)
  checked++
}
for (const path of ['/ko.md', '/ja.md', '/cart.md', '/ko/cart.md', '/ja/cart/index.md']) {
  const { response } = await read(path)
  assert.equal(response.status, 200, `${path}: Markdown status`)
  assert.match(response.headers.get('x-robots-tag') || '', /noindex/, `${path}: Markdown indexing`)
  if (path.includes('cart')) {
    assert.match(response.headers.get('cache-control') || '', /private.*no-store/, `${path}: Markdown private cache`)
    assert.match(response.headers.get('x-robots-tag') || '', /nofollow/, `${path}: Markdown private links`)
  }
  console.log(`PASS ${path} (Markdown response policy)`)
  checked++
}
console.log(`Passed ${checked} read-only HTTP checks. Product pages ${handle ? 'included' : 'not checked; pass a product handle as the second argument'}.`)
