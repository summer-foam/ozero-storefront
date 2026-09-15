# Country selection and cart recovery

## Available markets

| Country | Locale | Shopify context | Currency | Public / checkout |
| --- | --- | --- | --- | --- |
| United States | `en` | US / EN | USD | Enabled |
| Japan | `ja` | JP / JA | USD | Enabled |
| South Korea | `ko` | KR / KO | USD | Enabled |

GB, MX and CA remain disabled placeholders. Japan and Korea retain their existing `indexable: false` SEO control pending localized content review; this does not prevent browsing or checkout. Shopify remains authoritative for pricing, product availability, shipping and final checkout eligibility.

## Interaction

The Vuori reference informed the interaction; the component retains OZERO typography, neutral colors and square controls. Desktop uses a globe and country code. Mobile uses the country name and “Change location”. Both open one shared Nuxt UI dialog. The mobile menu finishes closing before the dialog opens.

- Every opening starts with the current country. Selecting a country changes only the draft.
- Confirm changes the localized route and synchronizes the cart. Cancel, close, outside click and Escape discard the draft while idle.
- During confirmation, duplicate actions and dismissal are disabled. Checkout in progress also blocks country switching.
- Product paths, variant query values and hashes are preserved; existing incompatible catalog filter clearing is retained.
- Navigation failure leaves a retryable error. If navigation succeeds but cart refresh fails, the dialog reflects the actual new country and offers a cart-only retry. It never claims that Shopify rolled back a partially applied update.
- Keyboard focus returns to the desktop trigger or mobile menu button after closing.

## Cart state

`marketReady: false` means that the cart context has not been verified. `marketBusy` means synchronization is running. `syncError` means a request or returned cart verification actually failed.

Window focus no longer immediately sets a failure. It clears stale checkout context and performs one queued refresh, unless checkout or a market operation is already in progress. Cross-tab storage changes invalidate local context without automatically writing the background tab's country back to Shopify. An inline notice inside the cart page or the manually opened cart drawer offers an explicit refresh in that state. The notice is not mounted in the global app shell: background refreshes, failures and adjustment notices never add a banner to the homepage, product pages or other browsing pages. The country-selection dialog keeps feedback for the switch the customer explicitly initiated.

Synchronization is deduplicated by country and operation intent. A storage event invalidating an in-flight operation prevents its response from satisfying a newer intent. Cart contents survive network failures; mutations and checkout remain protected until context is verified. Editing variants or moving items to a wishlist also respects this boundary.

## Reported SSL failure

On 2026-09-15, Playwright CLI and Chrome DevTools Protocol traced the failing homepage request to Shopify's **Customer Privacy banner** (`storefront-banner.js`), before checkout was opened:

`https://checkout.ozero-store.myshopify.com/api/unstable/graphql.json`

TLS negotiation failed for that nested Shopify hostname. `ozero-store.myshopify.com` negotiated TLS successfully; a read-only request using the storefront's public banner token succeeded there. The banner uses the configured hostname directly.

The required production configuration for the currently observed domains is:

```dotenv
NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN=ozero-store.myshopify.com
NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN=ozero.cc
```

**These production environment changes and deployment have not been performed by this code change.** Apply them to the deployment's environment and rebuild/restart the application. Confirm that the homepage no longer requests the nested `checkout.*.myshopify.com` hostname.

The privacy client now rejects malformed hostnames and nested `myshopify.com` subdomains before loading the SDK, with a warning identifying the environment variable without exposing tokens or configured values. Missing configuration still leaves tracking disabled. Valid custom domains are preserved; the application does not rewrite SDK-provided checkout URLs or disable TLS validation.

Cross-domain consent sharing is a separate configuration concern: Shopify documents a shared parent domain for storefront and checkout cookies. The bare Shopify domain above fixes this request's hostname but does not establish cookie sharing with `ozero.cc`. A custom checkout domain such as `checkout.ozero.cc` must first be bound and TLS-ready in Shopify before using it for that purpose. See [Shopify Customer Privacy API](https://shopify.dev/docs/api/customer-privacy).

## Main files

- `components/layout/MarketSwitcher.vue`: country trigger.
- `components/layout/MarketSelectionModal.vue`: draft, confirmation and recovery UI.
- `components/layout/AppHeader.vue`: shared dialog and mobile focus coordination.
- `composables/useMarketSwitch.ts`: explicit navigation/cart outcomes and retry.
- `stores/cart.ts`: cart synchronization and stale-response protection.
- `components/layout/StorefrontMarketNotice.vue`: inline cart state and retry event; rendered only by the cart page and cart drawer. The page retries through `refreshCart()` to also reset old checkout/coupon errors.
- `config/storefront-markets.ts`: public and checkout availability.
- `services/analytics/shopify-privacy.client.ts`: privacy configuration guard.

