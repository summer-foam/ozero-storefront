import { VIP_LANGUAGE_COOKIE } from '~~/config/vip-campaign'
import { resolveVipLanguage } from '~~/utils/vip-language'
export default defineNuxtRouteMiddleware((to) => {
  // Explicit Korean links remain shareable. An English manual choice is remembered in its cookie.
  if (to.path.startsWith('/ko/')) return
  const saved = useCookie<string | null>(VIP_LANGUAGE_COOKIE)
  const preferred = import.meta.server
    ? useRequestHeaders(['accept-language'])['accept-language'] || 'en'
    : navigator.languages?.[0] || navigator.language || 'en'
  const language = resolveVipLanguage(saved.value, preferred)
  const bare = to.path.replace(/^\/(?:ja|ko)(?=\/|$)/, '')
  const target = language === 'ko' ? '/ko' + bare : bare
  if (target !== to.path) return navigateTo({ path: target, query: to.query, hash: to.hash }, { redirectCode: 302, replace: true })
})
