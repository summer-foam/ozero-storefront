# `ozero.cc` to `ozero.com` Domain Cutover Runbook

This is an operator runbook. It makes no DNS, Cloudflare, Shopify, 1Panel, or production-secret changes by itself. Record the operator, timestamp, old/new values, release ID, DNS TTLs, Shopify object identifiers, and verification evidence in the change ticket.

The canonical production origin is `https://ozero.com`. `https://www.ozero.com` and the temporary storefront host `https://ozero.cc` become exact-host redirect sources only after the apex deployment passes smoke tests **and** all old-host OAuth and webhook traffic has drained.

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
SHOPIFY_CONNECTED_PRIVACY_CHECKOUT_HOST=<VERIFIED_SAME_ROOT_HOST>
SHOPIFY_WEBHOOK_IDS=<ACTUAL_ENABLED_WEBHOOK_IDS>
OLD_HOST_CALLBACK_DRAIN_END_UTC=<TIMESTAMP>
OLD_HOST_WEBHOOK_DRAIN_END_UTC=<TIMESTAMP>
PRIVACY_EXCEPTION_ACCEPTANCE=<TICKET_OR_NONE>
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
| Checkout URL allowlist host | Re-read the exact host returned by Shopify | Re-read the exact host returned by Shopify |
| Supported Customer Privacy checkout root | A verified Shopify-connected checkout sharing the storefront root, if configured | A verified Shopify-connected same-root checkout such as `checkout.ozero.com` |

Shopify Customer Account callback URLs must be HTTPS and JavaScript origins are exact origins; see Shopify's [Customer Account API setup](https://shopify.dev/docs/storefronts/headless/building-with-the-customer-account-api/getting-started). Customer Privacy receives bare root domains; the supported production design requires a verified Shopify-connected checkout hostname under the same registrable root as the storefront, then an end-to-end consent smoke test on that checkout. See the [Customer Privacy API](https://shopify.dev/docs/api/customer-privacy).

A `*.myshopify.com` checkout is cross-root and cannot share the storefront's consent cookie. Treat that topology as a documented, unsupported consent-handoff exception, never the default: obtain explicit privacy/legal acceptance, record the limitation and ticket in `PRIVACY_EXCEPTION_ACCEPTANCE`, and test what the checkout actually presents. Do not imply that setting the checkout root to a `myshopify.com` hostname makes cross-root consent portable.

### Logout URI implementation check

The cutover target is one fixed Shopify-registered URI: `https://ozero.com/login?logged_out=1`, with locale restoration after return. The 2026-09-18 implementation returns the Shopify logout URL as JSON from an origin-checked POST, always uses the fixed URI, and restores a short-lived locale cookie to the localized homepage on return. See [logout flow](shopify-logout.md). Deploy and verify all three locales before removing temporary localized logout entries; older deployments can still emit `/ja/login?logged_out=1` or `/ko/login?logged_out=1`. Never use a wildcard. Record the deployed version and verification in the change ticket.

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
NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN=<VERIFIED_SHOPIFY_CONNECTED_SAME_ROOT_CHECKOUT_HOST>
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
- Checkout allowlist: the exact host returned by the live Shopify `checkoutUrl`; this is independent from the Customer Privacy cookie-sharing requirement.
- Customer Privacy checkout root: a verified Shopify-connected same-root checkout such as `checkout.ozero.com`. Smoke-test consent on that host before release.
- Customer Privacy storefront root: `ozero.com`.

Webhook URLs must be edited directly. Do not point Shopify/provider POST delivery at an old host and depend on a redirect. Preserve webhook secrets and signature verification.

If the only available checkout is under `*.myshopify.com`, leave the supported same-root rollout blocked unless privacy/legal explicitly accepts the unsupported cross-root consent handoff. Record that acceptance and the observed checkout behavior; do not silently substitute the `myshopify.com` hostname as the supported Customer Privacy checkout root.

### 6. Privacy and disclosure

Before enabling Invisible Turnstile for newsletter/login, update the public privacy policy to name Cloudflare Turnstile, explain bot/security processing on contact, guest order lookup, newsletter, and login, and link the [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/). Confirm the Shopify Customer Privacy banner still loads and can persist/reopen consent on the new origin.

## Maintenance-window rollout

