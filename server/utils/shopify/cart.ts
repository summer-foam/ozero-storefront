import { resolveStorefrontContext, type StorefrontContextOptions } from '~~/config/storefront-markets'

export interface ShopifyCartContext {
  country: string
  language: string
  /** Last observed country for ordinary writes; omit for an intentional market switch. */
  expectedBuyerCountryCode?: string
}

export type ShopifyCartOperation =
  | 'get'
  | 'create'
  | 'add'
  | 'update'
  | 'remove'
  | 'discount'
  | 'buyerIdentity'
  | 'deliveryAddress'

export interface ShopifyCartRequest {
  operation: ShopifyCartOperation
  cartId?: string
  variantId?: string
  lineId?: string
  quantity?: number
  discountCodes?: string[]
  country?: string
  language?: string
  expectedBuyerCountryCode?: string
  buyerIdentity?: {
    // Server-owned only: parseShopifyCartRequest deliberately drops caller tokens.
    customerAccessToken?: string | null
    email?: string | null
    countryCode?: string
    phone?: string | null
  }
  address?: {
    firstName?: string
    lastName?: string
    address1: string
    address2?: string
    city: string
    provinceCode?: string
    zip: string
    countryCode: string
    phone?: string
  }
}

export interface ShopifyCartMutation {
  query: string
  variables: Record<string, unknown>
}

export class ShopifyCartInputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ShopifyCartInputError'
  }
}

const OPERATIONS = new Set<ShopifyCartOperation>([
  'get',
  'create',
  'add',
  'update',
  'remove',
  'discount',
  'buyerIdentity',
  'deliveryAddress',
])
const ID_PATTERN = /^gid:\/\/shopify\/[A-Za-z]+\/[A-Za-z0-9_-]+$/
const COUNTRY_CODE_PATTERN = /^[A-Z]{2}$/

function text(value: unknown, field: string, required = false): string | undefined {
  if (value == null || value === '') {
    if (required) throw new ShopifyCartInputError(`${field} is required.`)
    return undefined
  }
  const normalized = String(value).trim()
  if (!normalized || normalized.length > 500 || [...normalized].some(char => {
    const code = char.charCodeAt(0)
    return code < 0x20 || code === 0x7f
  })) {
    throw new ShopifyCartInputError(`${field} is invalid.`)
  }
  return normalized
}

function gid(value: unknown, field: string, required = false): string | undefined {
  const normalized = text(value, field, required)
  if (normalized && !ID_PATTERN.test(normalized)) throw new ShopifyCartInputError(`${field} is invalid.`)
  return normalized
}

