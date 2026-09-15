import assert from 'node:assert/strict'

// Explicit opt-in; creates disposable guest carts, never an order or payment.
// Logs only country/status/currency evidence, never cart IDs or checkout URLs.
if (!process.argv.includes('--live')) throw new Error('Pass --live to test the configured Shopify store.')
const base = process.env.CART_SMOKE_BASE_URL || 'http://localhost:3031'
const shipping = process.argv.includes('--shipping')
const markets = [
  { country: 'US', language: 'EN', city: 'New York', provinceCode: 'NY', zip: '10012' },
  { country: 'JP', language: 'JA', city: 'Chiyoda-ku', provinceCode: 'JP-13', zip: '100-0001' },
  { country: 'KR', language: 'KO', city: 'Seoul', provinceCode: 'KR-11', zip: '04524' },
]

async function request(path, body) {
  const response = await fetch(new URL(path, base), {
    ...(body ? {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: new URL(base).origin, 'x-ozero-session': 'guest' },
      body: JSON.stringify(body),
    } : {}),
    signal: AbortSignal.timeout(60000),
  })
  if (!response.ok) throw new Error(`${path.split('?')[0]} returned HTTP ${response.status}`)
  return response.json()
}

function verifyCart(cart, country) {
  assert.ok(cart?.id, 'Missing cart')
  assert.equal(cart.buyerCountryCode, country)
  assert.equal(cart.currency, 'USD')
  assert.ok(cart.items.length > 0, 'Expected test item')
  assert.ok(cart.items.every(item => item.currency === 'USD'))
  assert.ok(cart.costCurrencyCodes?.length && cart.costCurrencyCodes.every(code => code === 'USD'))
}

const catalog = await request('/api/shopify/catalog?operation=products&first=10')
const product = catalog.products.find(item => item.available)
assert.ok(product, 'No available test product')
const detail = await request(`/api/shopify/catalog?operation=product&handle=${encodeURIComponent(product.slug)}`)
const variant = detail.product?.variants.find(item => item.available)
assert.ok(variant, 'No available test variant')

for (const market of markets) {
  let cart
  const context = { country: market.country, language: market.language }
  try {
    cart = (await request('/api/shopify/cart', { operation: 'create', variantId: variant.skuId, quantity: 1, ...context })).cart
    verifyCart(cart, market.country)
    const result = await request('/api/shopify/checkout', { cartId: cart.id, ...context })
    assert.ok(result.cart.id === cart.id, 'Checkout must use the same guest cart')
    verifyCart(result.cart, market.country)
    assert.equal(new URL(result.checkoutUrl).protocol, 'https:')
    cart = result.cart
    console.log(JSON.stringify({ country: market.country, language: market.language, currency: 'USD', checkout: 'prepared' }))
    if (shipping) {
      // Synthetic address inputs test postal-zone rates only, not deliverability.
      const result = await request('/api/shopify/shipping', {
        cartId: cart.id, ...context, expectedBuyerCountryCode: market.country,
        address: { address1: '1 Test Street', city: market.city, provinceCode: market.provinceCode, zip: market.zip, countryCode: market.country },
      })
      if (result.cart) cart = result.cart
      console.log(JSON.stringify({ country: market.country, shipping: result.estimate.status, reason: result.estimate.reason, currency: result.estimate.currency }))
      assert.equal(result.estimate.status, 'ready', 'No shipping quote for the test postal zone')
      assert.equal(result.estimate.currency, 'USD')
    }
  } finally {
    for (const item of cart?.items ?? []) {
      await request('/api/shopify/cart', { operation: 'remove', cartId: cart.id, lineId: item.id, ...context })
    }
    if (cart) console.log(JSON.stringify({ country: market.country, cleanup: 'test cart lines removed' }))
  }
}
