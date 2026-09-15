// Temporary storefront pause. Re-enable only when blog content is ready to publish.
export const BLOG_ENABLED = false

export const BLOG_SITEMAP_EXCLUDES = BLOG_ENABLED
  ? []
  : ['/blog', '/blog/**', '/*/blog', '/*/blog/**', '/blogs', '/blogs/**', '/*/blogs', '/*/blogs/**']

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
