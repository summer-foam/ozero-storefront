import type { FreeShippingPolicy, ShippingPolicy } from '~~/types/shipping'

export interface ShopifyDeliveryCountryCode {
  countryCode?: string | null
  restOfWorld?: boolean | null
}

export interface ShopifyDeliveryCondition {
  field?: string | null
  operator?: string | null
  conditionCriteria?: {
    __typename?: string | null
    amount?: string | number | null
    currencyCode?: string | null
    value?: number | null
    unit?: string | null
  } | null
}

export interface ShopifyDeliveryRateProvider {
  __typename?: string | null
  price?: {
    amount?: string | number | null
    currencyCode?: string | null
  } | null
}

export interface ShopifyDeliveryMethodDefinition {
  id?: string | null
  name?: string | null
  active?: boolean | null
  rateProvider?: ShopifyDeliveryRateProvider | null
  methodConditions?: ShopifyDeliveryCondition[] | null
}

export interface ShopifyDeliveryLocationGroupZone {
  zone?: {
    id?: string | null
    name?: string | null
    countries?: Array<{ code?: ShopifyDeliveryCountryCode | null }> | null
  } | null
  methodDefinitions?: {
    nodes?: ShopifyDeliveryMethodDefinition[] | null
  } | null
}

export interface ShopifyDeliveryProfileLocationGroup {
  locationGroupZones?: {
    nodes?: ShopifyDeliveryLocationGroupZone[] | null
  } | null
}

export interface ShopifyDeliveryProfile {
  id?: string | null
  name?: string | null
  default?: boolean | null
  profileItems?: {
    nodes?: Array<{ id?: string | null }> | null
  } | null
  profileLocationGroups?: ShopifyDeliveryProfileLocationGroup[] | null
}

function toCents(amount: string | number | null | undefined): number | null {
  if (amount == null || amount === '') return null
  const parsed = Number(amount)
  if (!Number.isFinite(parsed) || parsed < 0) return null
  const cents = Math.round((parsed + Number.EPSILON) * 100)
  return Number.isSafeInteger(cents) ? cents : null
}

interface ParsedFlatMethod {
  amountCents: number
  minPriceCents: number | null
  maxPriceCents: number | null
}

function zoneMatchesCountry(
  zone: ShopifyDeliveryLocationGroupZone['zone'],
  countryCode: string,
): 'exact' | 'rest_of_world' | null {
  const countries = zone?.countries ?? []
  let hasRestOfWorld = false
  for (const country of countries) {
    const code = country?.code?.countryCode?.trim().toUpperCase()
    if (code && code === countryCode) return 'exact'
    if (country?.code?.restOfWorld) hasRestOfWorld = true
  }
  return hasRestOfWorld ? 'rest_of_world' : null
}

function findMatchingZoneMethods(
  profile: ShopifyDeliveryProfile,
  countryCode: string,
): ShopifyDeliveryMethodDefinition[] | 'ambiguous' {
  const groups = profile.profileLocationGroups ?? []
  let matchedMethods: ShopifyDeliveryMethodDefinition[] | null = null

  for (const group of groups) {
    const zones = group.locationGroupZones?.nodes ?? []
    let exact: ShopifyDeliveryLocationGroupZone | null = null
    let restOfWorld: ShopifyDeliveryLocationGroupZone | null = null

    for (const candidate of zones) {
      const match = zoneMatchesCountry(candidate.zone, countryCode)
      if (match === 'exact') {
        exact = candidate
        break
      }
      if (match === 'rest_of_world' && !restOfWorld) {
        restOfWorld = candidate
      }
    }

    const chosen = exact ?? restOfWorld
    const activeMethods = (chosen?.methodDefinitions?.nodes ?? []).filter(method => method && method.active !== false)
    if (!activeMethods.length) continue

    if (matchedMethods) return 'ambiguous'
    matchedMethods = activeMethods
  }

  return matchedMethods ?? []
}

function fallbackDynamic(includeCarrierRates: boolean, freeShipping: FreeShippingPolicy | null = null): ShippingPolicy {
  return {
    mode: 'dynamic',
    currency: 'USD',
    fixedFeeCents: null,
    includeCarrierRates,
    freeShipping,
  }
}

function fallbackCheckout(freeShipping: FreeShippingPolicy | null = null): ShippingPolicy {
  return {
    mode: 'checkout',
    currency: 'USD',
    fixedFeeCents: null,
    includeCarrierRates: false,
    freeShipping,
  }
}

/**
 * Derive a display-only ShippingPolicy for a destination country from Shopify Admin
 * deliveryProfiles. Complex rules (custom product profiles, multiple location groups,
 * weight tiers, or carrier-only rates) safely degrade to dynamic quoting or checkout.
 */
