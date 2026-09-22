# OZERO Cloudflare CDN and Core Web Vitals Design

**Date:** 2026-09-22  
**Status:** Approved for implementation by the user's `begin` instruction  
**Scope:** `ozero.com`, Cloudflare Free, Nuxt 4 storefront in Docker behind OpenResty

## Objective

Reduce repeat-request origin work and improve mobile LCP without allowing customer, checkout, order, payment-result, API, or product-detail responses to become stale at the edge.

The design keeps the current hostname and Cloudflare proxy. It does not introduce Cloudflare Images as a required production dependency because the Free plan's transformation quota is too small for an ecommerce catalogue. `@nuxt/image` remains the image transformation layer and Cloudflare caches its deterministic `/_ipx/` output.

## Verified Baseline

- Desktop cold homepage: LCP 888 ms, CLS 0, TTFB 729 ms.
- Mobile lab (Slow 4G, 4x CPU): LCP 1.566 s, CLS 0, TTFB 702 ms, LCP render delay 692 ms.
- Direct origin homepage TTFB: roughly 438 ms.
- Direct origin transformed image TTFB: roughly 360 ms.
- Homepage HTML and `/_ipx/` were `CF-Cache-Status: DYNAMIC`.
- Hashed `/_nuxt/` assets were Cloudflare HIT but exposed only a four-hour browser TTL.
- The first hero image was a roughly 420 KB JPEG and was preloaded with low/automatic priority.
- `NewsletterPopup` was mounted twice; global search, cart, newsletter, and invisible Turnstile code were eager.

## Cache Policy

Origin headers are authoritative documentation of intent. Cloudflare Cache Rules mirror and enforce that intent. Rules use an allowlist for HTML rather than a broad "cache everything" rule.

| Resource | Browser policy | Edge policy | Notes |
|---|---|---|---|
| `/_nuxt/**` | 1 year, immutable | 1 year | Content-hashed build assets; exclude `/_nuxt/builds/latest.json`. |
| `/_ipx/**` | 1 year, immutable | 1 year | URL includes transformation parameters and source URL. |
| Versioned Noto fonts | 1 year, immutable | 1 year | Existing versioned font assets. |
| Stable public assets (`/logo/**`, `/og-image.jpg`, `/favicon.ico`) | 7 days | 30 days | Purged on release when changed. |
| Public HTML allowlist | revalidate (`max-age=0`) | 5 minutes, SWR 60 s | Home, collections/PLP, search, blog, about/contact/help/FAQ/size guide/policies, including locale prefixes. |
| PDP (`/product/**`) | no-store | bypass | Explicit user constraint: PDP cannot be stale. |
| Customer/transaction routes | private, no-store | bypass | Cart, account, Shopify account flow, checkout, orders, payment results, login/register/reset. |
| `/api/**` | private, no-store | bypass | Includes authenticated and public server endpoints; correctness over edge caching. |
| `/_nuxt/builds/latest.json` | no-store | bypass | Must always follow the active container/release. |

Cloudflare must also bypass caching when the request method is not GET/HEAD, an `Authorization` header exists, or the `__Host-ozero_customer` cookie exists. This prevents a future public route from leaking personalized SSR output.

## Cloudflare Free Configuration

Create one zone-level `http_request_cache_settings` ruleset with four ordered rules:

1. Cache immutable Nuxt assets, excluding `/_nuxt/builds/latest.json`.
2. Cache `/_ipx/` transformations.
3. Cache only the explicit public HTML path allowlist for five minutes.
4. Bypass sensitive/dynamic traffic. This rule is last so it wins if conditions overlap.

Enable Early Hints. Keep HTTP/2, HTTP/3, Brotli, strict SSL, and Web Analytics/RUM enabled. Leave Rocket Loader, 0-RTT, Cloudflare Fonts, and Speed Brain disabled for this rollout. Speed Brain can be evaluated separately after field data is available.

Before mutation, export the existing ruleset/settings state. After mutation, verify response headers on every resource class twice so MISS-to-HIT behavior and bypass behavior are both observed.

## Nuxt and OpenResty Changes

- Add explicit Nuxt route rules for immutable resources, public HTML, PDP, private pages, payment results, and all API routes.
- Change OpenResty's `/_nuxt/` browser cache from one hour to one year with `immutable`; retain `latest.json` as `no-store` and proxied to the active app.
- Keep origin proxy caching disabled. Cloudflare is the single HTML cache layer, avoiding double-cache invalidation.
- Deploy with the existing release script and rollback path. Purge only changed public HTML/assets after a release; do not use a global purge during normal deployment.

## Image and Rendering Changes

- Hero: responsive `sizes`, width/height ratio, WebP output, bounded quality, first image eager/preloaded with `fetchpriority="high"`; all later slides remain lazy.
- Product cards: explicit 3:4 dimensions, responsive `sizes`, WebP output, bounded quality, lazy loading, async decoding.
- Alternate product-card image is mounted only after pointer/focus intent on hover-capable devices, avoiding a second image fetch for every card during the initial page load.
- PDP HTML remains dynamic; its `/_ipx/` images still benefit from the independent image cache rule.

## JavaScript and Third-Party Loading

- Keep one newsletter popup owned by `app/app.vue`; remove the duplicate layout instance.
- Mount search, cart, and newsletter overlays only when their state first requires them, using Nuxt lazy components.
- For invisible Turnstile, defer `loadTurnstile()` until the first valid submission calls `execute()`. Managed Turnstile remains eager on pages where the visible widget is required.
- Keep Cloudflare RUM enabled for field measurements.

## Safety and Rollback

- Never cache PDP, private/transaction pages, APIs, authenticated-cookie requests, authorization-bearing requests, or non-GET/HEAD requests.
- Snapshot Cloudflare settings/rules before changes. Rollback is restoring that snapshot and disabling the new ruleset.
- Application rollback uses the existing Docker release rollback. `latest.json` remains uncached so a rollback cannot point clients at the wrong build.
- Cloudflare HTML edge TTL is only five minutes, limiting impact if a public allowlist route proves unsuitable.

## Acceptance Criteria

- Unit tests cover cache boundaries, hero/product image hints, and invisible Turnstile deferred loading.
- `pnpm test`, `pnpm typecheck`, and `pnpm build` pass.
- OpenResty configuration validates before reload.
- Live `/_nuxt/` and `/_ipx/` requests produce Cloudflare HIT on the second request with the intended browser cache headers.
- Public allowlisted HTML produces MISS then HIT (or REVALIDATED/HIT) and an edge age no greater than the configured policy.
- PDP, private routes, APIs, and `latest.json` remain DYNAMIC/BYPASS and expose no-store where required.
- Mobile lab LCP does not regress; target is at or below 1.5 seconds under the same synthetic profile.
- Field targets remain p75 LCP < 2.5 s, INP < 200 ms, CLS < 0.1 once RUM has enough traffic.

