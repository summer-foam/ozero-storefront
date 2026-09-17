import { createHmac, createSecretKey, type KeyObject } from 'node:crypto'
import { createError } from 'h3'

export interface RateLimitDecision {
  allowed: boolean
  retryAfterSeconds: number
}

export interface RateLimitRequest {
  scope: string
  identifier: string
  limit: number
  windowMs: number
}

export interface SecurityRateLimiter {
  consume(request: RateLimitRequest): RateLimitDecision
}

interface RateLimitEntry {
  count: number
  expiresAt: number
}

interface ExpiryToken {
  digest: string
  expiresAt: number
}

function configurationError() {
  return createError({ statusCode: 503, statusMessage: 'Request security is unavailable.', message: 'Request security is unavailable.' })
}

function retryAfter(expiresAt: number, now: number): number {
  return Math.max(1, Math.ceil((expiresAt - now) / 1_000))
}

class InMemorySecurityRateLimiter implements SecurityRateLimiter {
  private readonly entries = new Map<string, RateLimitEntry>()
  private readonly expiryHeap: ExpiryToken[] = []

  constructor(
    private readonly capacity: number,
    private readonly hmacKey: KeyObject,
    private readonly now: () => number,
  ) {}

  consume(request: RateLimitRequest): RateLimitDecision {
    this.assertRequest(request)
    const now = this.now()
    if (!Number.isFinite(now)) throw configurationError()
    this.pruneExpired(now)

    const digest = createHmac('sha256', this.hmacKey)
      .update(request.scope)
      .update('\0')
      .update(request.identifier)
      .digest('hex')
    const existing = this.entries.get(digest)
    if (existing?.expiresAt && existing.expiresAt <= now) this.entries.delete(digest)
    else if (existing) {
      if (existing.count >= request.limit) return { allowed: false, retryAfterSeconds: retryAfter(existing.expiresAt, now) }
      existing.count += 1
      return { allowed: true, retryAfterSeconds: 0 }
    }

    if (this.entries.size >= this.capacity) {
      return { allowed: false, retryAfterSeconds: retryAfter(this.expiryHeap[0]?.expiresAt ?? now, now) }
    }

    const entry = { count: 1, expiresAt: now + request.windowMs }
    this.entries.set(digest, entry)
    this.pushExpiry({ digest, expiresAt: entry.expiresAt })
    return { allowed: true, retryAfterSeconds: 0 }
  }

  private assertRequest(request: RateLimitRequest): void {
    if (!request.scope || !request.identifier || !Number.isSafeInteger(request.limit) || request.limit <= 0
      || !Number.isSafeInteger(request.windowMs) || request.windowMs <= 0) throw configurationError()
  }

  private pruneExpired(now: number): void {
    for (let index = 0; index < 8; index += 1) {
      const token = this.expiryHeap[0]
      if (!token || token.expiresAt > now) return
      this.popExpiry()
      const entry = this.entries.get(token.digest)
      if (!entry || entry.expiresAt !== token.expiresAt) continue
      this.entries.delete(token.digest)
    }
  }

  private pushExpiry(token: ExpiryToken): void {
    let index = this.expiryHeap.push(token) - 1
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2)
      if (this.expiryHeap[parent]!.expiresAt <= token.expiresAt) return
      this.expiryHeap[index] = this.expiryHeap[parent]!
      index = parent
    }
    this.expiryHeap[index] = token
  }

  private popExpiry(): void {
    const last = this.expiryHeap.pop()
    if (!last || this.expiryHeap.length === 0) return
    let index = 0
    while (true) {
      const left = index * 2 + 1
      if (left >= this.expiryHeap.length) break
      const right = left + 1
      const child = right < this.expiryHeap.length && this.expiryHeap[right]!.expiresAt < this.expiryHeap[left]!.expiresAt ? right : left
      if (this.expiryHeap[child]!.expiresAt >= last.expiresAt) break
      this.expiryHeap[index] = this.expiryHeap[child]!
      index = child
    }
    this.expiryHeap[index] = last
  }
}

export function createSecurityRateLimiter(options: {
  capacity: number
  hmacKey: string
  now?: () => number
}): SecurityRateLimiter {
  if (!Number.isSafeInteger(options.capacity) || options.capacity <= 0 || !options.hmacKey.trim()) throw configurationError()
  return new InMemorySecurityRateLimiter(
    options.capacity,
    createSecretKey(Buffer.from(options.hmacKey, 'utf8')),
    options.now ?? Date.now,
  )
}
