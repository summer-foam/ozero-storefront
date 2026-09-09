import { describe, expect, it } from 'vitest'
import { mapShopifyAbout, mapShopifyFAQ, mapShopifyPolicy } from '~~/services/adapters/shopify-support.adapter'

const entry = (handle: string, fields: Record<string, string>) => ({
  handle, fields: Object.entries(fields).map(([key, value]) => ['section', 'category'].includes(key)
    ? { key, value: `gid://shopify/Metaobject/${value}`, reference: { handle: value } }
    : { key, value }),
})

describe('Shopify support content', () => {
  it('keeps absent policies empty instead of serving placeholder terms', () => {
    expect(mapShopifyPolicy(null, 'returns')).toBeNull()
    expect(mapShopifyPolicy({ title: 'Returns', body: '<p>&nbsp;<br></p>' }, 'returns')).toBeNull()
    expect(mapShopifyPolicy({ body: '<script>bad()</script>' }, 'returns')).toBeNull()
  })

  it('preserves policy meaning and generates unique anchors without upstream styling or executable HTML', () => {
    const result = mapShopifyPolicy({ title: 'Shipping', body: '<p>Intro &amp; details</p><h2 style="color:red">Delivery</h2><p onclick="bad()">Two days <a href="https://example.com/help">help</a></p><h2>Delivery</h2><table><tr><th>Zone</th><td>US</td></tr></table><script>bad()</script><a href="java&#x73;cript:bad()">Bad link</a><iframe src="https://example.com"></iframe>' }, 'shipping')!
    expect(result.title).toBe('Shipping')
    expect(result.contents).toEqual([{ slug: 'policy-section-1', title: 'Delivery' }, { slug: 'policy-section-2', title: 'Delivery' }])
    expect(result.bodyHtml).toContain('id="policy-section-1"')
    expect(result.bodyHtml).toContain('Intro &amp; details')
    expect(result.bodyHtml).toContain('<table>')
    expect(result.bodyHtml).toContain('href="https://example.com/help"')
    expect(result.bodyHtml).not.toMatch(/onclick|style=|javascript:|<script|<iframe/)
    expect(result.updatedAt).toBe('')
  })

  it('keeps nested headings and policies with no headings readable', () => {
    const result = mapShopifyPolicy({ body: '<div><h2>Refunds</h2><p>Contact <strong>support</strong>.</p><h3>Timing</h3></div>' }, 'returns')!
    expect(result.contents.map(item => item.title)).toEqual(['Refunds', 'Timing'])
    expect(result.bodyHtml).toContain('<strong>support</strong>')
    expect(mapShopifyPolicy({ body: '<p>Just text.</p>' }, 'terms')?.bodyHtml).toBe('<p>Just text.</p>')
  })

  it('keeps existing policy jump links working after generating Nuxt directory anchors', () => {
    const result = mapShopifyPolicy({ body: '<p><a href="#refunds">Jump to refunds</a><a href="#contact">Contact</a></p><h2 id="refunds">Refunds</h2><a name="contact"></a><p>Email us.</p>' }, 'returns')!
    expect(result.bodyHtml).toContain('href="#policy-section-1"')
    expect(result.bodyHtml).toContain('href="#policy-anchor-1"')
    expect(result.bodyHtml).toContain('id="policy-anchor-1"')
  })

  it('groups and sorts published FAQ questions and excludes incomplete or disabled entries', () => {
    const categories = [entry('orders', { title: 'Orders', sort_order: '2' }), entry('shipping', { title: 'Shipping', sort_order: '1' })]
    const questions = [
      entry('track', { category: 'orders', question: 'Track?', answer: 'Use your email.', sort_order: '2' }),
      entry('cancel', { category: 'orders', question: 'Cancel?', answer: 'Contact us.', sort_order: '1' }),
      entry('empty', { category: 'shipping', question: 'When?' }),
      entry('hidden', { category: 'orders', question: 'Hidden?', answer: 'No', enabled: 'false' }),
      entry('orphan', { category: 'missing', question: 'Orphan?', answer: 'No' }),
    ]
    const result = mapShopifyFAQ(categories, questions)
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ slug: 'shipping', items: [] })
    expect(result[1]?.items.map(item => item.question)).toEqual(['Cancel?', 'Track?'])
    expect(mapShopifyFAQ([], questions)).toEqual([])
  })

  it('maps About sections without invented copy and filters unsafe image and CTA URLs', () => {
    const hero = entry('hero', { title: 'Our real story', body: 'From our workshop.', button_label: 'Shop', button_url: 'javascript:alert(1)' })
    const result = mapShopifyAbout([hero, entry('unknown', { title: 'Ignored' })], [])
    expect(result.hero).toMatchObject({ title: 'Our real story', body: 'From our workshop.', button: null, image: null })
    expect(result.mission).toBeNull()
    expect(Object.keys(result)).not.toContain('unknown')
    expect(mapShopifyAbout([], []).hero).toBeNull()
  })

  it('maps About item order, icons and images from Shopify reference fields', () => {
    const section = { ...entry('craft', { title: 'Tested', image_alt: 'Inspection' }), fields: [{ key: 'title', value: 'Tested' }, { key: 'image_alt', value: 'Inspection' }, { key: 'image', value: 'gid://shopify/MediaImage/1', reference: { image: { url: 'https://cdn.shopify.com/test.jpg', altText: 'Original' } } }] }
    const result = mapShopifyAbout([section], [entry('metric', { section: 'craft', title: 'Use cases', value: 'Daily', icon: '<svg>' })])
    expect(result.craft?.image).toEqual({ url: 'https://cdn.shopify.com/test.jpg', alt: 'Inspection' })
    expect(result.craft?.items[0]).toMatchObject({ title: 'Use cases', value: 'Daily', icon: 'i-lucide-circle-check' })
  })
})
