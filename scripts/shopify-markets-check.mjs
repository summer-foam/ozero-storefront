/** Read-only launch preflight. Run with node --env-file=.env.development ... */
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
export const LOCALIZATION_QUERY = `query MarketReadiness($country: CountryCode!, $language: LanguageCode!)
  @inContext(country: $country, language: $language) {
    localization {
      country { isoCode currency { isoCode } }
      language { isoCode }
      availableLanguages { isoCode }
    }
  }`

export async function checkMarkets(env = process.env, fetcher = fetch) {
  const domain = String(env.NUXT_SHOPIFY_STORE_DOMAIN ?? '').replace(/^https?:\/\//, '').replace(/\/$/, '')
  const token = env.NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN
  const version = env.NUXT_SHOPIFY_STOREFRONT_API_VERSION || '2026-07'
  if (!/^[a-z0-9][a-z0-9.-]*\.myshopify\.com$/i.test(domain) || !token || !/^\d{4}-\d{2}$/.test(version)) throw new Error('Missing or invalid private Shopify runtime configuration')
  return Promise.all([['US', 'EN'], ['KR', 'KO'], ['JP', 'JA']].map(async ([country, language]) => {
    const response = await fetcher(`https://${domain}/api/${version}/graphql.json`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Shopify-Storefront-Private-Token': token },
      body: JSON.stringify({ query: LOCALIZATION_QUERY, variables: { country, language } }),
      signal: AbortSignal.timeout(20000),
    })
    if (!response.ok) throw new Error(`Shopify readiness HTTP ${response.status}`)
    const payload = await response.json()
    if (payload.errors?.length) throw new Error('Shopify readiness query failed')
    const actual = payload.data?.localization
    const applied = payload.extensions?.context
    const available = actual?.availableLanguages?.some(item => item.isoCode === language) === true
    return { country, language, actualCountry: actual?.country?.isoCode, actualLanguage: actual?.language?.isoCode,
      currency: actual?.country?.currency?.isoCode, available,
      passed: actual?.country?.isoCode === country && actual?.language?.isoCode === language
        && actual?.country?.currency?.isoCode === 'USD' && available && applied?.country === country && applied?.language === language }
  }))
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const results = await checkMarkets()
    console.log(JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2))
    if (results.some(result => !result.passed)) process.exitCode = 1
  } catch (error) {
    // Never print upstream payloads, headers or runtime values containing tokens.
    console.error(error instanceof Error && error.message.startsWith('Shopify readiness') ? error.message : 'Market readiness unavailable; check private configuration and connectivity.')
    process.exitCode = 1
  }
}
