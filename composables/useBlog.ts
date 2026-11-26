import type { Ref } from 'vue'
import { getShopifyBlogPost, getShopifyBlogPosts } from '~~/services/api/shopify-blog'
import type { BlogPost, BlogPostSummary } from '~~/types/blog'

export async function useBlogPosts(pageSize = 12) {
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)
  const extraPosts = ref<BlogPostSummary[]>([])
  const extraCursor = ref<string | null | undefined>(undefined)
  const extraHasNextPage = ref<boolean | undefined>(undefined)
  const loadingMore = ref(false)
  const loadMoreError = ref(false)

  const { data, pending, error, refresh } = await useAsyncData(
    () => storefront.cacheKey('blog-posts', String(pageSize)),
    async () => {
      if (useMock) {
        return { posts: [] as BlogPostSummary[], pageInfo: { hasNextPage: false, endCursor: null as string | null } }
      }
      return getShopifyBlogPosts(
        { first: pageSize },
        { country: storefront.countryCode.value, language: storefront.language.value },
      )
    },
    { watch: [storefront.market] },
  )

  watch(storefront.market, () => {
    extraPosts.value = []
    extraCursor.value = undefined
    extraHasNextPage.value = undefined
    loadMoreError.value = false
  })

  const posts = computed<BlogPostSummary[]>(() => {
    const base = data.value?.posts ?? []
    if (!extraPosts.value.length) return base
    const seen = new Set(base.map(post => post.id))
    return [...base, ...extraPosts.value.filter(post => !seen.has(post.id))]
  })

  const hasMore = computed(() =>
    extraHasNextPage.value !== undefined
      ? extraHasNextPage.value
      : Boolean(data.value?.pageInfo.hasNextPage),
  )

  async function loadMore() {
    if (useMock || loadingMore.value || !hasMore.value) return
    const cursor = extraCursor.value !== undefined ? extraCursor.value : data.value?.pageInfo.endCursor
    if (!cursor) return
    loadingMore.value = true
    loadMoreError.value = false
    try {
      const next = await getShopifyBlogPosts(
        { first: pageSize, after: cursor },
        { country: storefront.countryCode.value, language: storefront.language.value },
      )
      extraPosts.value = [...extraPosts.value, ...next.posts]
      extraCursor.value = next.pageInfo.endCursor ?? null
      extraHasNextPage.value = next.pageInfo.hasNextPage
    }
    catch {
      loadMoreError.value = true
    }
    finally {
      loadingMore.value = false
    }
  }

  return { posts, hasMore, pending, error, loadingMore, loadMoreError, loadMore, refresh }
}

export async function useBlogPost(slug: Ref<string>) {
  const storefront = useStorefrontMarket()
  const useMock = Boolean(useRuntimeConfig().public.useMock)

  const { data, pending, error, refresh } = await useAsyncData(
    () => storefront.cacheKey('blog-post', slug.value),
    async (): Promise<BlogPost | null> => {
      if (useMock || !slug.value) return null
      try {
        return await getShopifyBlogPost(slug.value, {
          country: storefront.countryCode.value,
          language: storefront.language.value,
        })
      }
      catch (cause) {
        const status = (cause as { statusCode?: number; response?: { status?: number } })?.statusCode
          ?? (cause as { response?: { status?: number } })?.response?.status
        if (status === 404) return null
        throw cause
      }
    },
    { watch: [slug, storefront.market] },
  )

  return { post: data, pending, error, refresh }
}
