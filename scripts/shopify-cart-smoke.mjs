import assert from 'node:assert/strict'

// Explicit opt-in: creates an isolated cart in the configured Shopify store.
// Never prints cart credentials or checkout URLs and never creates an order.
if (!process.argv.includes('--live')) throw new Error('Pass --live to test the configured Shopify store.')
const base = process.env.CART_SMOKE_BASE_URL || 'http://localhost:3000'
let cart

async function request(path, body) {
  const response = await fetch(new URL(path, base), {
    ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(45000),
  })
  if (!response.ok) throw new Error(`Cart smoke request failed with HTTP ${response.status}`)
  return response.json()
}

async function mutate(body) {
  const result = await request('/api/shopify/cart', body)
  assert.ok(result.cart?.id, 'Expected a cart ID')
  cart = result.cart
  return cart
}

try {
  const catalog = await request('/api/shopify/catalog?operation=products&first=10')
  const product = catalog.products.find(product => product.available)
  assert.ok(product, 'No available product in the catalog')
  const detail = await request(`/api/shopify/catalog?operation=product&handle=${encodeURIComponent(product.slug)}`)
  const variant = detail.product?.variants.find(variant => variant.available)
  assert.ok(variant, 'No available variant')

  await mutate({ operation: 'create', variantId: variant.skuId, quantity: 1, country: 'US' })
  const id = cart.id
  assert.ok(id.includes('?key='), 'Expected the real Shopify cart secret parameter')
  console.log('Cart line ID format:', JSON.stringify({ resource: cart.items[0]?.id.split('/')[3], queryKeys: [...new URL(cart.items[0].id).searchParams.keys()] }))
  assert.equal(cart.items.find(item => item.skuId === variant.skuId)?.quantity, 1)
  console.log('PASS create: real cart ID with secret, quantity 1')

  await mutate({ operation: 'add', cartId: id, variantId: variant.skuId, quantity: 1 })
  assert.ok(cart.id === id, 'Adding must reuse the same cart')
  assert.equal(cart.items.find(item => item.skuId === variant.skuId)?.quantity, 2)
  assert.ok(cart.checkoutUrl)
  console.log('PASS add: same cart, quantity 2, checkout URL present')

  await mutate({ operation: 'get', cartId: id })
  assert.equal(cart.items.find(item => item.skuId === variant.skuId)?.quantity, 2)
  console.log('PASS restore: same cart contains quantity 2')

  await mutate({ operation: 'update', cartId: id, lineId: cart.items[0].id, quantity: 1 })
  assert.equal(cart.items[0]?.quantity, 1)
  console.log('PASS update: quantity 1')
} finally {
  if (cart?.items.length) {
    for (const item of [...cart.items]) {
      await mutate({ operation: 'remove', cartId: cart.id, lineId: item.id })
    }
    assert.equal(cart.items.length, 0)
    console.log('PASS cleanup: removed only this smoke test cart’s lines')
  }
}
