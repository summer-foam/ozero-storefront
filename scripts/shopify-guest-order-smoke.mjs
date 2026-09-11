import assert from 'node:assert/strict'

// Read-only HTTP checks against a running build. No Shopify write or real customer email is sent.
// Only GUEST_ORDER_SMOKE_LIVE=1 submits a syntactically valid synthetic lookup to Shopify.
const base = process.env.GUEST_ORDER_SMOKE_BASE_URL || 'http://127.0.0.1:4178'
const privateHeaders = response => {
  assert.equal(response.headers.get('cache-control'), 'private, no-store')
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer')
  const robots = response.headers.get('x-robots-tag') || ''
  assert.match(robots, /(?:^|[,\s])noindex(?:$|[,\s])/)
  assert.match(robots, /(?:^|[,\s])nofollow(?:$|[,\s])/)
}
for (const path of ['/orders/track', '/orders/1001', '/ja/orders/track', '/ja/orders/1001']) {
  const response = await fetch(new URL(path, base), { redirect: 'manual' })
  assert.equal(response.status, 200)
  privateHeaders(response)
  const html = await response.text()
  assert.ok(html.includes('track-order-email'))
  console.log('PASS guest page:', path)
}
const redirect = await fetch(new URL('/ja/orders/1001?email=guest-check%40example.invalid', base), { redirect: 'manual' })
assert.equal(redirect.status, 302)
assert.equal(redirect.headers.get('location'), '/ja/orders/1001')
privateHeaders(redirect)
console.log('PASS legacy email removal')

const invalid = await fetch(new URL('/api/shopify/orders/track', base), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"orderNumber":"1001"}' })
assert.equal(invalid.status, 400)
privateHeaders(invalid)
const crossOrigin = await fetch(new URL('/api/shopify/orders/track', base), { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://untrusted.example.invalid' }, body: '{}' })
assert.equal(crossOrigin.status, 403)
privateHeaders(crossOrigin)
console.log('PASS private request rejection')

// Opt-in live authorization check: only a synthetic, nonexistent order/email is submitted.
if (process.env.GUEST_ORDER_SMOKE_LIVE === '1') {
  const missing = await fetch(new URL('/api/shopify/orders/track', base), {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ orderNumber: 'OZERO-AUTH-CHECK-NONEXISTENT-20260910', email: 'guest-auth-check@example.invalid' }),
  })
  assert.equal(missing.status, 404)
  privateHeaders(missing)
  const body = await missing.json()
  assert.equal(body.statusCode, 404)
  assert.equal(body.error, true)
  assert.ok(!JSON.stringify(body).includes('guest-auth-check@example.invalid'))
  console.log('PASS live Shopify authorization and private not-found response')
}
