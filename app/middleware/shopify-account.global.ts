import { localeCodeFromPath, localizeStorefrontPath } from '~~/config/storefront-markets'

export default defineNuxtRouteMiddleware((to) => {
  const path = to.path.replace(/^\/(?:ja|ko)(?=\/|$)/, '').replace(/\/+$/, '')
  if (path === '/account') return navigateTo(localizeStorefrontPath('/account/orders', localeCodeFromPath(to.path)), { replace: true })
})
