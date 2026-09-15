import { defineEventHandler, getHeader, getQuery, setResponseStatus, type H3Event } from 'h3'
import { assertCustomerOrigin, customerRouteError, privateCustomerResponse, requireBoundCustomerSession } from '../shopify/customer-session'
import { CustomerAuthError } from '../shopify/customer-auth'
import type { AccountReviewService } from './contracts'

async function readJson(event: H3Event): Promise<unknown> {
  if (getHeader(event, 'content-type')?.split(';')[0]?.trim() !== 'application/json') throw new CustomerAuthError(415, 'JSON is required.')
  const stream = event.node.req
  if (Number(getHeader(event, 'content-length')) > 32_768) { stream.resume(); throw new CustomerAuthError(413, 'Request is too large.') }
  const chunks: Buffer[] = []
  let size = 0
  for await (const value of stream.iterator({ destroyOnReturn: false })) {
    const chunk = Buffer.isBuffer(value) ? value : Buffer.from(value)
    size += chunk.length
    if (size > 32_768) { stream.resume(); throw new CustomerAuthError(413, 'Request is too large.') }
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { throw new CustomerAuthError(400, 'Invalid review submission.') }
}

function onlyQuery(event: H3Event, name: string): string | undefined {
  const query = getQuery(event)
  if (Object.keys(query).some(key => key !== name)) throw new CustomerAuthError(400, 'Invalid review request.')
  const value = query[name]
  if (value === undefined) return undefined
  if (typeof value !== 'string') throw new CustomerAuthError(400, 'Invalid review request.')
  return value
}

export function createAccountReviewHandlers(runtime: () => AccountReviewService) {
  return {
    list: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        const session = await requireBoundCustomerSession(event)
        const value = onlyQuery(event, 'page')
        if (value !== undefined && !/^[1-9]\d{0,5}$/.test(value)) throw new CustomerAuthError(400, 'Invalid reviews page.')
        return await runtime().list(session, value ? Number(value) : 1)
      } catch (error) { return customerRouteError(error) }
    }),
    eligible: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        const session = await requireBoundCustomerSession(event)
        return await runtime().eligible(session, onlyQuery(event, 'orderId') || '')
      } catch (error) { return customerRouteError(error) }
    }),
    submit: defineEventHandler(async event => {
      privateCustomerResponse(event)
      try {
        assertCustomerOrigin(event)
        const session = await requireBoundCustomerSession(event)
        const result = await runtime().submit(session, await readJson(event))
        if (result.outcome === 'unknown') setResponseStatus(event, 202)
        return result
      } catch (error) { return customerRouteError(error) }
    }),
  }
}
