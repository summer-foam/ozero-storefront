import { defineEventHandler, getHeader, send, setResponseHeader, setResponseStatus } from 'h3'
import { useRuntimeConfig } from 'nitropack/runtime'
import { $fetch } from 'ofetch'
import type { ContactSubmitResponse } from '~~/types/contact'
import { createAccountMailTransport } from '~~/server/utils/account-mail/transport'
import { ContactError, createContactRateLimiter, isTrustedContactClientIpHeader, readContactBody, resolveContactClientIp, validateContactRequest, validateContactSubmission, verifyContactCaptcha } from '~~/server/utils/contact/guard'
import { buildContactMail, resolveContactMailConfig, type ContactMailConfig } from '~~/server/utils/contact/mail'

const limits = createContactRateLimiter()
const messages: Record<number, string> = {
  400: 'Check the submitted fields and try again.', 403: 'Contact request could not be verified.',
  413: 'Attachments exceed the allowed limits.', 415: 'Contact requests must use JSON.',
  429: 'Too many contact requests. Try again later.', 502: 'Your message could not be sent. Try again later.',
  503: 'Contact service is temporarily unavailable.',
}

export default defineEventHandler(async event => {
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  setResponseHeader(event, 'Referrer-Policy', 'no-referrer')
  setResponseHeader(event, 'X-Robots-Tag', 'noindex, nofollow')
  try {
    const config = useRuntimeConfig(event) as unknown as {
      public: { siteUrl?: string }; contactCaptchaProvider?: string; contactClientIpHeader?: string; contactEmail?: ContactMailConfig
      accountEmail?: Parameters<typeof resolveContactMailConfig>[1]
    }
    validateContactRequest(getHeader(event, 'content-type'), getHeader(event, 'sec-fetch-site'), getHeader(event, 'origin'), String(config.public.siteUrl || ''))
    const clientIpHeader = String(config.contactClientIpHeader ?? '').trim().toLowerCase()
    if (clientIpHeader && !isTrustedContactClientIpHeader(clientIpHeader)) throw new ContactError(503, 'unavailable')
    const clientIpValue = clientIpHeader ? getHeader(event, clientIpHeader) : undefined
    const ip = resolveContactClientIp(event.node.req.socket.remoteAddress, clientIpHeader, clientIpValue)
    if (!limits.allow(ip)) throw new ContactError(429, 'rateLimited')
    const input = validateContactSubmission(await readContactBody(event.node.req, getHeader(event, 'content-length')))
    await verifyContactCaptcha(String(config.contactCaptchaProvider ?? 'none'), input.captchaToken, { ip })
    const mailConfig = resolveContactMailConfig(config.contactEmail, config.accountEmail)
    let transport
    try { transport = createAccountMailTransport(mailConfig, $fetch) } catch { throw new ContactError(503, 'unavailable') }
    try { await transport.send(buildContactMail(input, mailConfig.to)) } catch { throw new ContactError(502, 'sendFailed') }
    return { ok: true, message: 'Thank you for your message.' } satisfies ContactSubmitResponse
  } catch (error) {
    const failure = error instanceof ContactError ? error : new ContactError(502, 'sendFailed')
    if (failure.statusCode === 429) setResponseHeader(event, 'Retry-After', 900)
    const statusMessage = messages[failure.statusCode] || messages[502]!
    setResponseStatus(event, failure.statusCode, statusMessage)
    return send(event, JSON.stringify({
      error: true, statusCode: failure.statusCode, statusMessage, message: statusMessage,
      data: { code: failure.code, ...(failure.errors ? { errors: failure.errors } : {}) },
    }), 'application/json')
  }
})
