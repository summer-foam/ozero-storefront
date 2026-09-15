import { BLOG_ENABLED, isBlogUrl } from '~~/config/blog'

export default defineNuxtRouteMiddleware(to => {
  if (!BLOG_ENABLED && isBlogUrl(to.path)) {
    throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  }
})
