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
const supported = { 5: ['Color', 'Colour'], 6: ['Size'] }
assert.deepEqual(first.spec.facets.map(facet => facet.id), Object.keys(supported), 'Choose a collection with both colour and size facets, in order')
for (const facet of first.spec.facets) {
  assert.ok(supported[facet.id].includes(facet.optionName) && facet.name, 'Invalid option name or missing facet label')
  assert.ok(facet.values.length, 'Empty facet must be omitted')
  assert.ok(facet.values.every(value => value.id.trim() && value.label.trim()), 'Missing canonical value or label')
  assert.equal(new Set(facet.values.map(value => value.id)).size, facet.values.length, 'Duplicate facet values')
}
const products = await all()
assert.ok(products.length, 'Choose a non-empty collection')
console.log(`PASS dynamic facets, total and cursor pagination: ${products.length} products`)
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
const [colorFacet, sizeFacet] = first.spec.facets
const color = colorFacet.values[0].id
const secondColor = colorFacet.values[1]?.id
const size = sizeFacet.values[0].id
const hasColor = (product, color) => product.colors.some(value => value.id === color)
const hasSize = (product, size) => product.sizes.some(value => value.id === size)
const cases = [
  ['Available', [{ available: true }], p => p.available],
  ['Empty price range', [{ price: { min: 999999, max: 1000000 } }], () => false],
  [color, [option(colorFacet.optionName, color)], p => hasColor(p, color)],
  [size, [option(sizeFacet.optionName, size)], p => hasSize(p, size)],
  [`${color} + ${size}`, [option(colorFacet.optionName, color), option(sizeFacet.optionName, size)], p => hasColor(p, color) && hasSize(p, size)],
]
if (secondColor) cases.push([`${color} OR ${secondColor}`, [option(colorFacet.optionName, color), option(colorFacet.optionName, secondColor)], p => hasColor(p, color) || hasColor(p, secondColor)])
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
