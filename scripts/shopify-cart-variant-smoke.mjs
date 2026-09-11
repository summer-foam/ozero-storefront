import assert from 'node:assert/strict'

// Explicit opt-in; creates and cleans up its own cart. Never creates an order.
if (!process.argv.includes('--live')) throw new Error('Pass --live to verify an isolated Shopify cart.')
const base = process.env.CART_SMOKE_BASE_URL || 'http://127.0.0.1:3099'
let cart

async function request(path, body) {
  const response = await fetch(new URL(path, base), {
    ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(45000),
  })
  assert.equal(response.status, 200, `Unexpected HTTP status for ${path.split('?')[0]}`)
  return response.json()
}

async function mutate(body) {
  const response = await request('/api/shopify/cart', body)
  assert.ok(response.cart?.id)
  cart = response.cart
  return cart
}

try {
  const catalog = await request('/api/shopify/catalog?operation=products&first=12&country=US&language=EN')
  let variants
  for (const card of catalog.products.filter(product => product.available)) {
    const detail = await request(`/api/shopify/catalog?operation=product&productId=${encodeURIComponent(card.id)}&country=US&language=EN`)
    assert.equal(detail.product?.id, card.id)
    const available = detail.product.variants.filter(variant => variant.available)
    if (available.length >= 2) { variants = available; break }
  }
  assert.ok(variants?.length >= 2, 'Need a published product with two available variants')
  console.log('PASS product ID lookup and selectable variants')
  const [first, second] = variants
  await mutate({ operation: 'create', variantId: first.skuId, quantity: 2, country: 'US' })
  const id = cart.id
  await mutate({ operation: 'update', cartId: id, lineId: cart.items[0].id, variantId: second.skuId, quantity: 2 })
  assert.equal(cart.items.length, 1)
  assert.equal(cart.items[0].skuId, second.skuId)
  assert.equal(cart.items[0].quantity, 2)
  assert.ok(cart.total != null && cart.items[0].price >= 0)
  console.log('PASS variant replacement preserves quantity and returns authoritative amounts')
  await mutate({ operation: 'add', cartId: id, variantId: first.skuId, quantity: 1 })
  const firstLine = cart.items.find(item => item.skuId === first.skuId)
  assert.ok(firstLine)
  await mutate({ operation: 'update', cartId: id, lineId: firstLine.id, variantId: second.skuId, quantity: 1 })
  assert.equal(cart.items.length, 1)
  assert.equal(cart.items[0].skuId, second.skuId)
  assert.equal(cart.items[0].quantity, 3)
  console.log('PASS replacement into an existing SKU merges quantities')
  const restored = await request('/api/shopify/cart', { operation: 'get', cartId: id })
  assert.equal(restored.cart.items[0].quantity, 3)
  assert.equal(restored.cart.items[0].skuId, second.skuId)
  console.log('PASS server restoration retains the replacement')
} finally {
  if (cart?.id) {
    const latest = await request('/api/shopify/cart', { operation: 'get', cartId: cart.id })
    cart = latest.cart
    for (const item of [...(cart?.items ?? [])]) await mutate({ operation: 'remove', cartId: cart.id, lineId: item.id })
    assert.equal(cart?.items.length ?? 0, 0)
    console.log('PASS cleaned up only this test cart')
  }
}
