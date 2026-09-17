export type CaptchaProvider = 'none' | 'turnstile'
export type CaptchaProviderKey =
  | 'contactCaptchaProvider'
  | 'guestOrderCaptchaProvider'
  | 'newsletterCaptchaProvider'
  | 'loginCaptchaProvider'

export interface CaptchaProviderDefinition {
  readonly key: CaptchaProviderKey
  readonly privateName: string
  readonly publicName: string
}

export interface CaptchaProviderPairInput {
  privateName: string
  privateValue?: unknown
  publicName: string
  publicValue?: unknown
}

export interface ResolvedCaptchaProviders {
  providers: Record<CaptchaProviderKey, CaptchaProvider>
  environment: Record<string, CaptchaProvider>
}

export const CAPTCHA_PROVIDER_DEFINITIONS: readonly CaptchaProviderDefinition[]
export function resolveCaptchaProviderPair(input: CaptchaProviderPairInput): CaptchaProvider
export function resolveCaptchaProviders(environment?: Record<string, unknown>): ResolvedCaptchaProviders
export function alignCaptchaProviderEnvironment(environment: Record<string, unknown>): ResolvedCaptchaProviders['providers']
