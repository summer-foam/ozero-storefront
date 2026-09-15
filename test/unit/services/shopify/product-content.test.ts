import { describe, expect, it } from 'vitest'
import { mapShopifyProductDetail } from '../../../../services/adapters/shopify-product.adapter'

// Same structure as the 48 imported Shopify products, verified on 2026-09-09.
const descriptionHtml = `<p>Warm &amp; comfortable gloves.</p>
<h3>Features</h3><ul>
<li><strong>Balanced Warmth</strong>: Insulating construction</li>
<li><strong>Reliable Grip</strong>: Palm texture<br>for everyday handling</li>
</ul><h3>Materials &amp; Care</h3><ul>
<li><strong>Construction</strong>: Woven shell</li>
<li><strong>Care</strong>: Machine wash cold</li>
</ul><h3>Performance</h3><ul><li><strong>Protection</strong>: Wind resistance</li></ul>
<h3>Fit &amp; Product</h3><ul><li><strong>SKU</strong>: OZ-2001</li></ul>`

describe('Shopify PDP extended content', () => {
  it('preserves paragraphs and untranslated list rows within partially recognized sections', () => {
    const detail = mapShopifyProductDetail({ descriptionHtml: `<p>Intro</p>
      <h2>Features</h2><p>세탁 시 <strong>주의</strong></p>
      <ul><li><strong>Warmth:</strong> Thermal lining</li><li>기계 세탁 금지</li></ul>
      <h2>Materials &amp; Care</h2><p><a href="/pages/faq">Care guide</a></p>
      <h2>配送</h2><p>日本への配送情報</p><script>bad()</script>` })
    expect(detail.features).toEqual([{ icon: 'i-lucide-circle-check', title: 'Warmth', description: 'Thermal lining' }])
    expect(detail.descriptionHtml).toContain('<p>세탁 시 <strong>주의</strong></p>')
    expect(detail.descriptionHtml).toContain('<li>기계 세탁 금지</li>')
    expect(detail.descriptionHtml).toContain('<a href="/pages/faq">Care guide</a>')
    expect(detail.descriptionHtml).toContain('<h2>配送</h2><p>日本への配送情報</p>')
    expect(detail.descriptionHtml).not.toContain('Thermal lining')
    expect(detail.descriptionHtml).not.toContain('bad()')
  })

  it('restores imported features and specification groups without duplicating them in the description', () => {
    const detail = mapShopifyProductDetail({ descriptionHtml, description: 'Full flattened description including features and specs' })
    expect(detail.description).toBe('Warm & comfortable gloves.')
    expect(detail.features).toEqual([
      { icon: 'i-lucide-circle-check', title: 'Balanced Warmth', description: 'Insulating construction' },
      { icon: 'i-lucide-circle-check', title: 'Reliable Grip', description: 'Palm texture for everyday handling' },
    ])
    expect(detail.specGroups).toEqual([
      { title: 'Materials & Care', items: [{ label: 'Construction', value: 'Woven shell' }, { label: 'Care', value: 'Machine wash cold' }] },
      { title: 'Performance', items: [{ label: 'Protection', value: 'Wind resistance' }] },
      { title: 'Fit & Product', items: [{ label: 'SKU', value: 'OZ-2001' }] },
    ])
  })

  it('extracts text through wrappers and ignores scripts, empty rows and unrelated sections', () => {
    const detail = mapShopifyProductDetail({ descriptionHtml: `<div><p>Soft <em>knit</em>.</p>
      <h3>Features</h3><ul><li><strong>Stretch</strong>: Four-way <em>stretch</em><script>bad()</script></li><li> </li></ul>
      <h3>Materials &amp; Care</h3><ul><li><b>Care</b>: Air dry</li><li><strong>Empty</strong>:</li></ul>
      <h3>Shipping</h3><ul><li><strong>Delivery</strong>: 3 days</li></ul></div>` })
    expect(detail.description).toBe('Soft knit.')
    expect(detail.features).toEqual([{ icon: 'i-lucide-circle-check', title: 'Stretch', description: 'Four-way stretch' }])
    expect(detail.specGroups).toEqual([{ title: 'Materials & Care', items: [{ label: 'Care', value: 'Air dry' }] }])
  })

  it('keeps an ordinary description intact and does not invent content', () => {
    const detail = mapShopifyProductDetail({ description: 'Everyday gloves', descriptionHtml: '<p>Everyday gloves</p><ul><li>Warm</li></ul>' })
    expect(detail).toMatchObject({ description: 'Everyday gloves', features: [], specGroups: [], videos: [] })
    expect(mapShopifyProductDetail(null)).toMatchObject({ features: [], specGroups: [], videos: [] })
  })

  it('maps playable Shopify-hosted and external videos in media order', () => {
    const detail = mapShopifyProductDetail({ title: 'Winter glove', media: { nodes: [
      { __typename: 'MediaImage' },
      { __typename: 'Video', id: 'video-1', alt: 'Glove in use', previewImage: { url: 'https://cdn.shopify.com/cover.jpg' }, sources: [
        { url: 'https://cdn.shopify.com/video.m3u8', mimeType: 'application/x-mpegURL' },
        { url: 'https://cdn.shopify.com/video.mp4', mimeType: 'video/mp4' },
      ] },
      { __typename: 'ExternalVideo', id: 'video-2', alt: 'Fit guide', host: 'YOUTUBE', originUrl: 'https://www.youtube.com/watch?v=abc123', embedUrl: 'https://www.youtube.com/embed/abc123', previewImage: { url: 'https://cdn.shopify.com/youtube.jpg' } },
      { __typename: 'ExternalVideo', id: 'video-3', host: 'VIMEO', originUrl: 'https://vimeo.com/12345', embedUrl: 'https://player.vimeo.com/video/12345' },
    ] } })
    expect(detail.videos).toEqual([
      { id: 'video-1', title: 'Glove in use', coverImage: 'https://cdn.shopify.com/cover.jpg', url: 'https://cdn.shopify.com/video.mp4', mimeType: 'video/mp4' },
      { id: 'video-2', title: 'Fit guide', coverImage: 'https://cdn.shopify.com/youtube.jpg', url: 'https://www.youtube.com/watch?v=abc123', embedUrl: 'https://www.youtube.com/embed/abc123' },
      { id: 'video-3', title: 'Winter glove', coverImage: '', url: 'https://vimeo.com/12345', embedUrl: 'https://player.vimeo.com/video/12345' },
    ])
  })

  it('drops unready, duplicate and unsafe videos instead of rendering broken players', () => {
    const detail = mapShopifyProductDetail({ media: { nodes: [
      { __typename: 'Video', id: 'pending', sources: [] },
      { __typename: 'Video', id: 'bad', sources: [{ url: 'javascript:alert(1)', mimeType: 'video/mp4' }] },
      { __typename: 'ExternalVideo', id: 'bad-embed', host: 'YOUTUBE', originUrl: 'https://youtube.com/watch?v=a', embedUrl: 'https://evil.example/embed/a' },
      { __typename: 'Video', id: 'ok', sources: [{ url: 'https://cdn.shopify.com/video.mp4', mimeType: 'video/mp4' }] },
      { __typename: 'Video', id: 'duplicate', sources: [{ url: 'https://cdn.shopify.com/video.mp4', mimeType: 'video/mp4' }] },
    ] } })
    expect(detail.videos).toHaveLength(1)
    expect(detail.videos[0]?.id).toBe('ok')
  })
})
