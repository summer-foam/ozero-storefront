import { isBlogAccessible, isBlogUrl } from '~~/config/blog'

export default defineNuxtRouteMiddleware(to => {
  if (!isBlogUrl(to.path)) return
  if (!isBlogAccessible(import.meta.dev, useRuntimeConfig().public.blogPreview)) {
    throw createError({ statusCode: 404, statusMessage: 'Page not found' })
  }
})
