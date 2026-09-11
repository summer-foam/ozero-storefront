import { defineEventHandler, getRequestURL, getResponseHeader, removeResponseHeader, setResponseHeader } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'

export function merchantFramePolicy(storeDomain: string): string {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/i.test(storeDomain)
    ? `frame-ancestors https://${storeDomain.toLowerCase()} https://admin.shopify.com;`
    : "frame-ancestors 'none';"
}

export default defineEventHandler((event) => {
  if (!/^\/(?:ja\/)?shopify\/account-requests\/?$/.test(getRequestURL(event).pathname)) return
  const prior = String(getResponseHeader(event, 'Content-Security-Policy') || '')
    .split(';').map(value => value.trim()).filter(value => value && !/^frame-ancestors\s/i.test(value))
  setResponseHeader(event, 'Content-Security-Policy', [...prior, merchantFramePolicy(String(useRuntimeConfig().shopify.storeDomain || ''))].join('; '))
  removeResponseHeader(event, 'X-Frame-Options')
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
})
