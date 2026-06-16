import type { Announcement, AnnouncementCta } from '~~/types/announcement'

export interface RawBroadcast {
  title?: string
  image?: string
  mainText?: string
  subText?: string
  mainTextColor?: string
  subTextColor?: string
  // TODO: `linkType` is an undocumented numeric enum from the backend. We derive
  // external-ness from the URL for now; honour `linkType` once the enum is confirmed.
  linkType?: number
  linkUrl?: string
  pageKey?: string
  positionKey?: string
}

function toCta(linkUrl?: string): AnnouncementCta | null {
  const to = String(linkUrl ?? '').trim()
  if (!to) return null
  return { to, external: /^https?:\/\//i.test(to) }
}

export function mapAnnouncement(raw: RawBroadcast, index: number): Announcement {
  return {
    id: `announcement-${index}`,
    text: String(raw.title || raw.mainText || ''),
    subText: String(raw.subText ?? ''),
    textColor: String(raw.mainTextColor ?? ''),
    cta: toCta(raw.linkUrl),
  }
}

export function mapAnnouncements(raw?: RawBroadcast[]): Announcement[] {
  return (raw ?? [])
    // Only top-positioned items belong in the header bar; missing positionKey is kept.
    .filter((item) => item.positionKey == null || item.positionKey === 'Top')
    .map(mapAnnouncement)
    .filter((a) => a.text.length > 0)
}
