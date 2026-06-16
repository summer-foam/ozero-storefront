export interface AnnouncementCta {
  to: string
  external: boolean
}

export interface Announcement {
  id: string
  text: string
  subText: string
  textColor: string
  cta: AnnouncementCta | null
}
