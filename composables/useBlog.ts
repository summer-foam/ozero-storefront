import { isBlogAccessible } from '~~/config/blog'
import { shopifyBlogProvider } from '~~/services/api/blog'
import type { BlogQuery } from '~~/types/blog'

export function useBlogEnabled() {
  const runtime = useRuntimeConfig()
  return isBlogAccessible(import.meta.dev, runtime.public.blogPreview)
}
export function useBlogPosts(query: MaybeRefOrGetter<BlogQuery> = {}, options: { clientOnly?: boolean; enabled?: MaybeRefOrGetter<boolean>; key?: string } = {}) {
  const { locale } = useI18n()
  const blogEnabled = useBlogEnabled()
  const enabled = computed(() => blogEnabled && locale.value === 'en' && toValue(options.enabled ?? true))
  return useAsyncData(
    () => `${options.key ?? 'blog'}:${enabled.value}:${JSON.stringify(toValue(query))}`,
    () => enabled.value ? shopifyBlogProvider.getPosts(toValue(query)) : Promise.resolve(null),
    { server: !options.clientOnly, lazy: Boolean(options.clientOnly) },
  )
}
export function useBlogPost(slug: MaybeRefOrGetter<string>) {
  const { locale } = useI18n()
  const blogEnabled = useBlogEnabled()
  const enabled = computed(() => blogEnabled && locale.value === 'en')
  return useAsyncData(
    () => `article:${enabled.value}:${toValue(slug)}`,
    () => enabled.value ? shopifyBlogProvider.getPostDetail(toValue(slug)) : Promise.resolve(null),
  )
}
