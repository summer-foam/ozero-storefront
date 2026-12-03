<template>
  <template v-if="node.tag === '#text'">{{ node.text }}</template>
  <NuxtImg v-else-if="node.tag === 'img' && imageSrc" :id="safeId" :src="imageSrc" :alt="node.attrs?.alt || ''" :width="dimension(node.attrs?.width)" :height="dimension(node.attrs?.height)" sizes="sm:100vw md:720px" loading="lazy" />
  <component :is="safeTag" v-else-if="safeTag" v-bind="safeAttrs">
    <BlogBodyNode v-for="(child, index) in node.children" :key="index" :node="child" />
  </component>
</template>

<script setup lang="ts">
import type { BlogNode } from '~~/types/blog'
import { isSafeBlogAnchor } from '~~/utils/blog-anchor'
const props = defineProps<{ node: BlogNode }>()
// Keep both tag names and attributes controlled, even if a provider regresses.
const allowedTags = new Set(['p', 'div', 'span', 'h2', 'h3', 'h4', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'caption', 'figure', 'figcaption', 'sup', 'sub'])
const safeTag = computed(() => allowedTags.has(props.node.tag) ? props.node.tag : null)
const safeId = computed(() => {
  const id = props.node.attrs?.id
  return isSafeBlogAnchor(id) ? id : undefined
})
function dimension(value?: string) {
  return value && /^\d{1,5}$/.test(value) && Number(value) > 0 ? Number(value) : undefined
}
const imageSrc = computed(() => {
  try {
    const url = new URL(props.node.attrs?.src ?? '')
    return url.protocol === 'https:' && url.hostname === 'cdn.shopify.com' && !url.username && !url.password ? url.href : undefined
  } catch { return undefined }
})
function safeHref(value?: string) {
  if (!value || Array.from(value).some(char => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127 || char === '\\')) return undefined
  if (value.startsWith('#') || (value.startsWith('/') && !value.startsWith('//'))) return value
  try {
    const url = new URL(value)
    return ['https:', 'mailto:', 'tel:'].includes(url.protocol) && !url.username && !url.password ? value : undefined
  } catch { return undefined }
}
const safeAttrs = computed(() => {
  const attrs = props.node.attrs ?? {}
  const tag = props.node.tag
  const result: Record<string, string | number> = {}
  if (safeId.value) {
    result.id = safeId.value
    if (['h2', 'h3', 'h4'].includes(tag)) result.tabindex = -1
  }
  if (tag === 'a') {
    const href = safeHref(attrs.href)
    if (href) result.href = href
    if (attrs.title) result.title = attrs.title
  }
  if (tag === 'th' || tag === 'td') {
    for (const key of ['colspan', 'rowspan']) {
      const value = dimension(attrs[key])
      if (value && value <= 100) result[key] = value
    }
  }
  if (tag === 'ol' && /^-?\d{1,6}$/.test(attrs.start ?? '')) result.start = Number(attrs.start)
  return result
})
</script>
