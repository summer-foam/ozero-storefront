/**
 * Run against an ALREADY RUNNING Nuxt dev server. Does not start a server.
 * PowerShell, from repo root, in a dedicated terminal:
 *   $env:NODE_OPTIONS='--import=./scripts/testing/blog-shopify-fixture.mjs'
 *   $env:NUXT_SHOPIFY_STORE_DOMAIN='blog-fixture.myshopify.com'
 *   $env:NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN='fixture'
 *   $env:NUXT_BLOG_HANDLE='journal'
 *   $env:NUXT_PUBLIC_USE_MOCK='true'
 *   $env:NUXT_PUBLIC_BLOG_PREVIEW='true'
 *   $env:NUXT_PUBLIC_SITE_URL='http://localhost:3010'
 *   pnpm dev --port 3010
 * In another terminal:
 *   node scripts/blog-ssr-smoke.mjs --base http://localhost:3010 --site http://localhost:3010
 * Close the dedicated server terminal afterwards to discard its environment.
 * --site must match NUXT_PUBLIC_SITE_URL (defaults to --base).
 * Existing servers must be restarted with the preload; env changes cannot inject
 * fetch into a running process. Production preview cannot bypass BLOG_ENABLED.
 * Only isolated SSR is verified: no Shopify credentials, real content, browser
 * hydration, image loading, related-product merchandising or pagination coverage.
 */
import assert from 'node:assert/strict'
import { parseArgs } from 'node:util'
import { parse } from 'parse5'

const { values } = parseArgs({ options: {
  base: { type: 'string', default: 'http://localhost:3010' },
  site: { type: 'string' },
  help: { type: 'boolean', default: false },
} })
if (values.help) {
  console.log('Usage: node scripts/blog-ssr-smoke.mjs [--base http://localhost:3010] [--site canonical-origin]\nSee the script header for the required test-only server environment. No server is started.')
  process.exit(0)
}
const base = new URL(values.base)
const site = new URL(values.site ?? values.base)
for (const url of [base, site]) assert.ok(['http:', 'https:'].includes(url.protocol), 'Expected an HTTP(S) URL')

function all(node, predicate) {
  return [...(predicate(node) ? [node] : []), ...(node.childNodes ?? []).flatMap(child => all(child, predicate))]
}
const attr = (node, name) => node.attrs?.find(item => item.name === name)?.value
const text = node => node.nodeName === '#text' ? node.value : ['script', 'style', 'template'].includes(node.tagName) ? '' : (node.childNodes ?? []).map(text).join('')
const elements = (node, tag) => all(node, item => item.tagName === tag)
function canonical(document, path) {
  const links = elements(document, 'link').filter(node => attr(node, 'rel') === 'canonical')
  assert.equal(links.length, 1, 'Expected exactly one canonical')
  assert.equal(attr(links[0], 'href'), new URL(path, site).href, 'Canonical mismatch')
}
function noindex(document) {
  assert.ok(elements(document, 'meta').some(node => attr(node, 'name')?.toLowerCase() === 'robots' && /\bnoindex\b/i.test(attr(node, 'content') ?? '')), 'Expected noindex robots meta')
}
async function page(path, status) {
  const response = await fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(60_000), headers: { accept: 'text/html' } })
  assert.equal(response.status, status, `${path}: expected HTTP ${status}, received ${response.status}; confirm dev preview and preload environment`)
  assert.match(response.headers.get('content-type') ?? '', /text\/html/i, `${path}: expected SSR HTML`)
  return parse(await response.text())
}

const checks = [
  ['/blog SSR list and canonical', async () => {
    const document = await page('/blog', 200)
    const main = elements(document, 'main')[0]
    assert.ok(main, 'Missing SSR main')
    assert.ok(elements(main, 'a').some(node => attr(node, 'href') === '/blog/fixture-care' && text(node).includes('SSR fixture glove care')), 'Fixture card missing from rendered SSR HTML')
    canonical(document, '/blog')
  }],
  ['/blog/fixture-care SSR body, TOC, canonical and JSON-LD', async () => {
    const document = await page('/blog/fixture-care', 200)
    const article = elements(document, 'article').find(node => attr(node, 'lang') === 'en')
    assert.ok(article, 'Missing rendered article')
    assert.equal(text(elements(article, 'h1')[0] ?? {}).trim(), 'SSR fixture glove care')
    for (const body of ['SSR fixture body: wash gently in cool water.', 'SSR fixture body: air dry away from direct heat.']) assert.ok(text(article).includes(body), `Missing rendered body: ${body}`)
    const details = elements(article, 'details')[0]
    assert.ok(details, 'Missing table of contents')
    for (const [id, title] of [['fixture-washing', 'Wash your gloves'], ['fixture-drying', 'Dry your gloves']]) {
      assert.ok(elements(details, 'a').some(node => attr(node, 'href') === `#${id}` && text(node) === title), `Missing TOC link ${id}`)
      assert.ok(all(article, node => ['h2', 'h3'].includes(node.tagName) && attr(node, 'id') === id && text(node) === title).length, `Missing heading target ${id}`)
    }
    canonical(document, '/blog/fixture-care')
    const schemas = elements(document, 'script').filter(node => attr(node, 'type') === 'application/ld+json').flatMap(node => {
      const value = JSON.parse((node.childNodes ?? []).map(child => child.value ?? '').join(''))
      return Array.isArray(value) ? value : value['@graph'] ?? [value]
    })
    const posting = schemas.find(value => value['@type'] === 'BlogPosting')
    assert.ok(posting, 'Missing BlogPosting JSON-LD')
    assert.equal(posting.headline, 'SSR fixture glove care')
    assert.equal(posting.mainEntityOfPage, new URL('/blog/fixture-care', site).href)
    assert.equal(posting.datePublished, '2025-01-15T12:00:00Z')
    assert.ok(schemas.some(value => value['@type'] === 'BreadcrumbList' && value.itemListElement?.some(item => item.item === new URL('/blog/fixture-care', site).href)), 'Missing article breadcrumb JSON-LD')
  }],
  ['/blog/fixture-missing returns 404', async () => { await page('/blog/fixture-missing', 404) }],
  ...['category=invalid', 'after=a&before=b', 'after='].map(query => [`/blog?${query} returns 400`, async () => { await page(`/blog?${query}`, 400) }]),
  ['/ja/blog returns 200 and noindex', async () => {
    const document = await page('/ja/blog', 200)
    noindex(document)
    assert.ok(elements(document, 'a').some(node => attr(node, 'href') === '/blog' && attr(node, 'hreflang') === 'en'), 'Missing English article entry')
  }],
]
let failed = 0
for (const [name, check] of checks) {
  try { await check(); console.log(`PASS ${name}`) }
  catch (error) { failed++; console.error(`FAIL ${name}: ${error.message}`) }
}
console.log(`${checks.length - failed}/${checks.length} passed. Isolated fixture SSR only; real Shopify integration and browser behavior are unverified.`)
process.exitCode = failed ? 1 : 0
