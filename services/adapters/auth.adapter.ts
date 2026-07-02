import type { AuthSession, AuthUser, MessageResult } from '~~/types/auth'

function stableString(value: unknown): string {
  return value == null ? '' : String(value)
}

function unwrapData(raw: any): any {
  return raw?.data && typeof raw.data === 'object' ? raw.data : raw
}

function extractToken(raw: any, fallbackToken = ''): string {
  const data = unwrapData(raw)
  return stableString(
    raw?.token
    ?? raw?.accessToken
    ?? raw?.Token
    ?? data?.token
    ?? data?.accessToken
    ?? data?.Token
    ?? fallbackToken
  )
}

function mapAuthUser(raw: any): AuthUser {
  const data = unwrapData(raw)
  const user = data?.user ?? data?.member ?? data

  return {
    id: stableString(user?.id ?? user?.memberId ?? user?.userId ?? user?.memberID),
    email: stableString(user?.email ?? user?.account ?? user?.Account),
  }
}

export function mapLoginResponse(raw: any): AuthSession {
  return {
    token: extractToken(raw),
    user: mapAuthUser(raw),
  }
}

export function mapVerifyTokenResponse(raw: any, fallbackToken = ''): AuthSession {
  return {
    token: extractToken(raw, fallbackToken),
    user: mapAuthUser(raw),
  }
}

export function mapMessageResult(raw: any, fallbackMessage: string): MessageResult {
  return {
    message: stableString(raw?.msg ?? raw?.message) || fallbackMessage,
  }
}
