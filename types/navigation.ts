import type { Announcement } from '~~/types/announcement'

export interface SiteMenuLink {
  id: string
  label: string
  to: string
  external: boolean
  children: SiteMenuLink[]
  accent: boolean
}

export interface FooterMenuGroup {
  id: string
  title: string
  links: SiteMenuLink[]
}

export interface SiteChromeContent {
  announcements: Announcement[]
  headerLinks: SiteMenuLink[]
  footerGroups: FooterMenuGroup[]
}
