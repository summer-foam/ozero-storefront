# `ozero.cc` to `ozero.com` Domain Cutover Runbook

This is an operator runbook. It makes no DNS, Cloudflare, Shopify, 1Panel, or production-secret changes by itself. Record the operator, timestamp, old/new values, release ID, DNS TTLs, Shopify object identifiers, and verification evidence in the change ticket.

The canonical production origin is `https://ozero.com`. `https://www.ozero.com` and the temporary storefront host `https://ozero.cc` become exact-host redirect sources only after the apex deployment passes smoke tests.

## Non-negotiable boundaries

- Never create a wildcard `*.ozero.cc` redirect. `mail.ozero.cc`, `mail-api.ozero.cc`, `mail-www.ozero.cc`, and `mail-docs.ozero.cc` are mail/service hosts and must remain untouched.
- Redirect only exact storefront hosts, only GET/HEAD, and preserve path and query. Do not redirect POST requests, OAuth callbacks, or webhook deliveries.
- The `ozero.cc` test storefront remains globally non-indexable until it becomes a redirect source.
- The `ozero.com` image must be freshly built with `SITE_URL=https://ozero.com`; changing DNS or runtime environment alone is insufficient.
- Keep Cloudflare proxying, Full (strict), origin firewall restrictions, AOP, and current real-IP ranges in place throughout the move.
- Do not build a cookie/local-storage bridge. Customers reauthenticate; local carts, wishlist, analytics state, and consent may need to be recreated.

## Operator values

Fill these in outside the repository:

```text
CHANGE_TICKET=<ID>
CUTOVER_OPERATOR=<NAME>
CUTOVER_START_UTC=<TIMESTAMP>
PREVIOUS_RELEASE_ID=<RELEASE>
NEW_RELEASE_ID=<RELEASE>
ORIGIN_IPV4=<DROPLET_IPV4>
OZERO_COM_ZONE_ID=<CLOUDFLARE_ZONE_ID>
OZERO_CC_ZONE_ID=<CLOUDFLARE_ZONE_ID>
SHOPIFY_APP_ID=<APP_ID>
SHOPIFY_CHECKOUT_HOST=<LIVE_CHECKOUT_URL_HOST>
SHOPIFY_WEBHOOK_IDS=<ACTUAL_ENABLED_WEBHOOK_IDS>
ROLLBACK_DECISION_OWNER=<NAME>
```

Do not put certificates, API tokens, Turnstile secrets, customer data, or private keys in this record.

## Current and target configuration

| Contract | Temporary test | Canonical production |
|---|---|---|
| `NUXT_PUBLIC_SITE_URL` and CI `SITE_URL` | `https://ozero.cc` | `https://ozero.com` |
| Canonical/hreflang/sitemap | `ozero.cc`, with site non-indexable | `ozero.com`, indexable public routes |
| Turnstile server hostname | `NUXT_TURNSTILE_HOSTNAMES=ozero.cc` | `NUXT_TURNSTILE_HOSTNAMES=ozero.com` |
| Customer Account callback | `https://ozero.cc/api/shopify/auth/callback` | `https://ozero.com/api/shopify/auth/callback` |
| Customer Account JavaScript origin | `https://ozero.cc` | `https://ozero.com` |
| Fixed base logout URI | `https://ozero.cc/login?logged_out=1` | `https://ozero.com/login?logged_out=1` |
| App URL | `https://ozero.cc` | `https://ozero.com` |
| Embedded merchant page | `https://ozero.cc/shopify/account-requests` | `https://ozero.com/shopify/account-requests` |
| Privacy storefront root | `ozero.cc` | `ozero.com` |
| Current verified checkout/privacy host | `ozero-store.myshopify.com` | Re-read actual live checkout URL; use its exact bare host |

