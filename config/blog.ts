// The Shopify journal is publicly available on the storefront.
export const BLOG_ENABLED = true

// Native Shopify URLs and translated entry pages are never canonical articles.
export function blogSitemapExcludes(enabled = BLOG_ENABLED): string[] {
  return [
    '/*/blog', '/*/blog/**', '/blogs', '/blogs/**', '/*/blogs', '/*/blogs/**',
    ...(!enabled ? ['/blog', '/blog/**'] : []),
  ]
}

export const BLOG_SITEMAP_EXCLUDES = blogSitemapExcludes()

export function isBlogAccessible(dev: boolean, preview: unknown, enabled = BLOG_ENABLED): boolean {
  return enabled || (dev && (preview === true || preview === 'true'))
}

/** Recognize local and absolute blog URLs, including Shopify and locale prefixes. */
export function isBlogUrl(value: string): boolean {
  try {
    const url = new URL(value, 'https://storefront.invalid')
    if (!['http:', 'https:'].includes(url.protocol)) return false
    const path = decodeURIComponent(url.pathname)
    return /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?blogs?(?:\/|$)/i.test(path)
  }
  catch {
    return false
  }
}
