import { createError, setResponseHeader, type H3Event } from 'h3'
import { resolveClientIp, type TrustedClientIpHeader } from './client-ip'
import { assertJsonMutationRequest, readBoundedJsonBody, type JsonMutationPolicy } from './json-mutation'
import type { RateLimitRequest, SecurityRateLimiter } from './rate-limit'

export interface PublicMutationContext<T> {
  body: T
  clientIp: string
}

export interface PublicMutationGuardOptions<T> extends JsonMutationPolicy {
  trustedHeader?: TrustedClientIpHeader
  limiter: SecurityRateLimiter | (() => SecurityRateLimiter)
  ipLimits?: (clientIp: string) => readonly RateLimitRequest[]
  beforeBody?: (clientIp: string) => undefined | (() => void)
  businessLimits?: (body: T, clientIp: string) => readonly RateLimitRequest[]
}

function applyLimits(event: H3Event, limiter: SecurityRateLimiter, rules: readonly RateLimitRequest[]): void {
  for (const rule of rules) {
    const decision = limiter.consume(rule)
    if (decision.allowed) continue
    setResponseHeader(event, 'Retry-After', decision.retryAfterSeconds)
    throw createError({ statusCode: 429, statusMessage: 'Too many requests.', message: 'Too many requests.' })
  }
}

export async function guardPublicMutation<T, TResult>(
  event: H3Event,
  options: PublicMutationGuardOptions<T>,
  handler: (context: PublicMutationContext<T>) => TResult | Promise<TResult>,
): Promise<TResult> {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  assertJsonMutationRequest(event, options)
  const clientIp = resolveClientIp(event, { trustedHeader: options.trustedHeader })
  const limiter = typeof options.limiter === 'function' ? options.limiter() : options.limiter
  applyLimits(event, limiter, options.ipLimits?.(clientIp) ?? [])
  const releaseBody = options.beforeBody?.(clientIp)
  let body: T
  try {
    body = await readBoundedJsonBody<T>(event, options.maxBytes)
  }
  finally {
    releaseBody?.()
  }
  applyLimits(event, limiter, options.businessLimits?.(body, clientIp) ?? [])
  return handler({ body, clientIp })
}
