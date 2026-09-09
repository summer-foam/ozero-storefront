import type { PolicyKey, PolicyPageContent } from '~~/types/support'
import { buildBreadcrumbSchema } from '~~/utils/schema'

export async function useSupportPolicy(key: PolicyKey) {
  const { t } = useI18n()
  const localePath = useLocalePath()
  const baseUrl = String(useRuntimeConfig().public.siteUrl).replace(/\/$/, '')
  const canonicalUrl = computed(() => `${baseUrl}${localePath(`/policies/${key}`)}`)
  const result = useSupportContent(key)
  const policy = computed<PolicyPageContent>(() => {
    const title = t(`content.policies.${key}`)
    const content = result.error.value ? null : result.data.value?.policy
    return content
      ? { ...content, title: content.title || title, eyebrow: t('content.pages.helpSupport') }
      : { slug: key, title, eyebrow: t('content.pages.helpSupport'), description: '', updatedAt: '', sections: [], bodyHtml: '', contents: [], seo: { title, description: t('content.status.updating') } }
  })
  useSeoMeta({
    title: () => policy.value.seo.title || policy.value.title,
    description: () => policy.value.seo.description,
    ogTitle: () => policy.value.title,
    ogDescription: () => policy.value.seo.description,
    ogUrl: () => canonicalUrl.value,
  })
  useHead(() => ({
    link: [{ rel: 'canonical', href: canonicalUrl.value }],
    script: [{ key: 'policy-breadcrumb', type: 'application/ld+json', innerHTML: JSON.stringify(buildBreadcrumbSchema([
      { name: 'Home', url: `${baseUrl}${localePath('/')}` },
      { name: policy.value.title, url: canonicalUrl.value },
    ])).replace(/</g, '\\u003c') }],
  }))
  // Register head effects while Vue/Nuxt setup context is still active.
  const resolved = await result
  return { ...resolved, policy }
}
