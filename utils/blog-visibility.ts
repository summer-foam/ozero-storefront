import { BLOG_ENABLED, isBlogUrl } from '~~/config/blog'
import type { SiteChromeContent, SiteMenuLink } from '~~/types/navigation'

function filterBlogLinks(links: SiteMenuLink[]): SiteMenuLink[] {
  return links
    .filter(link => !isBlogUrl(link.to))
    .map(link => ({ ...link, children: filterBlogLinks(link.children) }))
}

/** Apply after live/fallback selection so fallback content cannot restore hidden links. */
export function filterBlogContent(content: SiteChromeContent, blogVisible = BLOG_ENABLED): SiteChromeContent {
  if (blogVisible) return content
  return {
    ...content,
    announcements: content.announcements.filter(item => !item.cta || !isBlogUrl(item.cta.to)),
    headerLinks: filterBlogLinks(content.headerLinks),
    footerGroups: content.footerGroups
      .map(group => ({ ...group, links: filterBlogLinks(group.links) }))
      .filter(group => group.links.length > 0),
  }
}
