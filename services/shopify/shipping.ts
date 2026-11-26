import type { StorefrontContextOptions } from '~~/config/storefront-markets'
import { mapShopifyCart, type ShopifyCartPayload } from '~~/services/adapters/shopify-cart.adapter'
import { mapShopifyShipping, unavailableShipping, type ShopifyShippingGroup } from '~~/services/adapters/shopify-shipping.adapter'
import { buildShopifyCartMutation, parseShopifyCartRequest, ShopifyCartInputError } from '~~/server/utils/shopify/cart'
import { assertShopifyCartCountry, ShopifyCartContextError } from '~~/server/utils/shopify/cart-context'
import { withShopifyCartLock } from '~~/server/utils/shopify/cart-lock'
import type { StorefrontGraphqlClient } from './storefront.client'
import type {
  ShippingAddress,
  ShippingOptionSelection,
  ShippingQuoteRequest,
  ShippingQuoteResponse,
  ShippingSelectOptionRequest,
} from '~~/types/shipping'
import { ShopifyCartMutationError } from './cart'

interface ShippingCart extends ShopifyCartPayload {
  lines?: NonNullable<ShopifyCartPayload['lines']> & { pageInfo?: { hasNextPage: boolean } }
  delivery?: { addresses?: Array<{ id: string; oneTimeUse: boolean; selected: boolean; address?: ShippingAddress }> }
  deliveryGroups?: { nodes?: ShopifyShippingGroup[]; pageInfo?: { hasNextPage: boolean; endCursor?: string | null } }
}

const CURRENCY_CODE_PATTERN = /^[A-Z]{3}$/
const ADDRESS_FIELDS = 'delivery { addresses { id selected oneTimeUse address { ... on CartDeliveryAddress { address1 address2 city provinceCode zip countryCode } } } }'
const GROUP_FIELDS = 'nodes { id selectedDeliveryOption { handle } deliveryOptions { handle title deliveryMethodType estimatedCost { amount currencyCode } } } pageInfo { hasNextPage endCursor }'

function normalizedCart(raw: ShippingCart | null | undefined) {
  if (!raw) return null
  if (raw.lines?.pageInfo?.hasNextPage !== false) throw new ShopifyCartMutationError('The cart response is incomplete.')
  return mapShopifyCart(raw)
}

function resolveUniformCartCurrency(cart: ReturnType<typeof mapShopifyCart>): string | null {
  const codes = cart.costCurrencyCodes ?? []
  if (!codes.length) return null
  const primary = String(codes[0] ?? '').trim().toUpperCase()
  if (!CURRENCY_CODE_PATTERN.test(primary)) return null
  if (codes.some(code => String(code ?? '').trim().toUpperCase() !== primary)) return null
  return primary
}

export function parseShippingQuoteRequest(
  input: unknown,
  options: StorefrontContextOptions = {},
): ShippingQuoteRequest {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const parsed = parseShopifyCartRequest({ ...source, operation: 'deliveryAddress' }, options)
  if (!parsed.cartId?.includes('?key=') || parsed.cartId.length > 4096) throw new ShopifyCartInputError('A complete cart identifier is required.')
  if (parsed.address!.countryCode !== parsed.country) throw new ShopifyCartInputError('Shipping country must match the cart market.')
  if (['US', 'CA'].includes(parsed.address!.countryCode) && !parsed.address!.provinceCode) throw new ShopifyCartInputError('Shipping state or province is required.')
  const { address1, address2, city, provinceCode, zip, countryCode } = parsed.address!
  return {
    cartId: parsed.cartId,
    country: parsed.country!,
    language: parsed.language!,
    expectedBuyerCountryCode: parsed.expectedBuyerCountryCode,
    address: { address1, address2, city, provinceCode, zip, countryCode },
  }
}

