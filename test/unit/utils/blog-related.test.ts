import { describe, expect, it } from 'vitest'
import type { BlogPostSummary } from '../../../types/blog'
import { selectRelatedArticles } from '../../../utils/blog-related'

const post = (slug: string): BlogPostSummary => ({ id: slug, slug, title: slug })
const current = post('current')
const first = post('first')
const second = post('second')
const third = post('third')
const fourth = post('fourth')

describe('selectRelatedArticles', () => {
  it('takes the first three same-category articles in list order when enough are available', () => {
    expect(selectRelatedArticles(current.slug, [first, current, second, third, fourth], [fourth]))
      .toEqual([first, second, third])
  })

  it('uses the newest fallback articles in list order when the category has no other articles', () => {
    expect(selectRelatedArticles(current.slug, [current], [fourth, current, third, second, first]))
      .toEqual([fourth, third, second])
  })

  it.each([[first], [first, second]])('fills gaps and deduplicates by slug with category candidates %j', (...category) => {
    const copy = (article: BlogPostSummary) => ({ ...article, id: `copy-${article.id}` })
    const fallback = [current, copy(first), third, copy(third), fourth]
    expect(selectRelatedArticles(current.slug, [current, ...category, copy(first)], fallback))
      .toEqual([...category, third, fourth].slice(0, 3))
  })

  it('returns fewer than three when there are too few distinct articles', () => {
    expect(selectRelatedArticles(current.slug, [current, first], [current, first, second])).toEqual([first, second])
    expect(selectRelatedArticles(current.slug, [current], [current])).toEqual([])
  })

  it('handles absent lists and respects an explicit limit', () => {
    expect(selectRelatedArticles(current.slug, null, undefined)).toEqual([])
    expect(selectRelatedArticles(current.slug, undefined, null)).toEqual([])
    expect(selectRelatedArticles(current.slug, undefined, [first, second], 1)).toEqual([first])
    expect(selectRelatedArticles(current.slug, [first], [second], 0)).toEqual([])
  })

  it.each([
    { limit: -1, expected: [] },
    { limit: 1.5, expected: [first] },
    { limit: Number.NaN, expected: [] },
  ])('normalizes a limit of $limit', ({ limit, expected }) => {
    expect(selectRelatedArticles(current.slug, [first], [second], limit)).toEqual(expected)
  })
})
