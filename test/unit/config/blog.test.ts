import { describe, expect, it } from 'vitest'
import { BLOG_ENABLED, isBlogUrl } from '../../../config/blog'
import { filterBlogContent } from '../../../utils/blog-visibility'
import type { SiteMenuLink } from '../../../types/navigation'

const link = (to: string, children: SiteMenuLink[] = []): SiteMenuLink => ({
  id: to, label: to, to, external: false, children, accent: false,
})

describe('temporary blog visibility', () => {
  it('is disabled and recognizes localized, encoded and Shopify blog paths', () => {
    expect(BLOG_ENABLED).toBe(false)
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
    const visible = filterBlogContent(source)
    expect(visible.announcements.map(item => item.id)).toEqual(['shipping'])
    expect(visible.headerLinks).toEqual([link('/about', [link('/contact')])])
    expect(visible.footerGroups).toEqual([{ id: 'help', title: 'Help', links: [link('/faq')] }])
    expect(source.headerLinks).toHaveLength(2)
    expect(source.headerLinks[1]?.children).toHaveLength(2)
    expect(source.footerGroups[0]?.links).toHaveLength(1)
  })
})
