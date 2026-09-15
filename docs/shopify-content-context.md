# Shopify catalog and content context

All public catalog, navigation, announcement, home, support, search-term, wishlist-product, and browsing-history product reads resolve the same storefront context:

| Entry | Country | Shopify language |
| --- | --- | --- |
| `/` | US | EN |
| `/ko` | KR | KO |
| `/ja` | JP | JA |

`resolveStorefrontContext` in `config/storefront-markets.ts` owns validation and aliases. The public BFF defaults an omitted context to US/EN, infers the matching country or language when one is supplied, and rejects unsupported or conflicting combinations with HTTP 400. Query parameters carry the context, so intermediary caches and Nuxt data keys separate each market. Explicit Shopify configuration errors remain 503; upstream failures remain 502. A missing product remains `product: null`; the PDP decides how to render that absence. Failed live catalog calls never substitute mock products or mock collections.

## Variant identity and translations

Shopify translates option names and values as well as product copy. A Korean label such as `검정` must not become the identifier used to find a variant.

For a non-English product detail request, `fetchShopifyCatalog` loads the requested language first. Only when the product exists does it fetch its EN identity baseline **with the same country**. It joins the two variant lists by Shopify variant GID. The stable frontend model keeps source option values in `colorId`, `sizeId`, and color/size IDs, and uses translated labels for presentation. Prices, availability, titles, and images come from the requested market payload. The baseline cannot resurrect a product absent from that market. Missing or inconsistent baseline identities fail the read rather than guessing a variant.

Both handle and product-ID detail reads paginate variants. A broken/repeated cursor or product change fails the request instead of returning an incomplete options list.

Collection filters retain the existing `spec_5`/`spec_6` URL IDs and source `Color`/`Size` values. Shopify filter input identifies the corresponding translated display label; translated labels are never sent back as the filter value. New option values outside the existing merchandising filter set remain outside this change.

## Links and product descriptions

The menu adapter converts known internal Shopify routes before adding the active locale. Examples:

- `/en/products/gloves?variant=1#fit` becomes `/ko/product/gloves?variant=1#fit`.
- `/pages/about` becomes `/ja/about`.
- `/policies/refund-policy` becomes `/ko/policies/returns`.

Configured store and site domains are internal. Other domains, including other `myshopify.com` shops, remain external. Query strings, fragments, and document anchors are preserved. The same mapping covers CTA fields and sanitized product/policy HTML links; image URLs are unchanged.

The existing structured English product-description parser still supplies feature/specification sections. HTML outside that recognized structure is retained as sanitized `ProductDetail.descriptionHtml`. Unknown sections following recognized sections are retained without duplicating extracted sections. Render this field only through the existing sanitized HTML presentation; do not interpolate raw Shopify HTML directly into components.

## Asynchronous reads

Nuxt data keys include market context. Search discovery captures its country/language at the same time as its cache key, before asynchronous work starts. Saved-product loads use a generation guard. History reloads invalidate previous market reads immediately. Collection market changes reset inherited filters/page depth and invalidate old append requests, including quick switches back to a prior market. A direct initial filtered URL is still parsed using its legacy filter IDs.

## Verification

Regression coverage includes translated Korean option labels with stable GIDs, same-country identity baselines, null products versus upstream errors, strict context validation, translated filters with source values, mixed internal/external links, preserved query/hash values, search cache races, and stale collection appends during market switches.

The modified CMS/support/search operations and generated catalog operation shapes were validated against Shopify's Storefront schema. The existing `ProductOption.values` field remains valid but deprecated; migrating it to `optionValues` is separate work.

References: [contextual queries](https://shopify.dev/docs/api/storefront/2026-07/queries/product), [translated storefront content](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/markets/multiple-languages).
