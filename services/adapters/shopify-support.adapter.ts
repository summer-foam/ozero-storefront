import sanitizeHtml from 'sanitize-html'
import { parseFragment, serialize, type DefaultTreeAdapterMap } from 'parse5'
import type { AboutContent, AboutSectionKey, FAQCategory, PolicyKey, PolicyPageContent } from '~~/types/support'

export interface SupportMetaobject {
  handle: string
  fields: Array<{ key: string; value?: string | null; reference?: { handle?: string; image?: { url?: string; altText?: string | null } | null } | null }>
}
export interface ShopifySupportPolicy { title?: string | null; body?: string | null }
const value = (entry: SupportMetaobject, key: string) => entry.fields.find(field => field.key === key)?.value?.trim() ?? ''
const referenceHandle = (entry: SupportMetaobject, key: string) => entry.fields.find(field => field.key === key)?.reference?.handle ?? ''
const enabled = (entry: SupportMetaobject) => value(entry, 'enabled') !== 'false'
const order = (entry: SupportMetaobject) => Number(value(entry, 'sort_order')) || 0
const sorted = (entries: SupportMetaobject[]) => entries.filter(enabled).toSorted((a, b) => order(a) - order(b) || a.handle.localeCompare(b.handle))

function safeUrl(input: string): string {
  if (input.startsWith('/') && !input.startsWith('//') && !input.includes('\\') && !/\s/.test(input) && ![...input].some(char => char.charCodeAt(0) < 32)) return input
  try { const url = new URL(input); return url.protocol === 'https:' && !url.username && !url.password ? url.href : '' }
  catch { return '' }
}

export function mapShopifyAbout(sections: SupportMetaobject[], items: SupportMetaobject[]): AboutContent {
  const result: AboutContent = { hero: null, mission: null, craft: null, values: null, process: null, cta: null }
  for (const key of Object.keys(result) as AboutSectionKey[]) {
    const section = sections.find(entry => entry.handle === key && enabled(entry))
    if (!section || !value(section, 'title')) continue
    const image = section.fields.find(field => field.key === 'image')?.reference?.image
    const imageUrl = safeUrl(image?.url ?? '')
    const button = (prefix: string) => {
      const label = value(section, `${prefix}label`)
      const url = safeUrl(value(section, `${prefix}url`))
      return label && url ? { label, url } : null
    }
    result[key] = {
      title: value(section, 'title'), eyebrow: value(section, 'eyebrow'), body: value(section, 'body'),
      secondaryBody: value(section, 'secondary_body'),
      image: imageUrl ? { url: imageUrl, alt: value(section, 'image_alt') || image?.altText || value(section, 'title') } : null,
      button: button('button_'), secondaryButton: button('secondary_button_'),
      items: sorted(items).filter(entry => referenceHandle(entry, 'section') === key && value(entry, 'title')).map(entry => {
        const icon = value(entry, 'icon').replace(/^i-lucide-/, '')
        return { id: entry.handle, title: value(entry, 'title'), body: value(entry, 'body'), value: value(entry, 'value'), kicker: value(entry, 'kicker'), icon: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(icon) ? `i-lucide-${icon}` : 'i-lucide-circle-check' }
      }),
    }
  }
  return result
}

export function mapShopifyFAQ(categories: SupportMetaobject[], questions: SupportMetaobject[]): FAQCategory[] {
  return sorted(categories).filter(entry => value(entry, 'title')).map(category => ({
    slug: category.handle, title: value(category, 'title'), description: value(category, 'description'),
    items: sorted(questions).filter(entry => referenceHandle(entry, 'category') === category.handle && value(entry, 'question') && value(entry, 'answer'))
      .map(entry => ({ id: entry.handle, question: value(entry, 'question'), answer: value(entry, 'answer') })),
  }))
}

type HtmlNode = DefaultTreeAdapterMap['node']
function plainText(node: HtmlNode): string {
  if ('value' in node) return node.value
  return 'childNodes' in node ? node.childNodes.map(plainText).join(' ') : ''
}

export function mapShopifyPolicy(raw: ShopifySupportPolicy | null | undefined, key: PolicyKey): PolicyPageContent | null {
  const clean = sanitizeHtml(raw?.body ?? '', {
    allowedTags: ['p', 'br', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption', 'sup', 'sub'],
    allowedAttributes: { '*': ['id'], a: ['href', 'title', 'name'], th: ['colspan', 'rowspan', 'scope'], td: ['colspan', 'rowspan'], ol: ['start'] },
    allowedSchemes: ['https', 'http', 'mailto', 'tel'], allowProtocolRelative: false,
    transformTags: { h1: 'h2' },
  })
  const root = parseFragment(clean)
  const text = plainText(root).replace(/\s+/g, ' ').trim()
  if (!text) return null
  const contents: NonNullable<PolicyPageContent['contents']> = []
  const anchors = new Map<string, string>()
  let anchorCount = 0
  function headings(node: HtmlNode) {
    if ('tagName' in node) {
      const original = node.attrs.filter(attr => attr.name === 'id' || (node.tagName === 'a' && attr.name === 'name'))
      node.attrs = node.attrs.filter(attr => !original.includes(attr))
      const title = /^(h2|h3)$/.test(node.tagName) ? plainText(node).replace(/\s+/g, ' ').trim() : ''
      const slug = title ? `policy-section-${contents.length + 1}` : original.length ? `policy-anchor-${++anchorCount}` : ''
      if (slug) {
        node.attrs.push({ name: 'id', value: slug })
        if (title) contents.push({ slug, title })
        for (const attr of original) {
          if (!anchors.has(attr.value)) anchors.set(attr.value, slug)
        }
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(headings)
  }
  headings(root)
  function rewriteLinks(node: HtmlNode) {
    if ('tagName' in node && node.tagName === 'a') {
      const href = node.attrs.find(attr => attr.name === 'href')
      if (href?.value.startsWith('#')) {
        let target = href.value.slice(1)
        try { target = decodeURIComponent(target) } catch { /* Preserve malformed fragments as inert links. */ }
        const mapped = anchors.get(target)
        if (mapped) href.value = `#${mapped}`
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(rewriteLinks)
  }
  rewriteLinks(root)
  const title = raw?.title?.trim() ?? ''
  return { slug: key, title, eyebrow: '', description: '', updatedAt: '', sections: [], bodyHtml: serialize(root), contents, seo: { title, description: text.slice(0, 160) } }
}
