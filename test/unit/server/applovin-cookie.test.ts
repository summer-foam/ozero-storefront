import { createServer, request as httpRequest } from 'node:http'
import {
  appendResponseHeader,
  createApp,
  defineEventHandler,
  setCookie,
  toNodeListener,
} from 'h3'
import { describe, expect, it } from 'vitest'
import {
  APPLOVIN_COOKIE_MAX_AGE_SECONDS,
  applovinCookieConfigFromRuntime,
  applyApplovinCookie,
  buildApplovinCookieHeader,
  resolveApplovinCookieDomain,
  validateApplovinCookieValue,
} from '../../../server/utils/analytics/applovin-cookie'

const FIXED_NOW = new Date('2026-12-07T10:00:00.000Z')
const EXPECTED_EXPIRES = new Date(FIXED_NOW.getTime() + APPLOVIN_COOKIE_MAX_AGE_SECONDS * 1000).toUTCString()

const productionRuntime = {
  public: {
    siteUrl: 'https://ozero.com',
    useMock: false,
    analytics: {
      enabled: true,
      environment: 'production',
      gtmId: 'GTM-PROD01',
      allowedHosts: 'ozero.com',
      debug: false,
    },
    shopifyPrivacy: {
      storefrontRootDomain: 'ozero.com',
    },
  },
}

const testRuntime = {
  public: {
    siteUrl: 'https://ozero.cc',
    useMock: false,
    analytics: {
      enabled: true,
      environment: 'test',
      gtmId: 'GTM-TEST01',
      allowedHosts: 'ozero.cc',
      debug: false,
    },
    shopifyPrivacy: {
      storefrontRootDomain: 'ozero.cc',
    },
  },
}

