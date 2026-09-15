# Shopify cart market and checkout boundary

Every cart API accepts `country` and `language`, with an optional `expectedBuyerCountryCode`. Supported combinations are US/EN, KR/KO and JP/JA; matching locale/Intl aliases are accepted by the shared resolver. An omitted context defaults to US/EN. Invalid explicit combinations return 400.

Cart reads apply `@inContext(language: $language)` and return the actual `buyerIdentity.countryCode`. Reads never change the buyer country. The browser intentionally synchronizes a market through `buyerIdentity` and sends its last confirmed country on ordinary writes. If that expectation differs from Shopify's current buyer country, the server returns 409 with `data.code = CART_MARKET_CHANGED` before any mutation; the browser must refresh/synchronize and retry.

For writes, the BFF reads the current cart, checks the optional expectation, synchronizes the requested country if needed, then performs the operation. These steps and checkout preparation use the same cart lock. A failed synchronization stops the operation. Shopify may already have adjusted the remote cart before a later failure; an error must not be presented as proof of rollback. Structured Shopify `userErrors` and `warnings` are retained, including adjustments returned by synchronization.

The lock coordinates requests within one Node process only. Before adding workers or application instances, replace it with shared coordination; this implementation does not promise cross-instance serialization. It also cannot lock Shopify Admin, Hosted Checkout, or other API clients. The optional country expectation detects a country mismatch, not every concurrent edit or a country changing away and back. Frontend operation generations and cross-tab invalidation complement this server boundary.

Checkout checks the selected market's `checkoutEnabled` flag (KR/JP remain disabled until review and launch approval), binds the verified server customer session, synchronizes the requested buyer country, and obtains a new cart/checkout URL in the requested language. Both responses must have the expected cart ID, nonempty lines, matching buyer country and USD currency evidence for all returned cart/line/discount costs. Missing required currency evidence fails closed. Deployment-owned checkout host validation, origin checks, buyer IP policy and session revalidation remain in place. Delivery address changes at Hosted Checkout can change the final transaction context.

The API adapter exposes `buyerCountryCode`, `warnings` and `costCurrencyCodes` on `Cart`. The latter records currency evidence rather than changing a price's label; an empty marker represents missing required cost currency data and prevents checkout.

Validation covers invalid combinations, warning/error preservation, stale expected countries, expired carts, failed country synchronization, shared checkout/write ordering, enabled localized checkout using mocked release flags, non-USD costs, and account changes. No real cart mutation or checkout/payment was executed during this implementation.

GraphQL validation used a read-only introspection of Storefront 2026-07 with the Shopify skill validator. The bundled validator hardcodes 2026-04, so a temporary copy was pointed at the fetched 2026-07 schema; the installed skill was not changed. The existing `CartCost.totalTaxAmount` selection is deprecated but remains valid in 2026-07.

References: [contextual queries](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/in-context), [cart warnings](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/cart-warnings), [Cart 2026-07](https://shopify.dev/docs/api/storefront/2026-07/objects/Cart).