function cartResourceId(value: unknown, field: 'cartId' | 'lineId'): string | undefined {
  if (value == null || value === '') return undefined
  // Shopify cart tokens are opaque and can change format/length. Preserve the
  // secret query parameter verbatim: mutations need the complete returned ID.
  const pattern = field === 'cartId'
    ? /^gid:\/\/shopify\/Cart\/[^\s?#]+(?:\?key=[^\s&#]+)?$/
    : /^gid:\/\/shopify\/CartLine\/[^\s?#]+(?:\?cart=[^\s&#]+)?$/
  if (typeof value !== 'string'
    || !pattern.test(value)
    || [...value].some(char => char.charCodeAt(0) < 0x20 || char.charCodeAt(0) === 0x7f)) {
    throw new ShopifyCartInputError(`${field} is invalid.`)
  }
  return value
}

function quantity(value: unknown, required = false): number | undefined {
  if (value == null && !required) return undefined
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 250) {
    throw new ShopifyCartInputError('quantity must be an integer between 1 and 250.')
  }
  return parsed
}

function countryCode(value: unknown, field: string, required = false): string | undefined {
  const normalized = text(value, field, required)?.toUpperCase()
  if (normalized && !COUNTRY_CODE_PATTERN.test(normalized)) {
    throw new ShopifyCartInputError(`${field} is invalid.`)
  }
  return normalized
}

function nestedObject(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

export function parseShopifyCartRequest(
  input: unknown,
  options: StorefrontContextOptions = {},
): ShopifyCartRequest {
  const source = input && typeof input === 'object' ? input as Record<string, unknown> : {}
  const operation = text(source.operation, 'operation', true) as ShopifyCartOperation
  if (!OPERATIONS.has(operation)) throw new ShopifyCartInputError('operation is invalid.')
  if (Array.isArray(source.discountCodes) && source.discountCodes.length > 250) {
    throw new ShopifyCartInputError('discountCodes must not contain more than 250 values.')
  }

  const buyer = nestedObject(source.buyerIdentity)
  const address = nestedObject(source.address)
  // Legacy identity calls may specify only buyerIdentity.countryCode. All other
  // calls default only when context is absent, never for explicit invalid input.
  let market: ReturnType<typeof resolveStorefrontContext>
  try {
    market = resolveStorefrontContext({
      country: source.country === undefined
        ? (operation === 'buyerIdentity' ? buyer.countryCode : undefined)
        : source.country,
      language: source.language,
    }, options)
    if (buyer.countryCode != null && countryCode(buyer.countryCode, 'countryCode') !== market.countryCode) {
      throw new Error('Buyer country does not match the requested market.')
    }
  } catch {
    throw new ShopifyCartInputError('Invalid storefront country and language context.')
  }
  const buyerIdentity = operation === 'buyerIdentity'
    ? {
        email: text(buyer.email, 'email'),
        countryCode: countryCode(buyer.countryCode, 'countryCode'),
        phone: text(buyer.phone, 'phone'),
      }
    : undefined
  const deliveryAddress = operation === 'deliveryAddress'
    ? {
        firstName: text(address.firstName, 'firstName'),
        lastName: text(address.lastName, 'lastName'),
        address1: text(address.address1, 'address1', true)!,
        address2: text(address.address2, 'address2'),
        city: text(address.city, 'city', true)!,
        provinceCode: text(address.provinceCode, 'provinceCode'),
        zip: text(address.zip, 'zip', true)!,
        countryCode: countryCode(address.countryCode, 'countryCode', true)!,
        phone: text(address.phone, 'phone'),
      }
    : undefined
  const request: ShopifyCartRequest = {
    operation,
    cartId: cartResourceId(source.cartId, 'cartId'),
    variantId: gid(source.variantId, 'variantId'),
    lineId: cartResourceId(source.lineId, 'lineId'),
    quantity: quantity(source.quantity),
    country: market.countryCode,
    language: market.shopifyLanguage,
    ...(source.expectedBuyerCountryCode !== undefined
      ? { expectedBuyerCountryCode: countryCode(source.expectedBuyerCountryCode, 'expectedBuyerCountryCode', true) }
      : {}),
    ...(buyerIdentity ? { buyerIdentity } : {}),
    ...(deliveryAddress ? { address: deliveryAddress } : {}),
    discountCodes: Array.isArray(source.discountCodes)
      ? source.discountCodes.map(code => text(code, 'discountCode', true)!)
      : undefined,
  }

  if (operation === 'get' && !request.cartId) throw new ShopifyCartInputError('cartId is required.')
  if (operation === 'create' && (!request.variantId || !request.quantity)) {
    throw new ShopifyCartInputError('variantId and quantity are required.')
  }
  if (operation === 'add' && (!request.cartId || !request.variantId || !request.quantity)) {
    throw new ShopifyCartInputError('cartId, variantId and quantity are required.')
  }
  if (['update', 'remove'].includes(operation) && (!request.cartId || !request.lineId)) {
    throw new ShopifyCartInputError('cartId and lineId are required.')
  }
  if (operation === 'update' && !request.quantity) throw new ShopifyCartInputError('quantity is required.')
  if (operation === 'discount' && (!request.cartId || !request.discountCodes)) {
    throw new ShopifyCartInputError('cartId and discountCodes are required.')
  }
  if (operation === 'buyerIdentity' && !request.cartId) {
    throw new ShopifyCartInputError('cartId is required.')
  }
  if (operation === 'buyerIdentity' && !request.buyerIdentity?.email && !request.buyerIdentity?.countryCode && !request.buyerIdentity?.phone) {
    throw new ShopifyCartInputError('buyerIdentity is required.')
  }
  if (operation === 'deliveryAddress' && (!request.cartId || !request.address)) {
    throw new ShopifyCartInputError('cartId and address are required.')
  }
  return request
}

const CART_FIELDS = `
  id
  checkoutUrl
  totalQuantity
  buyerIdentity { countryCode }
  discountCodes { code applicable }
  discountApplications {
    __typename
    targetType
    totalAllocatedAmount { amount currencyCode }
    ... on CartCodeDiscountApplication { code }
    ... on CartAutomaticDiscountApplication { title }
    ... on CartCustomDiscountApplication { title }
  }
  cost {
    subtotalAmount { amount currencyCode }
    totalAmount { amount currencyCode }
    totalTaxAmount { amount currencyCode }
  }
  lines(first: 250) {
    nodes {
      id
      quantity
      cost {
        amountPerQuantity { amount currencyCode }
        compareAtAmountPerQuantity { amount currencyCode }
        subtotalAmount { amount currencyCode }
        totalAmount { amount currencyCode }
      }
      merchandise {
        ... on ProductVariant {
          id
          title
          sku
          price { amount currencyCode }
          compareAtPrice { amount currencyCode }
          selectedOptions { name value }
          image { url }
          product { id handle title featuredImage { url } }
        }
      }
    }
  }
`

function mutation(name: string, args: string, variables: string): string {
  return `mutation ShopifyCart(${variables}, $language: LanguageCode!) @inContext(language: $language) {
    ${name}(${args}) {
      cart { ${CART_FIELDS} }
      userErrors { field message code }
      warnings { code message target }
    }
  }`
}

export function buildShopifyCartMutation(
  request: ShopifyCartRequest,
  options: StorefrontContextOptions = {},
): ShopifyCartMutation {
  const market = resolveStorefrontContext({ country: request.country ?? request.buyerIdentity?.countryCode, language: request.language }, options)
  const language = market.shopifyLanguage
  if (request.operation === 'get') {
    return {
      query: `query ShopifyCart($cartId: ID!, $language: LanguageCode!) @inContext(language: $language) { cart(id: $cartId) { ${CART_FIELDS} } }`,
      variables: { cartId: request.cartId, language },
    }
  }
  if (request.operation === 'create') {
    return {
      query: mutation('cartCreate', 'input: $input', '$input: CartInput!'),
      variables: {
        language,
        input: {
          lines: [{ merchandiseId: request.variantId, quantity: request.quantity }],
          buyerIdentity: { countryCode: market.countryCode },
        },
      },
    }
  }
  if (request.operation === 'add') {
    return {
      query: mutation('cartLinesAdd', 'cartId: $cartId, lines: $lines', '$cartId: ID!, $lines: [CartLineInput!]!'),
      variables: {
        language,
        cartId: request.cartId,
        lines: [{ merchandiseId: request.variantId, quantity: request.quantity }],
      },
    }
  }
  if (request.operation === 'update') {
    return {
      query: mutation('cartLinesUpdate', 'cartId: $cartId, lines: $lines', '$cartId: ID!, $lines: [CartLineUpdateInput!]!'),
      variables: { language, cartId: request.cartId, lines: [{ id: request.lineId, quantity: request.quantity, ...(request.variantId ? { merchandiseId: request.variantId } : {}) }] },
    }
  }
  if (request.operation === 'remove') {
    return {
      query: mutation('cartLinesRemove', 'cartId: $cartId, lineIds: $lineIds', '$cartId: ID!, $lineIds: [ID!]!'),
      variables: { language, cartId: request.cartId, lineIds: [request.lineId] },
    }
  }
  if (request.operation === 'buyerIdentity') {
    return {
      query: mutation('cartBuyerIdentityUpdate', 'cartId: $cartId, buyerIdentity: $buyerIdentity', '$cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!'),
      variables: { language, cartId: request.cartId, buyerIdentity: { ...request.buyerIdentity, countryCode: market.countryCode } },
    }
  }
  if (request.operation === 'deliveryAddress') {
    return {
      query: mutation('cartDeliveryAddressesAdd', 'cartId: $cartId, addresses: $addresses', '$cartId: ID!, $addresses: [CartSelectableAddressInput!]!'),
      variables: {
        language,
        cartId: request.cartId,
        addresses: [{
          selected: true,
          oneTimeUse: true,
          address: { deliveryAddress: request.address },
        }],
      },
    }
  }
  return {
    query: mutation('cartDiscountCodesUpdate', 'cartId: $cartId, discountCodes: $discountCodes', '$cartId: ID!, $discountCodes: [String!]!'),
    variables: { language, cartId: request.cartId, discountCodes: request.discountCodes ?? [] },
  }
}
