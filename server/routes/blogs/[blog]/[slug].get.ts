import { createError, defineEventHandler, getRouterParam, sendRedirect, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { isBlogAccessible } from '~~/config/blog'

/** Shopify's native URL is an alias only for the configured editorial container. */
export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const runtime = useRuntimeConfig()
  const blog = getRouterParam(event, 'blog', { decode: true })
  const slug = getRouterParam(event, 'slug', { decode: true })
  if (!isBlogAccessible(import.meta.dev, runtime.public.blogPreview)
    || !runtime.blogHandle || blog !== runtime.blogHandle
    || !slug || slug === '.' || slug === '..' || /[/\\\s]/u.test(slug)
    || [...slug].some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) {
    throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  }
  return sendRedirect(event, `/blog/${encodeURIComponent(slug)}`, 301)
})