## Verification

The read-only Shopify market check on 2026-09-15 at 14:16 UTC confirmed all three requested country/language contexts, product availability and USD prices. Unit tests cover draft cancellation/reset, mobile menu sequencing, switch outcomes, focus recovery, cross-tab races, real localized checkout release flags and privacy configuration. The final results below distinguish automated checks, guest checkout preparation and browser interaction from payment or merchant-content acceptance.

To repeat the repository quality checks:

```sh
pnpm test
pnpm i18n:check
pnpm typecheck
pnpm build:dev
node --env-file=.env.development scripts/shopify-markets-check.mjs
```

### Results — 2026-09-15

| Check | Result |
| --- | --- |
| Full unit suite | 244 files, 1,441 tests passed; initial two old release-flag expectations were updated to the approved public JP/KR configuration |
| i18n catalogs | Complete and consistent |
| Nuxt typecheck | Passed |
| Development-environment production build | Passed; existing dependency/source-map, chunk-size and localhost site-config warnings remain |
| Shopify contexts | US/EN, JP/JA and KR/KO matched, available product, USD |
| Disposable guest checkout | All three countries returned the same cart, matching buyer country, USD cost evidence and an HTTPS checkout URL |
| Postal-zone shipping | All three synthetic postal-zone samples returned ready/USD with the local server's dynamic-shipping override |
| Desktop Chrome | Three options, draft-only selection, cancel/reset, Escape, focus return and US → JP passed |
| Mobile width, 390 × 844 | Menu closes before modal; cancel returns focus; JP → KR → US passed; Japanese and Korean dialog layouts inspected |
| Real-cart outage/retry | Injected 503 on buyer-country synchronization; JP route remained selected, item survived, localized retry restored the cart and closed the dialog |
| Product route | JP → KR → US preserved the product path, actual variant GID, marketing parameter and hash |
| Focus / checkout return | Focus issued a successful refresh without an immediate failure; checkout popup reached HTTPS, country trigger stayed disabled, direct window closure restored CHECKOUT without a false region error |
| Cleanup | All script carts and the browser cart had their test lines removed; no orders/payments submitted |
| Independent code review | No actionable findings in privacy configuration, dialog, switching or cart recovery changes |

The Windows environment required invoking installed binaries directly: `node node_modules/vitest/vitest.mjs run --maxWorkers=2`, `node node_modules/nuxt/bin/nuxt.mjs typecheck --dotenv .env.development` and `node node_modules/nuxt/bin/nuxt.mjs build --dotenv .env.development`. These run the same project tools as the package scripts.

Repeat live guest checkout checks against an isolated local server with `node scripts/shopify-country-switch-smoke.mjs --live`. Add `--shipping` only when that server runs with `NUXT_PUBLIC_SHIPPING_MODE=dynamic`. `CART_SMOKE_BASE_URL` defaults to `http://localhost:3031`; its origin must match that server's `NUXT_PUBLIC_SITE_URL`. The script removes its disposable cart lines. Synthetic postal-zone estimates do not prove a real address is deliverable. This run did not change merchant shipping/payment settings or submit orders/payments; logged-in checkout, real-address fulfillment and native-device payment acceptance remain separate checks.

Browser screenshots: [desktop](assets/country-switcher/desktop.png), [Japanese mobile](assets/country-switcher/mobile-ja.png), [Korean mobile](assets/country-switcher/mobile-ko.png), [localized cart retry](assets/country-switcher/cart-retry-ja.png).


## Rollback

To pause a market, change its `listed` and `checkoutEnabled` flags in `config/storefront-markets.ts` and rebuild. Keep country/currency validation and cart recovery protections enabled. Privacy hostnames must remain verified, TLS-ready domains even if the UI release is rolled back.

## Quiet background refresh — follow-up

Background cart synchronization remains automatic. Status, real failures, adjustments and manual retry now appear only inside the cart page or the cart drawer opened by the customer. The cart-page notice replaces the previous separate error block, avoiding duplicate retry controls. Checkout validation and the explicit country-switch dialog remain in place. Earlier screenshots showing a page-top cart banner record the initial implementation; this follow-up removes that placement.

Follow-up verification: 46 related cart/market/checkout tests passed, Nuxt typecheck passed, and the development-environment build passed. Playwright CLI injected display-only cart states in an isolated browser: the homepage showed neither refreshing nor failure text; the opened drawer displayed the failure and its retry cleared it; the cart page displayed refreshing/failure inside main content with exactly one retry control, which cleared the failure. No live Shopify cart was created for these display checks. Screenshots: [quiet homepage](assets/country-switcher/home-quiet-refresh.png), [inline cart recovery](assets/country-switcher/cart-inline-refresh.png).