export function mapShopifyDeliveryProfilesToPolicy(
  profiles: ShopifyDeliveryProfile[] | null | undefined,
  countryCode: string,
): ShippingPolicy {
  const normalizedCountry = countryCode.trim().toUpperCase()
  if (!/^[A-Z]{2}$/.test(normalizedCountry)) return fallbackCheckout()

  const validProfiles = (profiles ?? []).filter((profile): profile is ShopifyDeliveryProfile => Boolean(profile))
  if (!validProfiles.length) return fallbackCheckout()

  const defaultProfile = validProfiles.find(profile => profile.default === true) ?? (validProfiles.length === 1 ? validProfiles[0] : undefined)
  if (!defaultProfile) return fallbackCheckout()

  const hasCustomProductProfiles = validProfiles.some(
    profile => profile !== defaultProfile && (profile.profileItems?.nodes?.length ?? 0) > 0,
  )

  const methods = findMatchingZoneMethods(defaultProfile, normalizedCountry)
  if (methods === 'ambiguous') return fallbackDynamic(false)
  if (!methods.length) return fallbackCheckout()

  let hasCarrierRates = false
  let hasWeightCondition = false
  let hasUnsupportedCurrency = false
  const flatMethods: ParsedFlatMethod[] = []

  for (const method of methods) {
    const provider = method.rateProvider
    const typeName = provider?.__typename ?? ''
    if (typeName === 'DeliveryParticipant') {
      hasCarrierRates = true
      continue
    }
    if (typeName && typeName !== 'DeliveryRateDefinition') {
      continue
    }

    const currency = provider?.price?.currencyCode?.trim().toUpperCase()
    const amountCents = toCents(provider?.price?.amount)
    if (!currency || currency !== 'USD' || amountCents == null) {
      hasUnsupportedCurrency = true
      continue
    }

    let minPriceCents: number | null = null
    let maxPriceCents: number | null = null
    let methodHasWeight = false
    let methodHasUnsupportedCondition = false

    for (const condition of method.methodConditions ?? []) {
      const field = condition?.field?.trim().toUpperCase()
      const operator = condition?.operator?.trim().toUpperCase()
      if (field === 'TOTAL_WEIGHT') {
        methodHasWeight = true
        hasWeightCondition = true
        continue
      }
      if (field !== 'TOTAL_PRICE') {
        methodHasUnsupportedCondition = true
        continue
      }
      const criteria = condition.conditionCriteria
      const criteriaCurrency = criteria?.currencyCode?.trim().toUpperCase()
      const criteriaCents = toCents(criteria?.amount)
      if (criteriaCurrency && criteriaCurrency !== 'USD') {
        hasUnsupportedCurrency = true
        methodHasUnsupportedCondition = true
        continue
      }
      if (criteriaCents == null) {
        methodHasUnsupportedCondition = true
        continue
      }
      if (operator === 'GREATER_THAN_OR_EQUAL_TO') {
        minPriceCents = minPriceCents == null ? criteriaCents : Math.max(minPriceCents, criteriaCents)
      }
      else if (operator === 'LESS_THAN_OR_EQUAL_TO') {
        maxPriceCents = maxPriceCents == null ? criteriaCents : Math.min(maxPriceCents, criteriaCents)
      }
      else {
        methodHasUnsupportedCondition = true
      }
    }

    if (!methodHasWeight && !methodHasUnsupportedCondition) {
      flatMethods.push({ amountCents, minPriceCents, maxPriceCents })
    }
  }

  if (hasCustomProductProfiles) {
    return fallbackDynamic(hasCarrierRates)
  }

  if (!flatMethods.length) {
    if (hasCarrierRates) return fallbackDynamic(true)
    return hasUnsupportedCurrency ? fallbackCheckout() : fallbackDynamic(false)
  }

  // Case 1: Unconditional $0 free shipping (e.g. US Free Shipping).
  const unconditionalFree = flatMethods.find(
    method => method.amountCents === 0 && (method.minPriceCents == null || method.minPriceCents === 0) && method.maxPriceCents == null,
  )
  if (unconditionalFree) {
    return {
      mode: 'fixed',
      currency: 'USD',
      fixedFeeCents: 0,
      includeCarrierRates: false,
      freeShipping: null,
    }
  }

  // Detect lowest price-based free shipping threshold ($0 rate with minPriceCents > 0 and no upper cap).
  const freeThresholdCandidates = flatMethods
    .filter(method => method.amountCents === 0 && method.minPriceCents != null && method.minPriceCents > 0 && method.maxPriceCents == null)
    .map(method => method.minPriceCents!)
  const freeThresholdCents = freeThresholdCandidates.length ? Math.min(...freeThresholdCandidates) : null
  const freeShipping: FreeShippingPolicy | null = freeThresholdCents != null
    ? {
        thresholdCents: freeThresholdCents,
        currency: 'USD',
        countries: [normalizedCountry],
        basis: 'after-discounts',
      }
    : null

  if (hasWeightCondition) {
    return fallbackDynamic(hasCarrierRates, freeShipping)
  }

  // Base flat rate covers $0 orders (minPriceCents == null || minPriceCents === 0).
  const baseRates = flatMethods.filter(
    method => method.amountCents > 0 && (method.minPriceCents == null || method.minPriceCents === 0),
  )
  const hasAdditionalIntermediatePriceTiers = flatMethods.some(
    method => method.amountCents > 0 && method.minPriceCents != null && method.minPriceCents > 0,
  )

  if (baseRates.length && !hasAdditionalIntermediatePriceTiers && !hasCarrierRates) {
    const lowestBaseCents = Math.min(...baseRates.map(method => method.amountCents))
    return {
      mode: 'fixed',
      currency: 'USD',
      fixedFeeCents: lowestBaseCents,
      includeCarrierRates: false,
      freeShipping,
    }
  }

  return fallbackDynamic(hasCarrierRates, freeShipping)
}
