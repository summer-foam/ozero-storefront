import { watch } from 'vue'
import type { ArticleEventPayload, TrackResult } from '~~/types/analytics'

/** Pass the loaded article and current route slug; call click methods before navigation. */
export function useAnalyticsBlog(options: {
  article: () => { slug: string; id?: string; category?: ArticleEventPayload['category'] } | null | undefined
  slug: () => string
  ready: () => boolean
}) {
  const analytics = useAnalytics()
  const page = useAnalyticsPage()
  function current(): ArticleEventPayload | null {
    const article = options.article()
    if (!page.allowed.value || !page.ready.value || !options.ready() || !article || article.slug !== options.slug()) return null
    return { articleSlug: article.slug, articleId: article.id, category: article.category }
  }
  function viewArticle(): TrackResult {
    const payload = current()
    return payload ? analytics.trackOnce(`article:${payload.articleSlug}`, 'view_article', payload, 'navigation') : 'dropped'
  }
  watch([options.article, options.slug, options.ready, page.navigationId, page.ready, page.allowed], viewArticle, { immediate: true, flush: 'post' })

  function selectArticleProduct(productId: string): TrackResult {
    const payload = current()
    return payload ? analytics.track('select_article_product', { ...payload, productId }) : 'dropped'
  }
  function selectRelatedArticle(relatedArticleSlug: string): TrackResult {
    const payload = current()
    return payload ? analytics.track('select_related_article', { ...payload, relatedArticleSlug }) : 'dropped'
  }
  return { viewArticle, selectArticleProduct, selectRelatedArticle }
}
