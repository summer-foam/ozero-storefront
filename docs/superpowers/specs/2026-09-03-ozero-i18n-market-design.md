# OZERO i18n and market isolation design

**Date:** 2026-09-03  
**Status:** Approved for implementation

## Goal

Run the OZERO storefront on one public domain with locale paths while continuing to use the existing Tarbo HTTP backend. Phase 1 exposes only:

- `/` — English (United States), USD
- `/ja` — Japanese (Japan), JPY

The existing backend is not changed. Locale and market are a single storefront decision: users cannot independently select a language and a currency.

## Market registry

One typed registry is the source of truth for locale routing, language tags, country, currency, availability, checkout availability, SEO alternates, and future rollout.

| Route locale | Language | Country | Currency | Public | Checkout |
|---|---|---|---|---|---|
| `en` | `en-US` | US | USD | Yes | Yes |
| `ja` | `ja-JP` | JP | JPY | Yes | No |
| `en-GB` | `en-GB` | GB | GBP | No | No |
| `es` | `es-MX` | MX | MXN | No | No |
| `en-CA` | `en-CA` | CA | CAD | No | No |

Disabled markets remain configuration only. They must not create routes, switcher entries, sitemap URLs, or hreflang links.

## Request boundary

The browser calls the same origin under `/api/tarbo/**`. A Nitro catch-all proxy forwards only to the private `NUXT_API_BASE`, which is expected to be `http://api.tarbo.shop/api` for this backend.

The browser API client sends an internal `X-Ozero-Locale` header. The proxy validates the locale against the enabled registry and replaces any client-provided `currency` header with the registry currency before forwarding. Missing locale defaults to `en`; invalid or disabled locales return HTTP 400.

The proxy preserves method, path, query, body, authorization, upstream status, and response envelope. It does not forward browser cookies, Host, Origin, Referer, or a caller-supplied currency. The fixed upstream base and validated path prevent open-proxy and traversal behavior. Responses are private and `no-store`.

## Data isolation

Backend content is market-specific. Every cache key for backend-derived content includes the market identity. Japanese requests never fall back to USD content. When JPY content is absent, the localized page shows unavailable/not-found state and must not silently reuse the English dataset.

Static interface copy uses OZERO-owned English as the source and a reviewed Japanese AI translation. Backend error text is mapped to stable frontend error codes where known; unknown errors use a localized generic message.

## Cart behavior

Cart persistence moves to a versioned market-aware shape. New items retain enough stable identity to locate the target-market product and variant: product slug, source market, SKU code when available, color ID, and size ID.

Before a locale switch becomes final, each line is revalidated against the target-market PDP dataset with bounded concurrency. Available lines receive target title, image, price, currency, stock, and variant identity; unavailable or unidentifiable legacy lines are removed. The update is atomic. A network failure cancels the switch and leaves the current locale and cart unchanged. Direct navigation to another locale performs the same guard before cart interaction.

## Checkout behavior

Phase 1 checkout is enabled only for the US market. `/ja/checkout` renders a localized unavailable state and does not call shipping, order, or payment endpoints. Enabling Japanese checkout later requires explicit address, shipping, tax, payment, and legal validation.

## SEO and policies

`useLocaleHead` supplies canonical and hreflang metadata only for enabled locales. Dynamic localized URLs are advertised only when that market has content. Missing localized content is not indexed.

Policy pages share one approved OZERO English source and a Japanese translation. Translation does not invent region-specific legal promises; legal review remains a release gate.

## Quality gates

- Catalog parity, interpolation parity, blank-value detection, source-key references, untranslated Japanese heuristics, and static-copy scanning.
- Unit tests for market lookup, path handling, proxy security and currency injection, cache keys, cart reconciliation, and checkout gating.
- `pnpm i18n:check`, `pnpm test`, `pnpm typecheck`, and `pnpm build:dev` before completion.
- `pnpm api:verify-markets` is a manual, read-only live-backend check and is not a CI dependency.

