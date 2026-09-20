import { localeCodeFromPath, localizeStorefrontPath } from '~~/config/storefront-markets'
import type { CustomerSessionView } from '~~/types/wishlist'

export default defineNuxtRouteMiddleware(async (to) => {
  const path = to.path.replace(/^\/(?:ja|ko)(?=\/|$)/, '').replace(/\/+$/, '')
  if (path !== '/account' && !path.startsWith('/account/')) return

  const locale = localeCodeFromPath(to.path)
  let session: CustomerSessionView | null = null
  try {
    // Forward the incoming cookies during SSR; never trust a cached client identity.
    session = await useRequestFetch()<CustomerSessionView>('/api/shopify/auth/session', { retry: 0 })
  } catch (error) {
    const failure = error as { statusCode?: number; status?: number }
    if ((failure.statusCode ?? failure.status) !== 401) {
      throw createError({ statusCode: 503, statusMessage: 'Your account is temporarily unavailable. Please retry.' })
    }
  }

  if (!session?.user) {
    return navigateTo({
      path: localizeStorefrontPath('/login', locale),
      query: { redirect: to.fullPath },
    }, { replace: true })
  }

  if (path === '/account') return navigateTo(localizeStorefrontPath('/account/orders', locale), { replace: true })
})
