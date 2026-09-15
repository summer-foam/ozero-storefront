import assert from 'node:assert/strict'

// Creates an isolated guest cart only. No order/payment and no merchant setting changes.
if (!process.argv.includes('--live')) throw new Error('Pass --live to test the configured Shopify store.')
const base = process.env.CART_SMOKE_BASE_URL || 'http://localhost:3108'
let cart
async function request(path, body) {
  const response = await fetch(new URL(path, base), {
    ...(body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(45000),
  })
  if (!response.ok) throw new Error(`Shipping smoke request failed with HTTP ${response.status}`)
  return response.json()
}
try {
  const catalog = await request('/api/shopify/catalog?operation=products&first=10')
  const product = catalog.products.find(item => item.available)
  assert.ok(product, 'No available test product')
  const detail = await request(`/api/shopify/catalog?operation=product&handle=${encodeURIComponent(product.slug)}`)
  const variant = detail.product?.variants.find(item => item.available)
  assert.ok(variant, 'No available test variant')
  cart = (await request('/api/shopify/cart', { operation: 'create', variantId: variant.skuId, quantity: 1, country: 'US' })).cart
  assert.ok(cart?.id?.includes('?key='), 'Expected complete guest cart identifier')
  // Public example from Shopify's address API documentation, not customer data.
  const address = { address1: '131 Greene Street', city: 'New York', provinceCode: 'NY', zip: '10012', countryCode: 'US' }
  for (const address2 of ['Suite 1', '']) {
    const result = await request('/api/shopify/shipping', { cartId: cart.id, country: 'US', language: 'EN', expectedBuyerCountryCode: 'US', address: { ...address, address2 } })
    assert.equal(result.cart?.id, cart.id, 'Expected refreshed original guest cart')
    cart = result.cart
    assert.equal(result.estimate.currency, 'USD')
    assert.equal(result.estimate.status, 'ready', `Quotation unavailable: ${result.estimate.reason || 'unknown'}`)
    assert.ok(Number.isSafeInteger(result.estimate.amountCents))
    console.log(JSON.stringify({ check: address2 ? 'address-add' : 'address-update', status: result.estimate.status, amountCents: result.estimate.amountCents, groups: result.estimate.groups.length, isFrom: result.estimate.isFrom }))
  }
} finally {
  if (cart?.items?.length) {
    for (const item of [...cart.items]) await request('/api/shopify/cart', { operation: 'remove', cartId: cart.id, lineId: item.id, country: 'US' })
    console.log('PASS cleanup: removed only the disposable test cart lines')
  }
}
