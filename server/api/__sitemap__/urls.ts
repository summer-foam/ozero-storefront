import { listProductSlugs } from '~~/services/mock/product.mock'

// Dynamic sitemap source: emits one <url> per product detail page so PDPs are
// discoverable by crawlers. Wired via `sitemap.sources` in nuxt.config.
// TODO(backend): swap listProductSlugs() for the real product-list API in Phase 2.
export default defineSitemapEventHandler(() => {
  return listProductSlugs().map(slug => ({
    loc: `/product/${slug}`,
    changefreq: 'weekly' as const,
    priority: 0.8,
  }))
})
