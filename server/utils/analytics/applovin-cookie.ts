import { appendResponseHeader, getCookie, getRequestURL, getResponseHeader } from 'h3'
import type { H3Event } from 'h3'
import { isAnalyticsAllowed, parseAnalyticsConfig } from '~~/config/analytics-runtime'

export const APPLOVIN_SOURCE_COOKIE = '_axwrt'
export const APPLOVIN_TARGET_COOKIE = 'axwrt'
export const APPLOVIN_COOKIE_MAX_AGE_SECONDS = 365 * 24 * 60 * 60

const SAFE_AXWRT_VALUE = /^[a-zA-Z0-9._-]{1,256}$/
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const TARGET_COOKIE_HEADER = /^\s*axwrt=/i

const appliedEvents = new WeakSet<H3Event>()

export interface ApplovinCookieConfig {
  siteUrl: string
  storefrontRootDomain: string
  analytics: Record<string, unknown>
  useMock: boolean
}

export interface BuildApplovinCookieInput {
  rawCookieValue: unknown
  config: ApplovinCookieConfig
  requestUrl?: URL | string
  now?: Date
}

interface RuntimeApplovinConfig {
  public?: {
    siteUrl?: unknown
    useMock?: unknown
    analytics?: unknown
    shopifyPrivacy?: {
      storefrontRootDomain?: unknown
    }
  }
}

const stringValue = (value: unknown): string => typeof value === 'string' ? value.trim() : ''

function deploymentUrl(value: string): URL | null {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol)
      && !url.username
      && !url.password
      && url.pathname === '/'
      && !url.search
      && !url.hash
      ? url
      : null
  }
  catch {
    return null
  }
}

function parseRequestUrl(value: URL | string | undefined): URL | null {
  if (!value) return null
  if (value instanceof URL) return value
  try {
    return new URL(value)
  }
  catch {
    return null
  }
}

function isValidMultiLabelDomain(hostname: string): boolean {
  if (!hostname || hostname.length > 253) return false
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return false
  const labels = hostname.split('.')
  if (labels.length < 2) return false
  if (!labels.every(label => DOMAIN_LABEL.test(label))) return false
  // Reject IPv4 literals and invalid all-numeric TLDs.
  if (/^\d+$/.test(labels[labels.length - 1]!)) return false
  return true
}

function normalizeRootDomain(value: string): string | null {
  const cleaned = value.trim().toLowerCase().replace(/^\.+/, '').replace(/\.+$/, '').replace(/^www\./, '')
  return isValidMultiLabelDomain(cleaned) ? cleaned : null
}

function normalizeRequestHostname(value: string | undefined): string | null {
  const cleaned = (value ?? '').trim().toLowerCase().replace(/\.+$/, '')
  return isValidMultiLabelDomain(cleaned) ? cleaned : null
}

function hasTargetCookieHeader(existing: unknown): boolean {
  const values = Array.isArray(existing) ? existing : existing ? [existing] : []
  return values.some(header => typeof header === 'string' && TARGET_COOKIE_HEADER.test(header))
}

export function validateApplovinCookieValue(value: unknown): string | null {
  if (typeof value !== 'string' || !SAFE_AXWRT_VALUE.test(value)) return null
  return value
}

export function applovinCookieConfigFromRuntime(runtime: unknown): ApplovinCookieConfig {
  const config = runtime && typeof runtime === 'object' ? runtime as RuntimeApplovinConfig : {}
  const publicConfig = config.public ?? {}
  return {
    siteUrl: stringValue(publicConfig.siteUrl),
    storefrontRootDomain: stringValue(publicConfig.shopifyPrivacy?.storefrontRootDomain),
    analytics: publicConfig.analytics && typeof publicConfig.analytics === 'object'
      ? publicConfig.analytics as Record<string, unknown>
      : {},
    useMock: publicConfig.useMock === true,
  }
}

export function isApplovinCookieEnabled(
  config: Pick<ApplovinCookieConfig, 'siteUrl' | 'analytics' | 'useMock'>,
): boolean {
  const site = deploymentUrl(config.siteUrl)
  if (!site) return false
  const analytics = parseAnalyticsConfig(config.analytics)
  return isAnalyticsAllowed(analytics, site.hostname.toLowerCase(), config.useMock)
}

export function resolveApplovinCookieDomain(options: {
  storefrontRootDomain?: string
  siteUrl?: string
  requestHostname?: string
}): string | null {
  const reqHost = normalizeRequestHostname(options.requestHostname)
  if (!reqHost) return null

  const fromPrivacy = normalizeRootDomain(options.storefrontRootDomain ?? '')
  const site = deploymentUrl(options.siteUrl ?? '')
  const fromSite = site ? normalizeRootDomain(site.hostname) : null
  const rootDomain = fromPrivacy ?? fromSite
  if (!rootDomain) return null

  if (reqHost === rootDomain || reqHost.endsWith(`.${rootDomain}`)) {
    return `.${rootDomain}`
  }
  return null
}

export function buildApplovinCookieHeader(input: BuildApplovinCookieInput): string | null {
  if (!isApplovinCookieEnabled(input.config)) return null

  const value = validateApplovinCookieValue(input.rawCookieValue)
  if (!value) return null

  const site = deploymentUrl(input.config.siteUrl)
  const reqUrl = parseRequestUrl(input.requestUrl)
  const domain = resolveApplovinCookieDomain({
    storefrontRootDomain: input.config.storefrontRootDomain,
    siteUrl: input.config.siteUrl,
    requestHostname: reqUrl?.hostname,
  })

  const secure = site?.protocol === 'https:' || reqUrl?.protocol === 'https:'
  const now = input.now ?? new Date()
  const expires = new Date(now.getTime() + APPLOVIN_COOKIE_MAX_AGE_SECONDS * 1000)

  const parts = [
    `${APPLOVIN_TARGET_COOKIE}=${value}`,
    `Expires=${expires.toUTCString()}`,
    `Max-Age=${APPLOVIN_COOKIE_MAX_AGE_SECONDS}`,
  ]
  if (domain) parts.push(`Domain=${domain}`)
  parts.push('Path=/', 'SameSite=Lax')
  if (secure) parts.push('Secure')
  return parts.join('; ')
}

export function applyApplovinCookie(event: H3Event, runtime: unknown, now?: Date): boolean {
  if (appliedEvents.has(event) || hasTargetCookieHeader(getResponseHeader(event, 'Set-Cookie'))) {
    return false
  }
  appliedEvents.add(event)

  const cookieHeader = buildApplovinCookieHeader({
    rawCookieValue: getCookie(event, APPLOVIN_SOURCE_COOKIE),
    config: applovinCookieConfigFromRuntime(runtime),
    requestUrl: getRequestURL(event),
    now,
  })
  if (!cookieHeader) return false

  appendResponseHeader(event, 'Set-Cookie', cookieHeader)
  return true
}