export function parseShippingSelectOptionRequest(
  input: unknown,
  options: StorefrontContextOptions = {},
): ShippingSelectOptionRequest {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const parsed = parseShopifyCartRequest({
    cartId: source.cartId,
    country: source.country,
    language: source.language,
    expectedBuyerCountryCode: source.expectedBuyerCountryCode,
    operation: 'get',
  }, options)
  if (!parsed.cartId?.includes('?key=') || parsed.cartId.length > 4096) {
    throw new ShopifyCartInputError('A complete cart identifier is required.')
  }
  const rawOptions = source.selectedDeliveryOptions
  if (!Array.isArray(rawOptions) || !rawOptions.length || rawOptions.length > 20) {
    throw new ShopifyCartInputError('At least one delivery option selection is required.')
  }
  const seenGroups = new Set<string>()
  const selectedDeliveryOptions: ShippingOptionSelection[] = []
  for (const item of rawOptions) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new ShopifyCartInputError('Invalid delivery option selection.')
    }
    const record = item as Record<string, unknown>
    const deliveryGroupId = typeof record.deliveryGroupId === 'string' ? record.deliveryGroupId.trim() : ''
    const deliveryOptionHandle = typeof record.deliveryOptionHandle === 'string' ? record.deliveryOptionHandle.trim() : ''
    if (
      !deliveryGroupId
      || deliveryGroupId.length > 256
      || !deliveryOptionHandle
      || deliveryOptionHandle.length > 256
      || seenGroups.has(deliveryGroupId)
    ) {
      throw new ShopifyCartInputError('Invalid delivery option selection.')
    }
    seenGroups.add(deliveryGroupId)
    selectedDeliveryOptions.push({ deliveryGroupId, deliveryOptionHandle })
  }

  return {
    cartId: parsed.cartId,
    country: parsed.country!,
    language: parsed.language!,
    expectedBuyerCountryCode: parsed.expectedBuyerCountryCode,
    selectedDeliveryOptions,
  }
}

async function readAllDeliveryGroups(
  base: { query: string; variables: Record<string, unknown> },
  request: { cartId: string; country: string },
  includeCarrierRates: boolean,
  queryBeforeDeadline: <T>(query: string, variables: Record<string, unknown>) => Promise<T>,
): Promise<ShippingQuoteResponse> {
  const groups: ShopifyShippingGroup[] = []
  const cursors = new Set<string>()
  let after: string | null = null

  for (let page = 0; page < 10; page++) {
    const selection = `deliveryGroups(first: 100, after: $after${includeCarrierRates ? ', withCarrierRates: true' : ''}) { ${GROUP_FIELDS} }`
    const query = base.query
      .replace('$cartId: ID!', '$after: String, $cartId: ID!')
      .replace('cart(id: $cartId) {', `cart(id: $cartId) { ${includeCarrierRates ? `... @defer { ${selection} }` : selection}`)
    const result: { cart?: ShippingCart | null } = await queryBeforeDeadline<{ cart?: ShippingCart | null }>(query, { ...base.variables, after })
    const cart = normalizedCart(result.cart)
    assertShopifyCartCountry(cart, request.country, request.cartId)
    const cartCurrency = resolveUniformCartCurrency(cart)
    if (!cartCurrency) return { cart, estimate: unavailableShipping('currency') }
    const connection: ShippingCart['deliveryGroups'] = result.cart?.deliveryGroups
    if (!Array.isArray(connection?.nodes) || typeof connection.pageInfo?.hasNextPage !== 'boolean') {
      return { cart, estimate: unavailableShipping('invalid-rates', cartCurrency) }
    }
    groups.push(...connection.nodes)
    if (!connection.pageInfo.hasNextPage) {
      // A cart-level shipping allocation does not identify how each unselected
      // delivery option is discounted. Checkout must resolve that ambiguity.
      return {
        cart,
        estimate: cart.shippingDiscountTotal
          ? unavailableShipping('invalid-rates', cartCurrency)
          : mapShopifyShipping(groups, cartCurrency),
      }
    }
    const cursor: string | null | undefined = connection.pageInfo.endCursor
    if (!cursor || cursors.has(cursor) || page === 9) {
      return { cart, estimate: unavailableShipping('invalid-rates', cartCurrency) }
    }
    cursors.add(cursor)
    after = cursor
  }
  throw new Error('Shipping quotation is incomplete')
}

