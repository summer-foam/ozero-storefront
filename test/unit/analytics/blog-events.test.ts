import { expect, it } from 'vitest'
import { toGa4Event } from '../../../services/adapters/ga4.adapter'
import { createGtmSink } from '../../../services/analytics/gtm.sink'

const context = { pageLocation: 'https://www.ozero.com/blog/winter-gloves?email=private@example.com', pageReferrer: '', pageTitle: 'Winter gloves', locale: 'en', country: 'US', navigationId: 1 }
const article = { articleSlug: 'winter-gloves', articleId: 'gid://shopify/Article/9007199254740993', category: 'care' }

it.each([
  ['view_article', {}, {}],
  ['select_article_product', { productId: 'gid://shopify/Product/123' }, { product_id: '123' }],
  ['select_related_article', { relatedArticleSlug: 'summer-gloves' }, { related_article_slug: 'summer-gloves' }],
])('maps %s through the adapter and GTM with only approved fields', (name, extra, expected) => {
  const event = toGa4Event({ name, payload: { ...article, ...extra, body: 'PRIVATE_BODY', email: 'private@example.com', url: 'https://secret.example.com' } }, context)!
  expect(event.params).toMatchObject({ article_slug: 'winter-gloves', article_id: '9007199254740993', article_category: 'care', ...expected })
  const pushed: unknown[] = []
  createGtmSink(value => pushed.push(value)).send(event)
  expect(pushed).toEqual([{ ecommerce: null, ozero_params: null }, { event: `ozero_${name}`, ozero_params: event.params }])
  expect(JSON.stringify(pushed)).not.toMatch(/PRIVATE_BODY|private@example|secret\.example/)
})

it.each(['https://example.com', 'private@example.com', 'slug?token=secret', 'body with spaces', '%40email', 'a\n'])('rejects unsafe article and related slugs %j', (slug) => {
  expect(toGa4Event({ name: 'view_article', payload: { ...article, articleSlug: slug } }, context)).toBeNull()
  expect(toGa4Event({ name: 'select_related_article', payload: { ...article, relatedArticleSlug: slug } }, context)).toBeNull()
})

it('omits invalid optional metadata and rejects arbitrary product URLs', () => {
  const event = toGa4Event({ name: 'view_article', payload: { ...article, category: 'private@example.com', articleId: 'https://example.com' } }, context)!
  expect(event.params).not.toHaveProperty('article_category')
  expect(event.params).not.toHaveProperty('article_id')
  expect(toGa4Event({ name: 'select_article_product', payload: { ...article, productId: 'https://example.com/product/123' } }, context)).toBeNull()
})
