export interface HelpLinkItem {
  to: string
  icon: string
  title: string
  description: string
  actionLabel: string
}

export interface FAQItem { id: string; question: string; answer: string }
export interface FAQCategory { slug: string; title: string; description: string; items: FAQItem[] }
export interface PolicySection { slug: string; title: string; paragraphs: string[]; bullets?: string[] }
export interface PolicyPageContent {
  slug: string
  title: string
  eyebrow: string
  description: string
  updatedAt: string
  sections: PolicySection[]
  bodyHtml?: string
  contents?: Array<{ slug: string; title: string }>
  seo: { title: string; description: string }
}
export type PolicyKey = 'shipping' | 'returns' | 'privacy' | 'terms'
export type SupportPageKey = 'about' | 'faq' | PolicyKey
export type AboutSectionKey = 'hero' | 'mission' | 'craft' | 'values' | 'process' | 'cta'
export interface AboutItem { id: string; title: string; body: string; value: string; kicker: string; icon: string }
export interface AboutSection {
  title: string
  eyebrow: string
  body: string
  secondaryBody: string
  image: { url: string; alt: string } | null
  button: { label: string; url: string } | null
  secondaryButton: { label: string; url: string } | null
  items: AboutItem[]
}
export type AboutContent = Record<AboutSectionKey, AboutSection | null>
export interface SupportContentResponse {
  about?: AboutContent
  categories?: FAQCategory[]
  policy?: PolicyPageContent | null
}