/** Complete address write/read transaction shares the cart/checkout process lock. */
export async function quoteShopifyShipping(
  input: ShippingQuoteRequest,
  client: StorefrontGraphqlClient,
  includeCarrierRates: boolean,
  options: StorefrontContextOptions = {},
): Promise<ShippingQuoteResponse> {
  const request = parseShippingQuoteRequest(input, options)
  return withShopifyCartLock(request.cartId, async () => {
    const deadline = Date.now() + 30_000
    const queryBeforeDeadline = <T>(query: string, variables: Record<string, unknown>): Promise<T> => {
      const timeoutMs = deadline - Date.now()
      if (timeoutMs <= 0) throw new Error('Shipping quotation timed out')
      return client.query<T>(query, variables, { timeoutMs })
    }
    const base = buildShopifyCartMutation({ operation: 'get', ...request }, options)
    base.query = base.query.replace('lines(first: 250) {', 'lines(first: 250) { pageInfo { hasNextPage }')
    const inspectQuery = base.query.replace('cart(id: $cartId) {', `cart(id: $cartId) { ${ADDRESS_FIELDS}`)
    const observed = await queryBeforeDeadline<{ cart?: ShippingCart | null }>(inspectQuery, base.variables)
    const observedCart = normalizedCart(observed.cart)
    assertShopifyCartCountry(observedCart, request.country, request.cartId)
    if (request.expectedBuyerCountryCode && observedCart.buyerCountryCode !== request.expectedBuyerCountryCode) throw new ShopifyCartContextError()
    const observedCurrency = resolveUniformCartCurrency(observedCart)
    if (!observedCurrency) return { cart: observedCart, estimate: unavailableShipping('currency') }
    if (!Array.isArray(observed.cart?.delivery?.addresses)) throw new Error('Shipping addresses are unavailable')
    const addresses = observed.cart.delivery.addresses
    // Reuse a one-time address only; customer account addresses are never changed.
    const existing = addresses.find(address => address.oneTimeUse && address.selected) ?? addresses.find(address => address.oneTimeUse)
    const same = existing?.selected && (['address1', 'address2', 'city', 'provinceCode', 'zip', 'countryCode'] as const).every(key => (existing.address?.[key] || '') === (request.address[key] || ''))
    try {
      if (!same) {
        const name = existing ? 'cartDeliveryAddressesUpdate' : 'cartDeliveryAddressesAdd'
        const type = existing ? 'CartSelectableAddressUpdateInput' : 'CartSelectableAddressInput'
        const query = `mutation ShippingAddress($cartId: ID!, $addresses: [${type}!]!, $language: LanguageCode!) @inContext(language: $language) { ${name}(cartId: $cartId, addresses: $addresses) { cart { id } userErrors { code } } }`
        const result = await queryBeforeDeadline<Record<string, { cart?: { id?: string }; userErrors?: unknown[] }>>(query, {
          ...base.variables,
          addresses: [{ ...(existing ? { id: existing.id } : {}), selected: true, oneTimeUse: true, address: { deliveryAddress: { ...request.address, address2: request.address.address2 ?? '', provinceCode: request.address.provinceCode ?? '' } } }],
        })
        if (result[name]?.userErrors?.length || result[name]?.cart?.id !== request.cartId) throw new Error('Shipping address could not be applied')
      }
      return await readAllDeliveryGroups(base, request, includeCarrierRates, queryBeforeDeadline)
    }
    catch (error) {
      if (error instanceof ShopifyCartContextError || error instanceof ShopifyCartMutationError) throw error
      // Address mutations can reprice the cart. Return a fresh cart even when the
      // optional rate calculation times out, so the UI does not retain old totals.
      const refreshed = await client.query<{ cart?: ShippingCart | null }>(base.query, base.variables, { timeoutMs: 5_000 }).catch((refreshError: unknown) => {
        // Even a failed mutation response may have been applied by Shopify.
        // Without reconciliation its merchandise totals are no longer known.
        if (!same) throw new ShopifyCartContextError()
        throw refreshError
      })
      const cart = normalizedCart(refreshed.cart)
      assertShopifyCartCountry(cart, request.country, request.cartId)
      const refreshedCurrency = resolveUniformCartCurrency(cart)
      return {
        cart,
        estimate: unavailableShipping(refreshedCurrency ? 'request-failed' : 'currency', refreshedCurrency ?? 'USD'),
      }
    }
  })
}

