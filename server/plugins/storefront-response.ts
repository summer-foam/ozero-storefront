import { getRequestURL, getResponseHeader, setHeader } from 'h3'
import type { H3Event } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { storefrontResponseHeaders } from '~~/utils/storefront-seo'
import { applyApplovinCookie } from '~~/server/utils/analytics/applovin-cookie'
import { buildBrowserSecurityHeaders, securityHeaderConfigFromRuntime } from '~~/server/utils/security/headers'

function shouldPreserve(name: string, existing: unknown): boolean {
  if (!existing) return false
  const value = String(existing).toLowerCase()
  if (name === 'Referrer-Policy') return value === 'no-referrer'
  if (name === 'Cache-Control') return value.split(',').map(part => part.trim()).includes('private')
    && value.split(',').map(part => part.trim()).includes('no-store')
  return name === 'Content-Security-Policy-Report-Only'
}

function applyStorefrontResponsePolicy(event: H3Event): void {
  const runtime = useRuntimeConfig()
  const headers = {
    ...buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(runtime)),
    ...storefrontResponseHeaders(getRequestURL(event).pathname),
  }
  for (const [name, value] of Object.entries(headers)) {
    if (!shouldPreserve(name, getResponseHeader(event, name))) setHeader(event, name, value)
  }
  applyApplovinCookie(event, runtime)
}

export default defineNitroPlugin(nitro => {
  // Set the baseline before a handler can finalize the response with send(),
  // sendRedirect(), or an error. Route handlers and middleware may tighten it.
  nitro.hooks.hook('request', applyStorefrontResponsePolicy)
  // Reassert route privacy after representation handlers that reach the final hook.
  nitro.hooks.hook('beforeResponse', applyStorefrontResponsePolicy)
})
