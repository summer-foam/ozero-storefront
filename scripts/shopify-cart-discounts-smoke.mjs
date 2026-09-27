import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

// Requires the project's supported Node runtime and installed Nuxt dependencies.
// Resolve Nuxt's existing jiti dependency under pnpm without adding a package;
// native Node TypeScript loading does not resolve the application's ~~ alias.
const require = createRequire(import.meta.url)
const nuxtRequire = createRequire(require.resolve('nuxt/package.json'))
const { createJiti } = nuxtRequire('jiti')
const jiti = createJiti(import.meta.url, {
  alias: { '~~': fileURLToPath(new URL('../', import.meta.url)) },
  tryNative: false,
})
const { buildShopifyCartMutation } = await jiti.import('../server/utils/shopify/cart.ts')
const { mapShopifyCart } = await jiti.import('../services/adapters/shopify-cart.adapter.ts')

// Creates its own disposable cart, never reads browser cart tokens, and never
// submits checkout or creates/modifies merchant discount rules.
if (!process.argv.includes('--live')) throw new Error('Pass --live to test an isolated cart against the configured Shopify store.')
process.loadEnvFile(process.env.CART_SMOKE_ENV_FILE || '.env.development')
const domain = (process.env.NUXT_SHOPIFY_STORE_DOMAIN || '').replace(/^https?:\/\//, '').replace(/\/$/, '')
const token = process.env.NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN
assert.ok(domain && token, 'Shopify Storefront configuration is required')
const version = process.env.NUXT_SHOPIFY_STOREFRONT_API_VERSION || '2026-07'
const code = process.env.CART_SMOKE_DISCOUNT_CODE
assert.ok(code, 'Set CART_SMOKE_DISCOUNT_CODE to an active test discount before running this smoke test')
const country = process.env.CART_SMOKE_COUNTRY || 'US'

async function query(query, variables = {}) {
  const response = await fetch(`https://${domain}/api/${version}/graphql.json`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'Shopify-Storefront-Private-Token': token },
    body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(30000),
  })
  assert.equal(response.status, 200, `Storefront HTTP ${response.status}`)
  const payload = await response.json()
  assert.ok(!payload.errors?.length, JSON.stringify(payload.errors?.map(error => error.message)))
  return payload.data
}

const names = { get: 'cart', create: 'cartCreate', discount: 'cartDiscountCodesUpdate', update: 'cartLinesUpdate', remove: 'cartLinesRemove' }
async function cartOperation(input) {
  const operation = buildShopifyCartMutation(input)
  const data = await query(operation.query, operation.variables)
  const payload = data[names[input.operation]]
  assert.ok(payload, `${input.operation}: missing cart response`)
  if (input.operation === 'get') return mapShopifyCart(payload)
  assert.equal(payload.userErrors?.length || 0, 0, JSON.stringify(payload.userErrors?.map(error => error.message)))
  assert.ok(payload.cart, `${input.operation}: missing cart`)
  return mapShopifyCart(payload.cart)
}

let cartId
let lineId
try {
  const data = await query('query { products(first: 10) { nodes { variants(first: 10) { nodes { id availableForSale } } } } }')
  const variant = data.products.nodes.flatMap(product => product.variants.nodes).find(item => item.availableForSale)
  assert.ok(variant, 'At least one available variant is needed')
  const created = await cartOperation({ operation: 'create', variantId: variant.id, quantity: 1, country })
  cartId = created.id; lineId = created.items[0]?.id
  assert.ok(cartId && lineId)
  assert.ok(created.total != null && created.items[0].lineTotal != null)
  console.log(`PASS create: ${country}, ${created.currency}, subtotal=${created.itemsSubtotal}, total=${created.total}`)

  const invalidCode = `OZERO_TEST_INVALID_${Date.now()}`
  const invalid = await cartOperation({ operation: 'discount', cartId, discountCodes: [invalidCode] })
  assert.ok(!invalid.discountCodes.some(entry => entry.code === invalidCode && entry.applicable))
  console.log('PASS inapplicable code is not reported as applied')

  const applied = await cartOperation({ operation: 'discount', cartId, discountCodes: [code] })
  const applicable = applied.discountCodes.some(entry => entry.code.toUpperCase() === code.toUpperCase() && entry.applicable)
  console.log(`${applicable ? 'PASS' : 'UNVERIFIED'} configured discount applicability; item discount=${applied.discountTotal}, shipping discount=${applied.shippingDiscountTotal}, total=${applied.total}`)
  const restored = await cartOperation({ operation: 'get', cartId })
  assert.deepEqual(restored.discountCodes, applied.discountCodes)
  assert.equal(restored.total, applied.total)
  console.log('PASS remote restoration preserves codes and totals')

  const updated = await cartOperation({ operation: 'update', cartId, lineId, quantity: 2 })
  assert.equal(updated.items[0].quantity, 2)
  assert.ok(updated.total != null)
  console.log(`PASS quantity recalculation: subtotal=${updated.itemsSubtotal}, discount=${updated.discountTotal}, total=${updated.total}`)
  const removed = await cartOperation({ operation: 'discount', cartId, discountCodes: [] })
  assert.deepEqual(removed.discountCodes, [])
  assert.ok(removed.checkoutUrl?.startsWith('https://'))
  console.log('PASS remove codes; fresh checkout URL present (not visited)')
} finally {
  if (cartId && lineId) {
    const empty = await cartOperation({ operation: 'remove', cartId, lineId })
    assert.equal(empty.items.length, 0)
    console.log('PASS cleanup: isolated test cart emptied')
  }
}
