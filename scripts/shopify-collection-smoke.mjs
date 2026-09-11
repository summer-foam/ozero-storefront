import assert from 'node:assert/strict'

// Read-only verification against the configured storefront. No Shopify mutations.
if (!process.argv.includes('--live')) throw new Error('Pass --live to verify the configured Shopify store.')
const base = process.env.COLLECTION_SMOKE_BASE_URL || 'http://localhost:3000'
const handle = process.env.COLLECTION_SMOKE_HANDLE || 'men'
async function page(filters = [], after, first = 12, sortKey) {
  const query = new URLSearchParams({ operation: 'collection', handle, first: String(first), country: 'US', language: 'EN' })
  if (filters.length) query.set('filters', JSON.stringify(filters))
  if (after) query.set('after', after)
  if (sortKey) query.set('sortKey', sortKey)
  const response = await fetch(`${base}/api/shopify/catalog?${query}`, { signal: AbortSignal.timeout(45000) })
  assert.equal(response.status, 200, `Collection query failed: ${query}`)
  return response.json()
}
async function all(filters = []) {
  const products = []
  const cursors = new Set()
  let after
  let total
  do {
    const result = await page(filters, after)
    total ??= result.totalCount
    assert.equal(result.totalCount, total, 'Total changed during pagination')
    products.push(...result.products)
    if (!result.pageInfo.hasNextPage) break
    after = result.pageInfo.endCursor
    assert.ok(after && !cursors.has(after), 'Missing/repeated cursor')
    cursors.add(after)
  } while (after)
  assert.equal(new Set(products.map(p => p.id)).size, products.length, 'Duplicate products')
  assert.equal(products.length, total, 'Count differs from all cursor pages')
  return products
}
const first = await page()
assert.deepEqual(first.spec.facets.map(f => [f.name, f.values.map(v => v.label)]), [
  ['Color', ['Black', 'Sand', 'Navy']], ['Size', ['S', 'M', 'L']],
])
const products = await all()
assert.ok(products.length, 'Choose a non-empty collection')
console.log(`PASS restored facets, total and cursor pagination: ${products.length} products`)
const details = []
for (let start = 0; start < products.length; start += 4) {
  details.push(...await Promise.all(products.slice(start, start + 4).map(async (product) => {
    const query = new URLSearchParams({ operation: 'product', handle: product.slug, country: 'US', language: 'EN' })
    const response = await fetch(`${base}/api/shopify/catalog?${query}`, { signal: AbortSignal.timeout(45000) })
    assert.equal(response.status, 200)
    return (await response.json()).product
  })))
}
const option = (name, value) => ({ variantOption: { name, value } })
const hasColor = (product, color) => product.colors.some(value => value.name === color)
const hasSize = (product, size) => product.sizes.some(value => value.label === size)
const cases = [
  ['Sand', [option('Color', 'Sand')], p => hasColor(p, 'Sand')],
  ['M', [option('Size', 'M')], p => hasSize(p, 'M')],
  ['Sand + M', [option('Color', 'Sand'), option('Size', 'M')], p => hasColor(p, 'Sand') && hasSize(p, 'M')],
  ['Black OR Navy', [option('Color', 'Black'), option('Color', 'Navy')], p => hasColor(p, 'Black') || hasColor(p, 'Navy')],
  ['Available', [{ available: true }], p => p.available],
  ['Empty price range', [{ price: { min: 999999, max: 1000000 } }], () => false],
]
for (const [label, filters, predicate] of cases) {
  const actual = await all(filters)
  const expected = details.filter(predicate)
  assert.deepEqual(actual.map(p => p.id).sort(), expected.map(p => p.id).sort(), `${label} differs from independently read product options`)
  console.log(`PASS ${label}: ${actual.length} products`)
}
for (const sortKey of ['COLLECTION_DEFAULT', 'BEST_SELLING', 'CREATED']) {
  const result = await page([], undefined, 12, sortKey)
  assert.equal(result.totalCount, products.length)
}
console.log('PASS all three collection sort modes')
