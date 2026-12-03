// Temporary storefront pause. Re-enable only when blog content is ready to publish.
export const BLOG_ENABLED = false

// Native Shopify URLs and translated entry pages are never canonical articles.
export const BLOG_SITEMAP_EXCLUDES = [
  '/*/blog', '/*/blog/**', '/blogs', '/blogs/**', '/*/blogs', '/*/blogs/**',
  ...(!BLOG_ENABLED ? ['/blog', '/blog/**'] : []),
]

export function isBlogAccessible(dev: boolean, preview: unknown): boolean {
  return BLOG_ENABLED || (dev && (preview === true || preview === 'true'))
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
