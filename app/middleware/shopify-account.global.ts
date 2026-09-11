export default defineNuxtRouteMiddleware((to) => {
  const path = to.path.replace(/^\/ja(?=\/|$)/, '').replace(/\/+$/, '')
  if (path === '/account') return navigateTo(to.path.startsWith('/ja') ? '/ja/account/orders' : '/account/orders', { replace: true })
})
