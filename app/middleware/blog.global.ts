// Blog availability is driven dynamically by published Shopify articles rather
// than a static build-time flag. Individual missing slugs return 404 in /blog/[slug].
export default defineNuxtRouteMiddleware(() => {})
