import { defineEventHandler, getRequestURL, getResponseHeader, removeResponseHeader, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { buildBrowserSecurityHeaders, replaceCspDirective, securityHeaderConfigFromRuntime } from '~~/server/utils/security/headers'

function merchantFrameSources(storeDomain: string): string[] {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(storeDomain)
    ? [`https://${storeDomain.toLowerCase()}`, 'https://admin.shopify.com']
    : ["'none'"]
}

export function merchantFramePolicy(storeDomain: string): string {
  return `frame-ancestors ${merchantFrameSources(storeDomain).join(' ')};`
}

export default defineEventHandler((event) => {
  if (!/^\/(?:(?:ja|ko)\/)?shopify\/account-requests\/?$/.test(getRequestURL(event).pathname)) return
  const runtime = useRuntimeConfig()
  const frameSources = merchantFrameSources(String(runtime.shopify.storeDomain || ''))
  const enforced = replaceCspDirective(
    String(getResponseHeader(event, 'Content-Security-Policy') || ''),
    'frame-ancestors',
    frameSources,
  )
  const baseline = buildBrowserSecurityHeaders(securityHeaderConfigFromRuntime(runtime))
  const reportOnly = replaceCspDirective(
    String(getResponseHeader(event, 'Content-Security-Policy-Report-Only') || baseline['Content-Security-Policy-Report-Only']),
    'frame-ancestors',
    frameSources,
  )
  setResponseHeader(event, 'Content-Security-Policy', enforced)
  setResponseHeader(event, 'Content-Security-Policy-Report-Only', reportOnly)
  removeResponseHeader(event, 'X-Frame-Options')
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
})