Shopify Customer Account callback URLs must be HTTPS and JavaScript origins are exact origins; see Shopify's [Customer Account API setup](https://shopify.dev/docs/storefronts/headless/building-with-the-customer-account-api/getting-started). Customer Privacy receives bare root domains and requires the checkout/storefront relationship to be validated against the live configuration; see the [Customer Privacy API](https://shopify.dev/docs/api/customer-privacy).

### Logout URI implementation check

The cutover target is one fixed Shopify-registered URI: `https://ozero.com/login?logged_out=1`, with locale restoration after return. The current server handler can emit `/ja/login?logged_out=1` or `/ko/login?logged_out=1` when its POST receives a locale query. Before removing any temporary exact logout entries, verify the deployed UI and route emit only the fixed URI. If localized destinations still occur, treat that as a release blocker or temporarily register those two exact URIs; never use a wildcard. Record the chosen resolution in the change ticket.

## Before the maintenance window

### 1. Snapshot and rollback readiness

- Record Cloudflare DNS, proxy, redirect, WAF/rate-limit, TLS, and AOP configuration for both zones.
- Export or record the exact OpenResty vhosts, active certificates, DigitalOcean firewall, current Cloudflare CIDR source date, current release manifest, `current.json`, and `previous.json`.
- Confirm the previous image and matching runtime snapshot still exist and pass health checks.
- Lower only the required DNS TTLs far enough in advance. Do not weaken proxy/origin controls.
- Define rollback authority and thresholds: sustained 5xx, login callback failures, checkout-preparation/Checkout Kit failure, webhook signature/delivery failure, or incorrect indexing/redirect behavior.

### 2. Keep the temporary site non-indexable

On exact host `ozero.cc`, retain both controls and verify them at the public edge:

```nginx
add_header X-Robots-Tag "noindex, nofollow, noarchive" always;

location = /robots.txt {
    default_type text/plain;
    return 200 "User-agent: *\nDisallow: /\n";
}
```

Cloudflare-managed robots behavior must not prepend a conflicting `Allow`. Check representative HTML, errors, and `/_nuxt/builds/latest.json` because nested `add_header` directives can change inheritance.

```bash
curl -fsSI https://ozero.cc/ | grep -i '^x-robots-tag:'
curl -fsS https://ozero.cc/robots.txt
```

Expected before cutover: `X-Robots-Tag` contains `noindex` and robots contains `Disallow: /`.

### 3. Prepare the canonical origin