describe('AppLovin enhanced user identification cookie (_axwrt -> axwrt)', () => {
  describe('validateApplovinCookieValue', () => {
    it('accepts valid UUIDs and safe token values', () => {
      expect(validateApplovinCookieValue('550e8400-e29b-41d4-a716-446655440000')).toBe('550e8400-e29b-41d4-a716-446655440000')
      expect(validateApplovinCookieValue('token_123.abc-XYZ')).toBe('token_123.abc-XYZ')
      expect(validateApplovinCookieValue('a'.repeat(256))).toBe('a'.repeat(256))
    })

    it.each([
      '',
      'a'.repeat(257),
      'bad;HttpOnly',
      'bad\r\nSet-Cookie: evil=1',
      'bad\nvalue',
      'has space',
      'tab\tvalue',
      'ctrl\x00value',
      'has=equals',
      'has,comma',
      null,
      undefined,
      12345,
    ])('rejects invalid _axwrt value %j', (value) => {
      expect(validateApplovinCookieValue(value)).toBeNull()
    })
  })

  describe('resolveApplovinCookieDomain', () => {
    it('prefers storefrontRootDomain and emits dot-prefixed domain for exact host and subdomains', () => {
      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: 'ozero.com',
        siteUrl: 'https://www.ozero.com',
        requestHostname: 'ozero.com',
      })).toBe('.ozero.com')

      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: 'www.ozero.com',
        siteUrl: 'https://ozero.com',
        requestHostname: 'www.ozero.com',
      })).toBe('.ozero.com')

      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: 'ozero.com',
        siteUrl: 'https://ozero.com',
        requestHostname: 'shop.ozero.com',
      })).toBe('.ozero.com')
    })

    it('falls back to siteUrl hostname without www when storefrontRootDomain is missing or invalid', () => {
      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: '',
        siteUrl: 'https://www.ozero.com',
        requestHostname: 'www.ozero.com',
      })).toBe('.ozero.com')

      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: 'evil.example/path',
        siteUrl: 'https://ozero.cc',
        requestHostname: 'ozero.cc',
      })).toBe('.ozero.cc')
    })

    it('omits Domain for localhost, single-label hosts, IP addresses, and mismatched or lookalike hosts', () => {
      for (const requestHostname of ['localhost', 'app.localhost', 'intranet', '127.0.0.1', '[::1]', 'staging.example.com', 'evilozero.com', '']) {
        expect(resolveApplovinCookieDomain({
          storefrontRootDomain: 'ozero.com',
          siteUrl: 'https://ozero.com',
          requestHostname,
        })).toBeNull()
      }

      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: '',
        siteUrl: 'http://localhost:3000',
        requestHostname: 'localhost',
      })).toBeNull()

      expect(resolveApplovinCookieDomain({
        storefrontRootDomain: '127.0.0.1',
        siteUrl: 'http://127.0.0.1:3000',
        requestHostname: '127.0.0.1',
      })).toBeNull()
    })
  })

  describe('buildApplovinCookieHeader', () => {
    it('formats axwrt Set-Cookie for HTTPS production with 1-year expiry, dot-prefixed domain, Path=/, SameSite=Lax, Secure, and no HttpOnly', () => {
      const header = buildApplovinCookieHeader({
        rawCookieValue: '550e8400-e29b-41d4-a716-446655440000',
        config: applovinCookieConfigFromRuntime(productionRuntime),
        requestUrl: 'https://ozero.com/product/gloves',
        now: FIXED_NOW,
      })

      expect(header).toBe(
        `axwrt=550e8400-e29b-41d4-a716-446655440000; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Domain=.ozero.com; Path=/; SameSite=Lax; Secure`,
      )
      expect(header).not.toMatch(/HttpOnly/i)
      expect(header).not.toContain('Domain=.www.')
    })

    it('strips www from fallback siteUrl domain when storefrontRootDomain is empty', () => {
      const runtime = structuredClone(testRuntime)
      runtime.public.siteUrl = 'https://www.preview.example.com'
      runtime.public.analytics.allowedHosts = 'www.preview.example.com'
      runtime.public.shopifyPrivacy.storefrontRootDomain = ''

      const header = buildApplovinCookieHeader({
        rawCookieValue: 'axwrt-token-1',
        config: applovinCookieConfigFromRuntime(runtime),
        requestUrl: 'https://www.preview.example.com/',
        now: FIXED_NOW,
      })

      expect(header).toBe(
        `axwrt=axwrt-token-1; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Domain=.preview.example.com; Path=/; SameSite=Lax; Secure`,
      )
    })

    it('omits Domain and Secure on HTTP localhost when test analytics is enabled', () => {
      const localRuntime = {
        public: {
          siteUrl: 'http://localhost:3000',
          useMock: false,
          analytics: {
            enabled: true,
            environment: 'test',
            gtmId: 'GTM-LOCAL1',
            allowedHosts: 'localhost',
            debug: false,
          },
          shopifyPrivacy: {
            storefrontRootDomain: '',
          },
        },
      }

      const header = buildApplovinCookieHeader({
        rawCookieValue: 'local-token-1',
        config: applovinCookieConfigFromRuntime(localRuntime),
        requestUrl: 'http://localhost:3000/product/gloves',
        now: FIXED_NOW,
      })

      expect(header).toBe(
        `axwrt=local-token-1; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Path=/; SameSite=Lax`,
      )
      expect(header).not.toContain('Domain=')
      expect(header).not.toContain('Secure')
      expect(header).not.toMatch(/HttpOnly/i)
    })

    it('adds Secure when requestUrl is https even if siteUrl is http', () => {
      const localRuntime = {
        public: {
          siteUrl: 'http://localhost:3000',
          useMock: false,
          analytics: {
            enabled: true,
            environment: 'test',
            gtmId: 'GTM-LOCAL1',
            allowedHosts: 'localhost',
            debug: false,
          },
          shopifyPrivacy: { storefrontRootDomain: '' },
        },
      }

      const header = buildApplovinCookieHeader({
        rawCookieValue: 'local-https-1',
        config: applovinCookieConfigFromRuntime(localRuntime),
        requestUrl: 'https://localhost:3000/',
        now: FIXED_NOW,
      })

      expect(header).toBe(
        `axwrt=local-https-1; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Path=/; SameSite=Lax; Secure`,
      )
    })

    it('omits Domain when request hostname does not match the configured root domain', () => {
      const header = buildApplovinCookieHeader({
        rawCookieValue: 'preview-token-1',
        config: applovinCookieConfigFromRuntime(testRuntime),
        requestUrl: 'https://staging-preview.pages.dev/',
        now: FIXED_NOW,
      })

      expect(header).toBe(
        `axwrt=preview-token-1; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Path=/; SameSite=Lax; Secure`,
      )
      expect(header).not.toContain('Domain=')
    })

    it('returns null when analytics is disabled, mock-blocked, or host-disallowed', () => {
      const disabled = structuredClone(productionRuntime)
      disabled.public.analytics.enabled = false
      expect(buildApplovinCookieHeader({
        rawCookieValue: 'valid-token',
        config: applovinCookieConfigFromRuntime(disabled),
        requestUrl: 'https://ozero.com/',
        now: FIXED_NOW,
      })).toBeNull()

      const mockProd = structuredClone(productionRuntime)
      mockProd.public.useMock = true
      expect(buildApplovinCookieHeader({
        rawCookieValue: 'valid-token',
        config: applovinCookieConfigFromRuntime(mockProd),
        requestUrl: 'https://ozero.com/',
        now: FIXED_NOW,
      })).toBeNull()

      const disallowedHost = structuredClone(testRuntime)
      disallowedHost.public.analytics.allowedHosts = 'other.example'
      expect(buildApplovinCookieHeader({
        rawCookieValue: 'valid-token',
        config: applovinCookieConfigFromRuntime(disallowedHost),
        requestUrl: 'https://ozero.cc/',
        now: FIXED_NOW,
      })).toBeNull()
    })

    it('returns null when _axwrt is missing or invalid', () => {
      expect(buildApplovinCookieHeader({
        rawCookieValue: undefined,
        config: applovinCookieConfigFromRuntime(productionRuntime),
        requestUrl: 'https://ozero.com/',
        now: FIXED_NOW,
      })).toBeNull()

      expect(buildApplovinCookieHeader({
        rawCookieValue: 'bad;Path=/evil',
        config: applovinCookieConfigFromRuntime(productionRuntime),
        requestUrl: 'https://ozero.com/',
        now: FIXED_NOW,
      })).toBeNull()
    })
  })

  describe('applyApplovinCookie deduplication and header preservation', () => {
    function sendRequest(port: number, path: string, headers: Record<string, string>): Promise<string[]> {
      return new Promise((resolve, reject) => {
        const req = httpRequest({ hostname: '127.0.0.1', port, path, method: 'GET', headers }, (res) => {
          res.resume()
          res.on('end', () => resolve(res.headers['set-cookie'] ?? []))
        })
        req.on('error', reject)
        req.end()
      })
    }

    it('appends axwrt once across repeated calls and preserves other Set-Cookie headers', async () => {
      const app = createApp()
      app.use('/with-other-cookie', defineEventHandler((event) => {
        expect(applyApplovinCookie(event, testRuntime, FIXED_NOW)).toBe(true)
        setCookie(event, 'session_id', 'sess-123', { path: '/', httpOnly: true })
        // Second call (e.g. beforeResponse hook) must be a no-op
        expect(applyApplovinCookie(event, testRuntime, FIXED_NOW)).toBe(false)
        return 'ok'
      }))
      app.use('/already-set', defineEventHandler((event) => {
        appendResponseHeader(event, 'Set-Cookie', 'axwrt=existing-val; Path=/')
        expect(applyApplovinCookie(event, testRuntime, FIXED_NOW)).toBe(false)
        return 'ok'
      }))

      const server = createServer(toNodeListener(app))
      await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
      const port = (server.address() as { port: number }).port

      try {
        const cookies = await sendRequest(port, '/with-other-cookie', {
          host: 'ozero.cc',
          cookie: '_axwrt=550e8400-e29b-41d4-a716-446655440000',
        })
        expect(cookies).toHaveLength(2)
        expect(cookies.filter(c => c.startsWith('axwrt='))).toEqual([
          `axwrt=550e8400-e29b-41d4-a716-446655440000; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Domain=.ozero.cc; Path=/; SameSite=Lax; Secure`,
        ])
        expect(cookies.some(c => c.startsWith('session_id=sess-123'))).toBe(true)

        const cookiesOnIpHost = await sendRequest(port, '/with-other-cookie', {
          cookie: '_axwrt=550e8400-e29b-41d4-a716-446655440000',
        })
        expect(cookiesOnIpHost.filter(c => c.startsWith('axwrt='))).toEqual([
          `axwrt=550e8400-e29b-41d4-a716-446655440000; Expires=${EXPECTED_EXPIRES}; Max-Age=31536000; Path=/; SameSite=Lax; Secure`,
        ])

        const cookiesAlreadySet = await sendRequest(port, '/already-set', {
          host: 'ozero.cc',
          cookie: '_axwrt=550e8400-e29b-41d4-a716-446655440000',
        })
        expect(cookiesAlreadySet).toEqual(['axwrt=existing-val; Path=/'])
      }
      finally {
        await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()))
      }
    })

    it('rejects percent-encoded illegal characters in _axwrt cookie header', async () => {
      const app = createApp()
      app.use('/encoded-bad', defineEventHandler((event) => {
        expect(applyApplovinCookie(event, testRuntime, FIXED_NOW)).toBe(false)
        return 'ok'
      }))

      const server = createServer(toNodeListener(app))
      await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
      const port = (server.address() as { port: number }).port

      try {
        const cookies = await sendRequest(port, '/encoded-bad', {
          host: 'ozero.cc',
          cookie: '_axwrt=abc%3BHttpOnly',
        })
        expect(cookies).toEqual([])
      }
      finally {
        await new Promise<void>((resolve, reject) => server.close(err => err ? reject(err) : resolve()))
      }
    })
  })
})
