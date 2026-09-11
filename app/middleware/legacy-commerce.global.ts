import { legacyCommerceRedirect } from '~~/config/legacy-commerce'

export default defineNuxtRouteMiddleware(to => {
  const target = legacyCommerceRedirect(to.fullPath)
  if (target) return navigateTo(target, { replace: true, redirectCode: 302 })
})
