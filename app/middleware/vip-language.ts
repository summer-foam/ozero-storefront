import { getVipEnglishPath } from '~~/utils/vip-language'
export default defineNuxtRouteMiddleware((to) => {
  const target = getVipEnglishPath(to.path)
  if (target !== to.path) return navigateTo({ path: target, query: to.query, hash: to.hash }, { redirectCode: 302, replace: true })
})