- Obtain a valid origin certificate covering exact required web hosts and verify expiry/SANs.
- Create an `ozero.com` OpenResty vhost pointing to the same loopback Nuxt service and include the shared static-asset locations.
- Do not copy the test vhost's global `X-Robots-Tag: noindex` or `Disallow: /` location.
- Proxy exact `ozero.com` and `www.ozero.com` DNS records through Cloudflare and use Full (strict).
- Confirm TCP 80/443 still accepts only current Cloudflare ranges, AOP is enforced, TCP 3000 remains loopback-only, and direct-origin requests fail. Follow the [origin runbook](cloudflare-turnstile-waf-runbook.md#required-origin-baseline).

### 4. Prepare, but do not prematurely switch, application configuration

Stage a production runtime environment with placeholders replaced outside Git:

```dotenv
NUXT_PUBLIC_SITE_URL=https://ozero.com
NUXT_PUBLIC_USE_MOCK=false
NUXT_TURNSTILE_HOSTNAMES=ozero.com
NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip
NUXT_SHOPIFY_BUYER_IP_HEADER=cf-connecting-ip
NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN=ozero.com
NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN=<ACTUAL_LIVE_CHECKOUT_HOST>
```

Keep `NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS` blank unless a live Shopify checkout/account URL uses an additional exact verified hostname. `NUXT_SHOPIFY_STORE_DOMAIN` is already trusted separately. Preserve stable session and encryption keys through cutover.

Create both production Turnstile widgets with `ozero.cc` and `ozero.com` temporarily allowed, but configure each Nuxt deployment to validate only its active hostname. Do not add `www` or localhost to production widgets.

### 5. Prepare every Shopify destination

Record the existing and target value for each item; avoid relying on changing Shopify UI labels.

- Headless storefront/application URL: `https://ozero.com`.
- Customer Account callback: `https://ozero.com/api/shopify/auth/callback`.
- Customer Account JavaScript origin: `https://ozero.com`.
- Fixed logout URI: `https://ozero.com/login?logged_out=1`, subject to the implementation check above.
- Embedded app URL/page: `https://ozero.com/shopify/account-requests` where the app configuration requires it.
- Shopify signed webhook destinations actually enabled for this repository:
  - `https://ozero.com/api/shopify/webhooks/account-orders`
  - `https://ozero.com/api/shopify/webhooks/restock`
- Mail-provider webhook destinations, if enabled:
  - `https://ozero.com/api/webhooks/restock-plunk`
  - `https://ozero.com/api/webhooks/restock-resend`
- Checkout allowlist: actual host returned by the live Shopify `checkoutUrl`; currently observed as `ozero-store.myshopify.com`.
- Customer Privacy checkout root: that same actual bare checkout host, unless a verified same-root custom checkout is active.
- Customer Privacy storefront root: `ozero.com`.

Webhook URLs must be edited directly. Do not point Shopify/provider POST delivery at an old host and depend on a redirect. Preserve webhook secrets and signature verification.

### 6. Privacy and disclosure

Before enabling Invisible Turnstile for newsletter/login, update the public privacy policy to name Cloudflare Turnstile, explain bot/security processing on contact, guest order lookup, newsletter, and login, and link the [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/). Confirm the Shopify Customer Privacy banner still loads and can persist/reopen consent on the new origin.

## Maintenance-window rollout

1. Freeze unrelated DNS, Cloudflare, Shopify app, and deployment changes.
2. Add/verify the target Shopify URL, callback, JavaScript origin, logout URI, merchant URL, webhook destinations, checkout host, and privacy roots while old values remain available where Shopify permits overlap.
3. Set the GitHub deployment environment `SITE_URL=https://ozero.com`.
4. Publish a fresh immutable image built for `https://ozero.com`; do not reuse the `ozero.cc` image.
5. Deploy the matching runtime snapshot with `NUXT_PUBLIC_SITE_URL=https://ozero.com` and target host-dependent values. Build label, release manifest, and runtime URL must agree.
6. Route proxied `ozero.com` to the prepared vhost. Keep old-host redirects disabled while smoke tests run.
7. Run the canonical smoke tests below.
8. If healthy, enable exact-host GET/HEAD redirects from `www.ozero.com` and `ozero.cc` to apex. Add `www.ozero.cc` only if it is an actual storefront alias. Never match `*.ozero.cc`.
9. Update old Shopify/provider webhook destinations only after their new exact destinations pass signature tests; monitor delivery retries.
10. Observe for at least one business cycle before removing temporary `ozero.cc` callback/widget allowances.

## Exact-host redirect template

Use separate exact host vhosts/rules. This OpenResty template intentionally refuses non-GET/HEAD methods rather than redirecting them:

```nginx
server {
    listen 443 ssl;
    server_name www.ozero.com;
    # <VERIFIED_CERTIFICATE_AND_AOP_CONFIGURATION>
    if ($request_method !~ ^(GET|HEAD)$) { return 404; }
    return 301 https://ozero.com$request_uri;
}

server {
    listen 443 ssl;
    server_name ozero.cc;
    # <VERIFIED_CERTIFICATE_AND_AOP_CONFIGURATION>
    if ($request_method !~ ^(GET|HEAD)$) { return 404; }
    return 301 https://ozero.com$request_uri;
}
```

Do not use `server_name *.ozero.cc`, a zone-wide forwarding rule, or a hostname suffix match. Validate the generated OpenResty configuration before reload. If exact method handling is implemented at Cloudflare instead, verify the same outcomes and keep the origin vhost deny-safe.

## Smoke tests

### Domain, TLS, redirect, and SEO

- `https://ozero.com/` and representative English/Japanese/Korean public routes return the new release.
- `https://www.ozero.com/<path>?<query>` redirects once to the same apex path/query.
- `https://ozero.cc/<path>?<query>` redirects once to the same apex path/query after cutover.
- mail/service hosts do not redirect or resolve to the storefront.
- direct origin-IP access fails while proxied access succeeds.
- canonical, hreflang, Open Graph URLs, sitemap, and structured data use `https://ozero.com`.
- Production `robots.txt` does not contain the temporary `Disallow: /`, and public pages do not carry the temporary global `noindex` header/meta.
- Private routes remain noindex/no-store.

### Application and Shopify

- Public catalog, PDP, search, and static assets work without mixed content or CSP-enforced breakage; review CSP Report-Only violations.
- Managed Turnstile succeeds for contact and guest order lookup with exact actions; Invisible succeeds for newsletter and login.
- A reused token is rejected and each retry receives a fresh token.
- Login callback lands on `ozero.com`; logout uses a Shopify-registered exact URI; customers are expected to reauthenticate after the origin change.
- Existing browser-local cart/wishlist/consent state is not expected to migrate. Create a fresh test cart and verify cart read/write, shipping, checkout preparation, Checkout Kit, and Shopify Hosted Checkout.
- Checkout URL host matches the exact configured/observed Shopify host. Nuxt does not receive payment data.
- Customer Privacy banner reads/writes consent and its storefront/checkout roots match the actual deployment.
- Merchant App Bridge page loads in Shopify Admin and remains frameable only by the intended Shopify origins.
- Send signed test deliveries for every enabled webhook and verify 2xx/deduplication. Do not replay a real non-idempotent delivery manually.

### Monitoring window

Watch Cloudflare and application metrics for 401/403/429/5xx, Turnstile 403/503, OAuth callback errors, cart/checkout failures, webhook retries/signature failures, AOP/origin errors, CSP violations, and unexpected crawler/indexing activity. Compare with the pre-cutover baseline and record the decision to continue or roll back.

## Rollback

Rollback is coordinated state restoration, not only a container rollback:

1. Stop new redirects and restore the prior exact DNS/vhost routing.
2. Restore the previous image and its matching runtime snapshot together.
3. Restore GitHub `SITE_URL`, `NUXT_PUBLIC_SITE_URL`, Turnstile hostname, privacy roots, and any other host-dependent runtime values.
4. Restore Shopify application URL, callback/JavaScript origin/logout URI, merchant URL, and every webhook destination to the known-good exact values.
5. Restore Cloudflare redirect/rate/WAF state without disabling AOP, firewall restrictions, or DDoS protection.
6. Revalidate `ozero.cc` noindex/`Disallow: /` if it becomes the temporary storefront again.
7. Confirm login, a new cart, checkout preparation, hosted checkout, privacy consent, and webhook delivery.
8. Record external Shopify operations that occurred during the window; image rollback cannot undo orders, customer changes, or provider deliveries.

Customers should be told to sign in again and recreate local cart state after either direction of domain change. Do not attempt to copy authentication cookies or local storage across origins.

## Completion record

```text
CUTOVER_END_UTC=<TIMESTAMP>
ACTIVE_RELEASE_ID=<RELEASE>
ACTIVE_CANONICAL=https://ozero.com
REDIRECT_RULE_IDS=<IDS>
SHOPIFY_CONFIGURATION_VERIFIED_BY=<NAME>
WEBHOOK_TEST_RESULTS=<TICKET_OR_LOG_REFERENCE>
SEO_NOINDEX_REMOVAL_VERIFIED_BY=<NAME>
MONITORING_WINDOW_END_UTC=<TIMESTAMP>
ROLLBACK_REQUIRED=yes|no
```

Related documentation: [security architecture](storefront-security-hardening.md), [Cloudflare/Turnstile/WAF/origin](cloudflare-turnstile-waf-runbook.md), and [DigitalOcean deployment](digitalocean-deployment.md).
