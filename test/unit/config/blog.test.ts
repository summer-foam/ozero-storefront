import { describe, expect, it } from 'vitest'
import { BLOG_ENABLED, BLOG_SITEMAP_EXCLUDES, blogSitemapExcludes, isBlogAccessible, isBlogUrl } from '../../../config/blog'
import { filterBlogContent } from '../../../utils/blog-visibility'
import type { SiteMenuLink } from '../../../types/navigation'

const link = (to: string, children: SiteMenuLink[] = []): SiteMenuLink => ({
  id: to, label: to, to, external: false, children, accent: false,
})

const nonCanonicalPaths = ['/*/blog', '/*/blog/**', '/blogs', '/blogs/**', '/*/blogs', '/*/blogs/**']

describe('blog visibility', () => {
  it('allows explicit dev preview only and keeps all localized/native URLs excluded', () => {
    expect(isBlogAccessible(true, true, false)).toBe(true)
    expect(isBlogAccessible(true, 'true', false)).toBe(true)
    for (const preview of [true, 'true', false, 'false', undefined, 1, '1']) {
      expect(isBlogAccessible(false, preview, false)).toBe(false)
    }
    expect(isBlogAccessible(true, 'false', false)).toBe(false)
    expect(blogSitemapExcludes(false)).toEqual(expect.arrayContaining([...nonCanonicalPaths, '/blog', '/blog/**']))
  })

  it('publishes the English blog by default and excludes non-canonical paths', () => {
    expect(BLOG_ENABLED).toBe(true)
    expect(isBlogAccessible(false, undefined)).toBe(true)
    expect(BLOG_SITEMAP_EXCLUDES).toEqual(expect.arrayContaining(nonCanonicalPaths))
    expect(BLOG_SITEMAP_EXCLUDES).not.toContain('/blog')
    expect(BLOG_SITEMAP_EXCLUDES).not.toContain('/blog/**')
  })

  it('recognizes localized, encoded and Shopify blog paths', () => {
    for (const path of ['/blog', '/blog/', '/blog/story?from=home#top', '/ja/blog/story', '/en/blog', '/blogs/news/story', '/ja/blogs/news', '/%62log/story', 'https://shop.example.com/en-US/blogs/news']) {
      expect(isBlogUrl(path), path).toBe(true)
    }
    for (const path of ['/', '/about', '/product/blog-gloves', '/collections/blog', '/blogger', 'mailto:blog@example.com']) {
      expect(isBlogUrl(path), path).toBe(false)
    }
  })

  it('removes nested blog menus, empty footer groups and blog announcements without mutating the source', () => {
    const source = {
      announcements: [
        { id: 'blog', text: 'Read our blog', subText: '', textColor: '', cta: { to: '/ja/blog', external: false } },
        { id: 'shipping', text: 'Free shipping', subText: '', textColor: '', cta: null },
      ],
      headerLinks: [link('/blog'), link('/about', [link('/blogs/news'), link('/contact')])],
      footerGroups: [
        { id: 'blog', title: 'Blog', links: [link('/blog')] },
        { id: 'help', title: 'Help', links: [link('/blog'), link('/faq')] },
      ],
    }
    expect(filterBlogContent(source)).toBe(source)
    const visible = filterBlogContent(source, false)
    expect(visible.announcements.map(item => item.id)).toEqual(['shipping'])
    expect(visible.headerLinks).toEqual([link('/about', [link('/contact')])])
    expect(visible.footerGroups).toEqual([{ id: 'help', title: 'Help', links: [link('/faq')] }])
    expect(source.headerLinks).toHaveLength(2)
    expect(source.headerLinks[1]?.children).toHaveLength(2)
    expect(source.footerGroups[0]?.links).toHaveLength(1)
  })
})
