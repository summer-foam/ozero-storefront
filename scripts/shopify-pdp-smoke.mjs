import assert from 'node:assert/strict'
import { parseFragment } from 'parse5'

// Read-only: run against a started development server or production preview.
if (!process.argv.includes('--live')) throw new Error('Pass --live to verify the configured Shopify storefront.')
const base = process.env.PDP_SMOKE_BASE_URL || 'http://localhost:3000'
const handle = process.env.PDP_SMOKE_HANDLE || 'ozero-thermal-glove'

async function get(path) {
  const response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(45000) })
  assert.equal(response.status, 200, `Request failed: ${path}`)
  return response
}

function visibleText(node) {
  if (['script', 'style'].includes(node.tagName)) return ''
  if (node.nodeName === '#text') return node.value
  return (node.childNodes || []).map(visibleText).join(' ')
}

for (const [country, language, prefix] of [['US', 'EN', ''], ['JP', 'JA', '/ja']]) {
  const query = new URLSearchParams({ operation: 'product', handle, country, language })
  const { product } = await (await get(`/api/shopify/catalog?${query}`)).json()
  assert.ok(product, 'Choose an existing product')
  assert.ok(product.features.length, 'Choose an imported product with Features content')
  assert.ok(product.specGroups.length, 'Choose an imported product with specification content')
  for (const feature of product.features) {
    assert.ok(feature.title && feature.description, 'Incomplete feature')
  }
  for (const group of product.specGroups) {
    assert.ok(group.title && group.items.length, 'Empty specification group')
    for (const item of group.items) assert.ok(item.label && item.value, 'Incomplete specification')
  }
  assert.ok(Array.isArray(product.videos))
  for (const video of product.videos) {
    assert.ok(video.id && video.title && video.url.startsWith('https://'))
    assert.ok(video.embedUrl || ['video/mp4', 'video/webm'].includes(video.mimeType))
  }
  const html = await (await get(`${prefix}/product/${handle}`)).text()
  const text = visibleText(parseFragment(html)).replace(/\s+/g, ' ')
  for (const feature of product.features) assert.ok(text.includes(feature.title), `SSR omitted feature ${feature.title}`)
  for (const group of product.specGroups) {
    assert.ok(text.includes(group.title), `SSR omitted specification group ${group.title}`)
  }
  console.log(`PASS ${language} ${handle}: ${product.features.length} features, ${product.specGroups.length} specification groups, ${product.videos.length} videos; API and SSR`)
}