/** Persist the shopper's selected delivery options on the Shopify cart and return updated quotes. */
export async function selectShopifyShippingOptions(
  input: ShippingSelectOptionRequest,
  client: StorefrontGraphqlClient,
  includeCarrierRates: boolean,
  options: StorefrontContextOptions = {},
): Promise<ShippingQuoteResponse> {
  const request = parseShippingSelectOptionRequest(input, options)
  return withShopifyCartLock(request.cartId, async () => {
    const deadline = Date.now() + 30_000
    const queryBeforeDeadline = <T>(query: string, variables: Record<string, unknown>): Promise<T> => {
      const timeoutMs = deadline - Date.now()
      if (timeoutMs <= 0) throw new Error('Shipping selection timed out')
      return client.query<T>(query, variables, { timeoutMs })
    }
    const base = buildShopifyCartMutation({ operation: 'get', ...request }, options)
    base.query = base.query.replace('lines(first: 250) {', 'lines(first: 250) { pageInfo { hasNextPage }')
    const observed = await queryBeforeDeadline<{ cart?: ShippingCart | null }>(base.query, base.variables)
    const observedCart = normalizedCart(observed.cart)
    assertShopifyCartCountry(observedCart, request.country, request.cartId)
    if (request.expectedBuyerCountryCode && observedCart.buyerCountryCode !== request.expectedBuyerCountryCode) {
      throw new ShopifyCartContextError()
    }
    const observedCurrency = resolveUniformCartCurrency(observedCart)
    if (!observedCurrency) return { cart: observedCart, estimate: unavailableShipping('currency') }

    try {
      const mutation = `mutation CartSelectedDeliveryOptionsUpdate(
        $cartId: ID!
        $selectedDeliveryOptions: [CartSelectedDeliveryOptionInput!]!
        $language: LanguageCode!
      ) @inContext(language: $language) {
        cartSelectedDeliveryOptionsUpdate(
          cartId: $cartId
          selectedDeliveryOptions: $selectedDeliveryOptions
        ) {
          cart { id }
          userErrors { code }
        }
      }`
      const result = await queryBeforeDeadline<{
        cartSelectedDeliveryOptionsUpdate?: { cart?: { id?: string }; userErrors?: unknown[] }
      }>(mutation, {
        ...base.variables,
        selectedDeliveryOptions: request.selectedDeliveryOptions,
      })
      if (
        result.cartSelectedDeliveryOptionsUpdate?.userErrors?.length
        || result.cartSelectedDeliveryOptionsUpdate?.cart?.id !== request.cartId
      ) {
        throw new Error('Selected delivery option could not be applied')
      }
      return await readAllDeliveryGroups(base, request, includeCarrierRates, queryBeforeDeadline)
    }
    catch (error) {
      if (error instanceof ShopifyCartContextError || error instanceof ShopifyCartMutationError) throw error
      const refreshed = await client.query<{ cart?: ShippingCart | null }>(base.query, base.variables, { timeoutMs: 5_000 }).catch(() => {
        throw new ShopifyCartContextError()
      })
      const cart = normalizedCart(refreshed.cart)
      assertShopifyCartCountry(cart, request.country, request.cartId)
      const refreshedCurrency = resolveUniformCartCurrency(cart)
      return {
        cart,
        estimate: unavailableShipping(refreshedCurrency ? 'request-failed' : 'currency', refreshedCurrency ?? 'USD'),
      }
    }
  })
}
