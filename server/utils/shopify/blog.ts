import { createError } from 'h3'
import { BLOG_CATEGORIES } from '~~/services/adapters/shopify-blog.adapter'
import type { BlogQuery, BlogCategory } from '~~/types/blog'

export function parseBlogQuery(input: Record<string, unknown>): BlogQuery {
  for (const key of Object.keys(input)) if (!['category', 'before', 'after'].includes(key)) throw createError({ statusCode: 400, statusMessage: 'Invalid blog parameter' })
  const result: BlogQuery = {}
  if (input.category !== undefined) {
    if (typeof input.category !== 'string' || !BLOG_CATEGORIES.includes(input.category as BlogCategory)) throw createError({ statusCode: 400, statusMessage: 'Invalid blog category' })
    result.category = input.category as BlogCategory
  }
  for (const key of ['after', 'before'] as const) {
    if (input[key] === undefined) continue
    if (typeof input[key] !== 'string' || !input[key].length || input[key].length > 1024 || /\s/.test(input[key]) || [...input[key]].some(char => char.charCodeAt(0) < 32 || (char.charCodeAt(0) >= 127 && char.charCodeAt(0) <= 159))) throw createError({ statusCode: 400, statusMessage: 'Invalid blog cursor' })
    result[key] = input[key]
  }
  if (result.after && result.before) throw createError({ statusCode: 400, statusMessage: 'Conflicting blog cursors' })
  return result
}