1. Freeze unrelated DNS, Cloudflare, Shopify app, and deployment changes.
2. Add the new `ozero.com` callback, JavaScript origin, fixed logout URI, merchant URL, and every new webhook destination while retaining old registrations where Shopify/provider configuration permits overlap.
3. Send signed test deliveries to every new webhook destination and verify 2xx, signature validation, expected side effects, and deduplication **before** retiring any old destination. Never test by replaying a real non-idempotent delivery.
4. Set the GitHub deployment environment `SITE_URL=https://ozero.com`, publish a fresh immutable image built for that URL, and deploy its matching runtime snapshot. Do not reuse the `ozero.cc` image; build label, release manifest, and runtime URL must agree.
5. Route proxied `ozero.com` to the prepared vhost, run the canonical smoke tests, and begin monitoring new and old webhook traffic.
6. Stop new OAuth initiation on `ozero.cc`. In particular, stop old-host login UI initiation and reject `POST https://ozero.cc/api/shopify/auth/login` with a retry/maintenance response. Continue serving the exact old callback `GET https://ozero.cc/api/shopify/auth/callback` on the old runtime with **no redirect**.
7. Drain host-bound OAuth transactions for the configured 10-minute transaction TTL plus an operator-recorded safety margin. Monitor old callback requests and errors. If the old and new runtimes cannot operate in parallel, finish this drain before replacing the old runtime.
8. Keep old webhook destinations active while monitoring deliveries to both hostnames. After the new destinations remain healthy for the approved observation window and old-host retries/traffic reach the recorded removal threshold, remove the old webhook registrations. Do not rely on redirects for POST delivery.
9. Remove the old callback registration only after the OAuth drain window has elapsed and monitoring shows no outstanding old-host callback traffic. Remove temporary old-host Turnstile allowances only when no old surface needs them.
10. Only after steps 6–9 are evidenced in the change ticket may `ozero.cc` and any verified storefront alias become redirect-only: enable exact-host GET/HEAD redirects to apex and return 404 for POST and all other methods. Add `www.ozero.cc` only if it is an actual storefront alias. Never match `*.ozero.cc`.

Before the final retirement gate in step 10, `ozero.cc` must not use the redirect vhost below. It must remain non-indexable while the exact OAuth callback and webhook paths are reachable on the old runtime; stop new user traffic with path-specific maintenance controls that do not intercept those paths.

## Final-stage exact-host redirect template

Apply this template only after old callback and webhook registrations are removed and their monitored traffic is drained. Use separate exact-host vhosts/rules. The template intentionally refuses non-GET/HEAD methods rather than redirecting them:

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
- `https://ozero.cc/<path>?<query>` redirects once to the same apex path/query only after the final retirement gate.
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
- Customer Privacy banner reads/writes consent on `ozero.com`, persists/reopens correctly, and is honored on the verified Shopify-connected same-root checkout (for example `checkout.ozero.com`). If privacy/legal accepted the unsupported `myshopify.com` exception, verify and record the actual cross-root checkout behavior instead of claiming consent handoff.
- Merchant App Bridge page loads in Shopify Admin and remains frameable only by the intended Shopify origins.
- Send signed test deliveries for every enabled webhook and verify 2xx/deduplication. Do not replay a real non-idempotent delivery manually.

### Monitoring window

Watch Cloudflare and application metrics for 401/403/429/5xx, Turnstile 403/503, OAuth callback errors, cart/checkout failures, webhook retries/signature failures, AOP/origin errors, CSP violations, and unexpected crawler/indexing activity. Segment callback and webhook observations by exact host so the old-host drain is measurable. Compare with the pre-cutover baseline and record the decision to continue, enter final retirement, or roll back.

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
OLD_HOST_CALLBACK_LAST_SEEN_UTC=<TIMESTAMP_OR_NONE>
OLD_HOST_WEBHOOK_LAST_SEEN_UTC=<TIMESTAMP_OR_NONE>
OLD_CALLBACK_REGISTRATION_REMOVED_UTC=<TIMESTAMP>
OLD_WEBHOOK_REGISTRATIONS_REMOVED_UTC=<TIMESTAMP>
PRIVACY_CHECKOUT_CONSENT_TEST=<TICKET_OR_LOG_REFERENCE>
SEO_NOINDEX_REMOVAL_VERIFIED_BY=<NAME>
MONITORING_WINDOW_END_UTC=<TIMESTAMP>
ROLLBACK_REQUIRED=yes|no
```

Related documentation: [security architecture](storefront-security-hardening.md), [Cloudflare/Turnstile/WAF/origin](cloudflare-turnstile-waf-runbook.md), and [DigitalOcean deployment](digitalocean-deployment.md).
