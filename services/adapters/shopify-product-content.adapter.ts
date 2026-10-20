import { parseFragment, serializeOuter, type DefaultTreeAdapterMap } from 'parse5'
import type { ProductDetailImage, ProductFeature, ProductSpec, ProductSpecGroup, ProductVideo } from '~~/types/product'

type HtmlNode = DefaultTreeAdapterMap['node']
const SPEC_HEADINGS = new Set(['materials & care', 'performance', 'fit & product'])
const IGNORED_TAGS = new Set(['script', 'style', 'template', 'iframe', 'noscript'])

/** Render description photography through NuxtImg, never by allowing arbitrary HTML images. */
export function mapShopifyDescriptionImages(html?: string | null, title = ''): ProductDetailImage[] {
  const images: ProductDetailImage[] = []
  const visit = (node: HtmlNode) => {
    if ('tagName' in node && IGNORED_TAGS.has(node.tagName)) return
    if ('tagName' in node && node.tagName === 'img') {
      const attrs = Object.fromEntries(node.attrs.map(attr => [attr.name, attr.value]))
      const url = httpsUrl(attrs.src)
      if (url && !images.some(image => image.url === url)) {
        const dimension = (value?: string) => /^\d+$/.test(value ?? '') && Number(value) > 0 ? Number(value) : undefined
        images.push({ url, alt: attrs.alt || title, width: dimension(attrs.width), height: dimension(attrs.height) })
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(visit)
  }
  visit(parseFragment(html ?? ''))
  return images
}

function textContent(node: HtmlNode): string {
  if ('value' in node) return node.value
  if ('tagName' in node && IGNORED_TAGS.has(node.tagName)) return ''
  if ('tagName' in node && node.tagName === 'br') return ' '
  return 'childNodes' in node ? node.childNodes.map(textContent).join('') : ''
}

const plainText = (node: HtmlNode) => textContent(node).replace(/\s+/g, ' ').trim()

function blocks(node: HtmlNode): HtmlNode[] {
  if (!('childNodes' in node)) return [node]
  if ('tagName' in node && !['div', 'section', 'article'].includes(node.tagName)) return [node]
  return node.childNodes.flatMap(blocks)
}

function listRows(node: HtmlNode): { rows: ProductSpec[]; remainder?: HtmlNode } {
  if (!('tagName' in node) || !['ul', 'ol'].includes(node.tagName)) return { rows: [], remainder: node }
  const remaining: typeof node.childNodes = []
  const rows = node.childNodes.flatMap((item) => {
    if (!('tagName' in item) || item.tagName !== 'li') {
      remaining.push(item)
      return []
    }
    const text = plainText(item)
    const first = item.childNodes.find(child => plainText(child))
    const label = first && 'tagName' in first && ['strong', 'b'].includes(first.tagName)
      ? plainText(first).replace(/[:：]\s*$/, '')
      : text.split(/[:：]/, 1)[0] ?? ''
    const value = text.slice(label.length).replace(/^\s*[:：]\s*/, '').trim()
    if (label && value) return [{ label, value }]
    remaining.push(item)
    return []
  })
  return { rows, ...(remaining.some(item => plainText(item)) ? { remainder: { ...node, childNodes: remaining } } : {}) }
}

/** Extract recognized catalog rows and preserve the remaining marketing HTML.
 * The product adapter sanitizes that remainder before it reaches the UI.
 */
export function mapShopifyProductDescription(html?: string | null): {
  description?: string
  unrecognizedHtml?: string
  features: ProductFeature[]
  specGroups: ProductSpecGroup[]
} {
  const features: ProductFeature[] = []
  const specGroups: ProductSpecGroup[] = []
  const nodes = blocks(parseFragment(html ?? ''))
  let section = ''
  let title = ''
  let firstSection = -1
  const unrecognized: HtmlNode[] = []
  let heading: HtmlNode | undefined
  let headingPreserved = false
  const preserve = (node: HtmlNode) => {
    if (!headingPreserved && heading) unrecognized.push(heading)
    headingPreserved = true
    unrecognized.push(node)
  }

  for (const [index, node] of nodes.entries()) {
    if ('tagName' in node && /^h[1-6]$/.test(node.tagName)) {
      title = plainText(node)
      section = title.toLowerCase()
      heading = node
      headingPreserved = false
      if (firstSection < 0 && (section === 'features' || SPEC_HEADINGS.has(section))) firstSection = index
      if (firstSection >= 0 && section !== 'features' && !SPEC_HEADINGS.has(section)) {
        unrecognized.push(node)
        headingPreserved = true
      }
      continue
    }
    if (section !== 'features' && !SPEC_HEADINGS.has(section)) {
      if (firstSection >= 0 && plainText(node)) unrecognized.push(node)
      continue
    }
    const { rows, remainder } = listRows(node)
    if (remainder && plainText(remainder)) preserve(remainder)
    if (section === 'features') {
      features.push(...rows.map(row => ({ icon: 'i-lucide-circle-check', title: row.label, description: row.value })))
    } else if (rows.length) {
      const group = specGroups.find(group => group.title === title)
      if (group) group.items.push(...rows)
      else specGroups.push({ title, items: rows })
    }
  }

  return {
    ...(unrecognized.length ? { unrecognizedHtml: [...nodes.slice(0, firstSection), ...unrecognized].map(node => serializeOuter(node)).join('') } : {}),
    ...(firstSection >= 0 && (features.length || specGroups.length)
      ? { description: nodes.slice(0, firstSection).map(plainText).filter(Boolean).join(' ') }
      : {}),
    features,
    specGroups,
  }
}

export interface ShopifyProductMedia {
  __typename?: string | null
  id?: string | null
  alt?: string | null
  previewImage?: { url?: string | null } | null
  sources?: Array<{ url?: string | null; mimeType?: string | null }> | null
  host?: string | null
  originUrl?: string | null
  embedUrl?: string | null
}

function httpsUrl(value?: string | null): string {
  try {
    const url = new URL(value ?? '')
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''
  } catch { return '' }
}

function externalEmbed(media: ShopifyProductMedia): string {
  const value = httpsUrl(media.embedUrl)
  if (!value) return ''
  const url = new URL(value)
  const youtube = media.host === 'YOUTUBE'
    && ['www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com'].includes(url.hostname)
    && /^\/embed\/[\w-]+$/.test(url.pathname)
  const vimeo = media.host === 'VIMEO' && url.hostname === 'player.vimeo.com' && /^\/video\/\d+$/.test(url.pathname)
  return youtube || vimeo ? value : ''
}

export function mapShopifyProductVideos(media: Array<ShopifyProductMedia | null> = [], productTitle = ''): ProductVideo[] {
  const videos: ProductVideo[] = []
  const seen = new Set<string>()
  for (const item of media) {
    if (!item) continue
    let playback: Pick<ProductVideo, 'url' | 'embedUrl' | 'mimeType'>
    if (item.__typename === 'Video') {
      const source = item.sources?.find(source => ['video/mp4', 'video/webm'].includes(source.mimeType ?? '') && httpsUrl(source.url))
      if (!source) continue
      playback = { url: httpsUrl(source.url), mimeType: source.mimeType! }
    } else if (item.__typename === 'ExternalVideo') {
      const embedUrl = externalEmbed(item)
      const url = httpsUrl(item.originUrl)
      if (!embedUrl || !url) continue
      playback = { url, embedUrl }
    } else continue

    const id = item.id?.trim() || playback.url
    if (seen.has(id) || seen.has(playback.url)) continue
    seen.add(id)
    seen.add(playback.url)
    videos.push({
      id,
      title: item.alt?.trim() || productTitle || 'Product video',
      coverImage: httpsUrl(item.previewImage?.url),
      ...playback,
    })
  }
  return videos
}
