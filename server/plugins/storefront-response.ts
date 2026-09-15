import { getRequestURL, setHeader } from 'h3'
import { storefrontResponseHeaders } from '~~/utils/storefront-seo'

export default defineNitroPlugin(nitro => {
  // nuxt-ai-ready emits Markdown before SSR and sets public caching itself.
  // Enforce the same market/privacy boundary on the final response.
  nitro.hooks.hook('beforeResponse', event => {
    const headers = storefrontResponseHeaders(getRequestURL(event).pathname)
    for (const [name, value] of Object.entries(headers)) setHeader(event, name, value)
  })
})
