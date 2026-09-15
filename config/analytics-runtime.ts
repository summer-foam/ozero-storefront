export interface AnalyticsConfig {
  enabled: boolean
  environment: 'off' | 'test' | 'production'
  gtmId: string
  allowedHosts: string[]
  debug: boolean
  /** Set only after the storefront IDs match an observed official checkout event. */
  itemContractVerified: boolean
}

const flag = (value: unknown) => value === true || value === 'true'
export function parseAnalyticsConfig(input: Record<string, unknown> = {}): AnalyticsConfig {
  const environment = input.environment === 'test' || input.environment === 'production' ? input.environment : 'off'
  const hosts = Array.isArray(input.allowedHosts) ? input.allowedHosts : String(input.allowedHosts ?? '').split(',')
  return {
    enabled: flag(input.enabled), environment, gtmId: String(input.gtmId ?? '').trim(),
    allowedHosts: hosts.filter((host): host is string => typeof host === 'string').map(host => host.trim().toLowerCase()).filter(host => /^(?:localhost|[a-z0-9]+(?:[.-][a-z0-9]+)*)$/.test(host)),
    debug: flag(input.debug), itemContractVerified: flag(input.itemContractVerified),
  }
}

export function isAnalyticsAllowed(config: AnalyticsConfig, hostname: string, isMock: boolean): boolean {
  if (!config.enabled || config.environment === 'off' || !/^GTM-[A-Z0-9]+$/.test(config.gtmId) || !config.allowedHosts.includes(hostname)) return false
  if (config.environment === 'production') return ['ozero.com', 'www.ozero.com'].includes(hostname) && !isMock && !config.debug
  return !['www.ozero.com', 'ozero.com', 'checkout.ozero.com'].includes(hostname)
}
