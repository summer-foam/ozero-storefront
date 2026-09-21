# Cloudflare Turnstile, WAF, and Origin Runbook

This runbook describes the Cloudflare and OpenResty controls required around the Nuxt storefront. It intentionally uses concepts, rule expressions, values, and verification outcomes instead of Cloudflare dashboard navigation labels, which can change independently of this repository.

No step in this document is applied automatically. Record the operator, timestamp, active zone, rule identifiers, certificate paths, and observed results in the change ticket before enabling a control.

## Protection boundaries

Cloudflare is the first abuse-control layer, not the application trust boundary. Nuxt still requires an exact `Origin`, rejects cross-site fetch metadata, requires JSON, streams no more than the endpoint byte limit, hashes limiter identifiers, validates Turnstile action and hostname, and sanitizes errors. Shopify continues to own hosted checkout and payment protection.

| Browser action | Nuxt POST route | Turnstile widget | Exact action | Application limits |
|---|---|---|---|---|
| Contact | `/api/contact` | Managed | `contact` | 14,000,000 bytes; 5/IP/15 min; one concurrent body read/IP |
| Guest order lookup | `/api/shopify/orders/track` | Managed | `guest_order_lookup` | 4,096 bytes; 10/IP/15 min; 120/global/min; 5/email/15 min |
| Newsletter | `/api/shopify/newsletter` | Invisible | `newsletter` | 2,048 bytes; 20/IP/15 min; 10/email/15 min |
| Login and register | `/api/shopify/auth/login` | Invisible | `login` | 4,096 bytes; 30/IP/15 min; 10/email/15 min |
| Cart | `/api/shopify/cart` | None | None | 262,144 bytes; create 20/IP/15 min; read 120/IP/min + 240/cart/15 min; write 60/IP/min + 60/cart/15 min |
| Shipping quote | `/api/shopify/shipping` | None | None | 65,536 bytes; 20/IP/15 min + 12/cart/15 min |
| Checkout preparation | `/api/shopify/checkout` | None | None | 8,192 bytes; 20/IP/15 min + 8/cart/15 min + 8/session/15 min |

Do not add Turnstile or a blanket interactive challenge to cart, shipping, checkout preparation, authenticated account routes, merchant routes, OAuth callbacks, or webhooks. A challenge on `/api/shopify/checkout` can break Checkout Kit or the redirect into Shopify Hosted Checkout. Nuxt never receives payment card data.

## Turnstile widgets

The existing Managed widget for contact and guest order lookup is documented in [Managed Turnstile setup](turnstile-managed-setup.md), including its public sitekey and activation status. Reuse it for those two surfaces; do not create a replacement widget. The two-widget architecture below also describes the separate Invisible option, which is outside the Managed-only activation scope.

When both modes are needed, use two independent widgets:

| Operator label | Mode | Allowed actions | Temporary hostname allowance |
|---|---|---|---|
| `ozero-sensitive-managed` | Managed | `contact`, `guest_order_lookup` | `ozero.cc`, `ozero.com` |
| `ozero-low-friction-invisible` | Invisible | `newsletter`, `login` | `ozero.cc`, `ozero.com` |

The labels are operational conventions; mode and hostname restrictions are the binding settings. During migration, both production hostnames may be attached to each widget. Do not add `localhost`, `127.0.0.1`, wildcard hostnames, `www.ozero.com`, or mail hostnames to production widgets. Each deployed Nuxt instance must independently set `NUXT_TURNSTILE_HOSTNAMES` to only its exact active hostname (`ozero.cc` or `ozero.com`), not both.

The application calls `https://challenges.cloudflare.com/turnstile/v0/siteverify` with a 10-second timeout. A token is limited to 2,048 UTF-8 bytes. Missing configuration, provider/network failure, non-2xx/malformed responses, or missing action/hostname fail closed with a retryable 503. Invalid, expired, duplicate, wrong-action, or wrong-host tokens fail with 403.

### Runtime variables

Store production values in `/srv/ozero/shared/storefront.env` or an approved secret manager. Never commit real secrets.

```dotenv
NUXT_PUBLIC_TURNSTILE_MANAGED_SITE_KEY=<MANAGED_PRODUCTION_SITEKEY>
NUXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY=<INVISIBLE_PRODUCTION_SITEKEY>
NUXT_TURNSTILE_MANAGED_SECRET=<MANAGED_PRODUCTION_SECRET>
NUXT_TURNSTILE_INVISIBLE_SECRET=<INVISIBLE_PRODUCTION_SECRET>
NUXT_TURNSTILE_HOSTNAMES=ozero.cc

NUXT_CONTACT_CAPTCHA_PROVIDER=turnstile
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=turnstile
NUXT_NEWSLETTER_CAPTCHA_PROVIDER=turnstile
NUXT_LOGIN_CAPTCHA_PROVIDER=turnstile
```

The deployment launcher mirrors those four private provider variables to their browser-visible counterparts:

```text
NUXT_PUBLIC_CONTACT_CAPTCHA_PROVIDER
NUXT_PUBLIC_GUEST_ORDER_CAPTCHA_PROVIDER
NUXT_PUBLIC_NEWSLETTER_CAPTCHA_PROVIDER
NUXT_PUBLIC_LOGIN_CAPTCHA_PROVIDER
```

Set the private names shown in the dotenv block. If both sides are explicitly supplied, they must match exactly. Only `none` and `turnstile` are accepted. Sitekeys are public; secrets remain server-only.

Enable one surface at a time after its sitekey, matching secret, hostname, privacy text, and smoke test are ready. A provider set to `turnstile` with missing configuration intentionally fails closed. Roll back a surface by setting only its provider to `none` and publishing a new release; retain WAF and origin controls.

### Cloudflare test keys

Cloudflare dummy keys are only for local automated browser/server tests. Never place them in `.env.production`, `/srv/ozero/shared/storefront.env`, a production widget, CI production secrets, or a public deployment.

| Test purpose | Sitekey | Secret |
|---|---|---|
| Managed/visible success | `1x00000000000000000000AA` | `1x0000000000000000000000000000000AA` |
| Managed/visible failure | `2x00000000000000000000AB` | `2x0000000000000000000000000000000AA` |
| Invisible success | `1x00000000000000000000BB` | `1x0000000000000000000000000000000AA` |
| Invisible failure | `2x00000000000000000000BB` | `2x0000000000000000000000000000000AA` |
| Duplicate-token server path | generated dummy token | `3x0000000000000000000000000000000AA` |

Production secrets reject dummy tokens and test secrets reject real tokens. See Cloudflare's [testing reference](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

Invisible Turnstile must be disclosed in the storefront privacy policy before enabling newsletter or login protection. Name Cloudflare as the security provider, describe bot-detection processing, identify the protected surfaces, and link the [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/). Cloudflare makes this disclosure a condition of Invisible mode.

## Managed WAF and path rate limits

Enable the Cloudflare managed WAF ruleset in a logging/observation phase first, review false positives, then enable blocking. Do not create a rule that challenges every `/api/*` request.

Use `ip.src` as the counting characteristic unless the selected Cloudflare plan and a reviewed NAT-aware design justify another characteristic. Cloudflare counters are edge-location scoped and enforcement can lag; application limits remain authoritative. Available periods and expression fields vary by plan, so record any required approximation instead of silently changing a number. See Cloudflare's [rate-limiting model](https://developers.cloudflare.com/waf/rate-limiting-rules/) and [parameter reference](https://developers.cloudflare.com/waf/rate-limiting-rules/parameters/).

Starting rules:

| Match expression | Requests / period | Mitigation | Reason |
|---|---:|---|---|
| `http.request.method eq "POST" and http.request.uri.path eq "/api/contact"` | 5 / 900 s | Block for 900 s | Matches app IP limit |
| `http.request.method eq "POST" and http.request.uri.path eq "/api/shopify/orders/track"` | 10 / 900 s | Block for 900 s | Matches app IP limit; app also has global/email limits |
| `http.request.method eq "POST" and http.request.uri.path eq "/api/shopify/newsletter"` | 20 / 900 s | Block for 900 s | Matches app IP limit |
| `http.request.method eq "POST" and http.request.uri.path eq "/api/shopify/auth/login"` | 30 / 900 s | Block for 900 s | Matches app IP limit |
| `http.request.method eq "POST" and http.request.uri.path eq "/api/shopify/cart"` | 120 / 60 s | Block for 60 s | Path-only ceiling matches app read ceiling; app distinguishes create/read/write |
| `http.request.method eq "POST" and http.request.uri.path eq "/api/shopify/shipping"` | 20 / 900 s | Block for 900 s | Matches app IP limit |
| `http.request.method eq "POST" and http.request.uri.path eq "/api/shopify/checkout"` | 20 / 900 s | Block for 900 s | Matches app IP limit; never challenge checkout |

Restrict these expressions to the active exact storefront host if the Cloudflare plan supports `http.host`. If a plan cannot express 900-second windows, use a supported period and document `<OPERATOR_SELECTED_REQUESTS>/<PLAN_SUPPORTED_PERIOD>` plus the reason; do not weaken or remove the application limiter.

The application body thresholds in the protection table are byte limits, including multi-byte UTF-8 data. Do not assume an edge body-inspection rule replaces them. If the plan supports request-body fields and an edge size rule is added, use the same values and test attachments, multi-byte JSON, and chunked transfer before blocking.

### Explicit exclusions

Generic custom WAF/challenge rules and catch-all API rate rules must exclude these exact boundaries:

- Customer Account discovery/session routes: `/api/shopify/auth/account` (GET) and `/api/shopify/auth/session` (GET).
- Customer Account logout and callback: `/api/shopify/auth/logout` (POST) and `/api/shopify/auth/callback` (GET).
- Shopify signed webhooks: `/api/shopify/webhooks/account-orders`, `/api/shopify/webhooks/restock`, and `/api/shopify/webhooks/tracking`.
- Mail provider signed webhooks: `/api/webhooks/restock-plunk` and `/api/webhooks/restock-resend`.
- 17TRACK signed webhook: `/api/webhooks/seventeen-track` (POST only).
- Embedded merchant page: `/shopify/account-requests`, `/ja/shopify/account-requests`, `/ko/shopify/account-requests`.
- Merchant APIs: `/api/shopify/merchant/requests` and every descendant path.
- Authenticated account APIs: `/api/shopify/account/**` (every descendant of `/api/shopify/account/`).
- Authenticated wishlist APIs: the `/api/shopify/wishlist` boundary and every descendant (`GET /api/shopify/wishlist`, `POST /api/shopify/wishlist`, and `POST /api/shopify/wishlist/products`).
- Restock APIs: the `/api/shopify/restock` boundary and every descendant (`GET /api/shopify/restock`, `POST /api/shopify/restock`, `POST /api/shopify/restock/cancel`, and `GET /api/shopify/restock/config`). The public config read and every session-bound subscribe, cancel, and list flow must remain JSON APIs rather than browser challenges.

For wishlist/restock, express each exclusion as an exact boundary plus a slash-delimited descendant test: `http.request.uri.path eq "/api/shopify/wishlist" or starts_with(http.request.uri.path, "/api/shopify/wishlist/")`, and the equivalent pair for `/api/shopify/restock`. Do not use a bare prefix such as `starts_with(..., "/api/shopify/wishlist")`, which would also exempt unrelated lookalike paths.

Exclusion means “do not apply a generic browser challenge or inappropriate browser-origin rule.” It does not disable Cloudflare DDoS protection or the application's OAuth state validation, webhook signatures, customer session binding, or merchant session-token checks. Webhook destinations must be changed directly in Shopify/provider configuration; never depend on an HTTP redirect for POST delivery.

`POST /api/shopify/auth/login` must also be excluded from blanket challenge and catch-all API rules because Invisible Turnstile is enforced by the application. It remains covered by its dedicated exact-path rate rule (`30 / 900 s`) above, whose mitigation is **Block**, not Managed Challenge. Do not exclude it from that dedicated block-only rule.

## Required origin baseline

Full (strict) TLS verifies encryption and the origin certificate; it does not by itself stop direct-origin traffic. The immediate baseline is:

1. Proxied DNS for exact storefront web records.
2. DigitalOcean Cloud Firewall allows TCP 80/443 only from the current Cloudflare IPv4 and IPv6 ranges.
3. TCP 3000 is not public; Docker remains bound to `127.0.0.1:3000`.
4. SSH and the 1Panel management port are restricted to reviewed administrator/automation source ranges and key authentication.
5. OpenResty has default-deny HTTP and HTTPS servers. Only exact reviewed `server_name`/`Host` values can reach a proxy location; unknown or IP-address hosts are rejected before proxying.
6. Authenticated Origin Pulls (AOP) is enabled at Cloudflare and enforced by OpenResty with `ssl_verify_client on`.
7. OpenResty trusts `CF-Connecting-IP` only when its socket peer is in a current Cloudflare range, then overwrites the header forwarded to Nuxt.
8. Direct-origin HTTPS without the AOP client certificate is verified to fail from an external network.

Cloudflare Tunnel is an optional later replacement for public 80/443 allowlists. It is not required for this release and is not combined with AOP; Tunnel uses an outbound connector rather than AOP client-certificate authentication.

### Current Cloudflare ranges and real-IP include

Cloudflare publishes the current source ranges at [the combined authoritative list](https://www.cloudflare.com/ips/), [IPv4 list](https://www.cloudflare.com/ips-v4/), and [IPv6 list](https://www.cloudflare.com/ips-v6/). Do not freeze an undocumented copy from a blog, ticket, or old server. Before every firewall/OpenResty change, retrieve both official lists, validate every line as a CIDR, compare the candidate with the active configuration, and update the firewall and OpenResty include in the same maintenance window. Cloudflare documents both allowlisting and blocking non-Cloudflare origin traffic in its [IP address guidance](https://developers.cloudflare.com/fundamentals/concepts/cloudflare-ip-addresses/).

Use a candidate include with one verified directive per current official CIDR; the placeholders below mean “repeat for every validated line,” not literal configuration:

```nginx
# Generated from https://www.cloudflare.com/ips-v4/ and /ips-v6/ at <UTC_TIMESTAMP>.
# set_real_ip_from <EVERY_VALIDATED_CURRENT_CLOUDFLARE_IPV4_CIDR>;
# set_real_ip_from <EVERY_VALIDATED_CURRENT_CLOUDFLARE_IPV6_CIDR>;
real_ip_header CF-Connecting-IP;
real_ip_recursive on;
```

Do not activate a file containing the angle-bracket placeholders. Write the generated candidate to a new restricted temporary path, ensure both official source documents were fetched successfully and non-empty, validate every line with an IP/CIDR parser, inspect the diff, then reference the candidate in a staging config and run the OpenResty configuration test. Only after the test passes should the operator replace the active include and reload. Keep the previous include available for immediate rollback; record the source URLs, retrieval time, checksums, and config-test output.

Keep this include at an OpenResty scope inherited by the storefront HTTPS server. In the reverse-proxy location, overwrite rather than append caller-controlled values:

```nginx
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_set_header CF-Connecting-IP $remote_addr;
```

Never use `X-Forwarded-For` for application limits or Shopify buyer identity. After the firewall, AOP, real-IP include, overwrite behavior, and direct-origin denial all pass, deploy:

```dotenv
NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER=cf-connecting-ip
NUXT_SHOPIFY_BUYER_IP_HEADER=cf-connecting-ip
```

Until then, leave both blank so Nuxt uses the socket IP. `NUXT_CONTACT_CLIENT_IP_HEADER` is a legacy contact-only fallback; leave it blank when the shared trusted-client setting is used.

### Default-deny and exact-host proxy boundary

Define default servers before any storefront proxy vhost. The HTTP default denies unknown hosts; an exact HTTP host may redirect only to its own reviewed HTTPS hostname. The TLS default rejects unknown or absent SNI during the handshake and never proxies. Each allowed HTTPS server must bind one exact `$ssl_server_name` and `$host` pair before entering any proxy location; an HTTP Host match alone is insufficient.

Before rollout, identify the actual OpenResty/NGINX binary used by the deployed 1Panel process and record its `-V` output. [`ssl_reject_handshake`](https://nginx.org/en/docs/http/ngx_http_ssl_module.html#ssl_reject_handshake) requires NGINX 1.19.4 or newer, but the authoritative compatibility check is the deployed binary parsing the complete generated candidate configuration. Run its supported equivalent of:

```bash
<DEPLOYED_OPENRESTY_OR_NGINX_BINARY> -V
<DEPLOYED_OPENRESTY_OR_NGINX_BINARY> -t -c <CANDIDATE_MAIN_CONFIG_PATH>
```

Do not reload and block the origin rollout if the directive is unknown, the SNI variables are unavailable, or the full configuration test exits nonzero. Preserve the exact output in the change ticket. NGINX documents `$ssl_server_name` in the [SSL module variables](https://nginx.org/en/docs/http/ngx_http_ssl_module.html#var_ssl_server_name), `$host` in the [core embedded variables](https://nginx.org/en/docs/http/ngx_http_core_module.html#var_host), and the TLS selection behavior in its [SNI guidance](https://nginx.org/en/docs/http/configuring_https_servers.html#sni).

This is a verification-safe shape, not a copy-paste production certificate configuration. Replace every placeholder, retain the existing 1Panel-managed TLS/static settings, and test the generated configuration before reload:

```nginx
server {
    listen 80 default_server;
    server_name _;
    return 444;
}

server {
    listen 443 ssl default_server;
    server_name _;
    ssl_reject_handshake on;
}

server {
    listen 80;
    server_name ozero.com;
    if ($host != "ozero.com") { return 444; }
    return 301 https://ozero.com$request_uri;
}

server {
    listen 443 ssl;
    server_name ozero.com;
    ssl_certificate <OZERO_COM_CERTIFICATE_PATH>;
    ssl_certificate_key <OZERO_COM_PRIVATE_KEY_PATH>;
    ssl_client_certificate <AOP_CA_PEM_PATH>;
    ssl_verify_client on;

    if ($ssl_server_name != "ozero.com") { return 444; }
    if ($host != "ozero.com") { return 444; }

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header CF-Connecting-IP $remote_addr;
    }
}
```

The `if` statements above only return and are an explicit pre-proxy SNI/Host pair guard. Create a separate server for every approved hostname, repeating both checks with that same exact hostname; do not put multiple production and temporary names into one permissive proxy server. A temporary `ozero.cc` or `www` server is allowed only for the approved migration stage, with its ticket and removal gate recorded. Never broaden the pair to a wildcard. During domain migration, keep the old callback/webhook-serving vhost distinct from the final redirect-only vhost described in the [domain cutover runbook](domain-cutover-runbook.md#final-stage-exact-host-redirect-template).

If the deployed binary cannot support `ssl_reject_handshake`, the preferred outcome is to upgrade OpenResty/NGINX and repeat the full config test. A compatibility fallback is acceptable only as a time-bounded, recorded exception: the default TLS server presents a non-storefront fallback certificate, enforces AOP client-certificate verification, returns `444`, and never proxies, while every allowed server still enforces its exact `$ssl_server_name`/`$host` pair before proxying. The three negative pair probes below must then reach the HTTP guard with an approved client certificate and prove no upstream access. If that evidence cannot be produced, block rollout; a default certificate plus `return 444` by itself is not sufficient.

### AOP enforcement

The AOP trust certificate is not the storefront server certificate and is not a Cloudflare Origin CA server certificate. Store it outside the repository with restricted permissions. Substitute the reviewed absolute path:

```nginx
ssl_client_certificate <AOP_CA_PEM_PATH>;
ssl_verify_client on;
```

Cloudflare's global AOP certificate is shared across Cloudflare customers. It proves that a request came through the Cloudflare network, but not that it came through this account, zone, or hostname. Prefer a zone-level custom AOP certificate over the global certificate, and prefer a per-hostname custom certificate where the operational certificate lifecycle can support the narrower boundary. Ensure OpenResty trusts the CA that issued the selected custom client certificate. Cloudflare documents the [AOP certificate levels and precedence](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/) and the [per-hostname setup](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/set-up/per-hostname/).

Validate the generated OpenResty configuration and reload through the existing 1Panel-managed OpenResty process. If using a shell inside the container, first resolve `<OPENRESTY_CONTAINER>` and the available binary; do not copy an unverified command into production. Cloudflare's [global AOP setup](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/set-up/global/) documents the accept-then-enforce sequence.

### Origin validation

From an external machine, not the Droplet, substitute the actual origin IP:

```bash
curl -sSvk --resolve ozero.cc:443:<ORIGIN_IPV4> https://ozero.cc/ -o /dev/null
curl -sSvk --resolve ozero.com:443:<ORIGIN_IPV4> https://ozero.com/ -o /dev/null
```

Expected after AOP enforcement: TLS/client-certificate rejection or an explicit denial, never storefront HTML. The `-k` flag is used only for this negative isolation probe so an Origin CA server certificate does not hide the AOP result; ordinary health checks must retain certificate verification.

Also probe the default-deny HTTP Host boundary. This is a negative test:

```bash
curl -sS -o /dev/null -w '%{http_code}\n' http://<ORIGIN_IPV4>/ -H 'Host: invalid.example'
```

Expected: connection rejection or the configured deny response, never a redirect to the storefront and never storefront HTML.

Then test all three TLS name combinations against the candidate/active origin. Use a unique, non-secret marker for each request and correlate OpenResty upstream fields plus Nuxt/container logs to prove the request never reached `127.0.0.1:3000`:

```bash
# Invalid SNI + allowed Host.
curl -skS --cert <APPROVED_AOP_TEST_CLIENT_CERT_PEM> --key <APPROVED_AOP_TEST_CLIENT_KEY_PEM> \
  --resolve invalid.example:443:<ORIGIN_IPV4> -H 'Host: ozero.com' \
  https://invalid.example/_origin-boundary-probe/<UNIQUE_NON_SECRET_ID>-invalid-sni \
  -o /dev/null -w '%{http_code}\n'

# No SNI + allowed Host. Deliberately omit -servername.
printf 'GET /_origin-boundary-probe/<UNIQUE_NON_SECRET_ID>-no-sni HTTP/1.1\r\nHost: ozero.com\r\nConnection: close\r\n\r\n' \
  | openssl s_client -quiet -connect <ORIGIN_IPV4>:443 \
      -cert <APPROVED_AOP_TEST_CLIENT_CERT_PEM> -key <APPROVED_AOP_TEST_CLIENT_KEY_PEM>

# Allowed SNI + invalid Host.
curl -skS --cert <APPROVED_AOP_TEST_CLIENT_CERT_PEM> --key <APPROVED_AOP_TEST_CLIENT_KEY_PEM> \
  --resolve ozero.com:443:<ORIGIN_IPV4> -H 'Host: invalid.example' \
  https://ozero.com/_origin-boundary-probe/<UNIQUE_NON_SECRET_ID>-invalid-host \
  -o /dev/null -w '%{http_code}\n'
```

With `ssl_reject_handshake on`, the invalid-SNI and no-SNI cases should fail the handshake before HTTP; the client-certificate arguments may therefore be unused but keep the same probe form for fallback testing. The valid-SNI/invalid-Host case must be denied before proxying. `-k` is limited to these negative isolation probes so the origin server certificate does not mask the SNI/Host result.

The certificate/key placeholders refer only to an operator-controlled test client credential accepted by the candidate AOP trust configuration and stored on a restricted test host. Never copy, request, or expose Cloudflare's global AOP private key. A probe rejected earlier by the DigitalOcean firewall or AOP proves only that earlier layer, not the SNI/Host pair. If the operator cannot run a controlled mTLS probe far enough to exercise the pair guard, the origin-boundary verification is incomplete and rollout remains blocked.

For each probe, record the client result, marker, timestamp, OpenResty access/error evidence, and absence from Nuxt/container logs. If access logging includes `$upstream_addr` and `$upstream_status`, both must remain empty for the marker. Before any reload, run the configuration-test command supported by the actual 1Panel/OpenResty installation; reload only if it exits successfully, then repeat the negative probes and ordinary edge health checks.

Then verify normal edge access without `--resolve`:

```bash
curl -fsS -o /dev/null -w '%{http_code}\n' https://ozero.cc/
curl -fsS https://ozero.cc/api/health
```

Expected: `200` and a healthy release through Cloudflare. Also verify the origin IP has no public port 3000 response and the firewall has both current IPv4 and IPv6 ranges.

## Rollout and monitoring

Recommended order:

1. Snapshot DNS, firewall, OpenResty, Cloudflare rules, runtime environment, and current release.
2. Update current Cloudflare IP allowlists and real-IP include.
3. Enable AOP in accept/observe mode, confirm Cloudflare requests, then enforce `ssl_verify_client on`.
4. Confirm direct-origin denial and ordinary edge health.
5. Enable managed WAF rules in logging mode; tune verified false positives.
6. Add path rate limits and observe before blocking where the plan allows.
7. Create widgets, publish the privacy disclosure, install keys/secrets, and enable one provider at a time.
8. Run the smoke tests below and monitor one business cycle before tightening thresholds.

Monitor, segmented by route and status:

- Turnstile solve/validation outcomes and spikes in sanitized 403/503 responses.
- 401/403/429 rates and `Retry-After` values.
- Contact delivery, newsletter subscription, login start, and guest lookup success rates without logging full email/order identifiers.
- Cart 409/422/429, shipping failures, checkout preparation failures, Checkout Kit cancellation/retry, and Shopify-hosted completion.
- Webhook signature failures, delivery retries, and merchant/App Bridge failures.
- CSP Report-Only browser violations; the app has no local report receiver.
- Cloudflare origin errors, AOP failures, and unexpected direct-origin success.

### Smoke tests

For each protected action, use a real browser on the active HTTPS hostname:

1. Submit once successfully and confirm the expected action in Turnstile analytics.
2. Confirm the business request receives a fresh token.
3. Replay the same token and expect rejection.
4. Cause a business validation failure, correct it, and confirm retry uses a fresh token.
5. Confirm no token appears in URLs, cookies, local/session storage, analytics, application logs, or HTML.
6. Exercise two simultaneous newsletter widgets (footer and popup) and confirm tokens are independent.
7. Verify cart, shipping, checkout, account mutations, merchant routes, and webhooks never render or require Turnstile.
8. Probe the complete wishlist and restock boundaries through Cloudflare after every generic challenge or catch-all API rule change. Without a session, request `GET /api/shopify/wishlist`, `POST /api/shopify/wishlist`, `POST /api/shopify/wishlist/products`, `GET /api/shopify/restock`, `POST /api/shopify/restock`, and `POST /api/shopify/restock/cancel` with their normal JSON method/content type; also request `GET /api/shopify/restock/config`. Authentication or validation may return 4xx, but `Content-Type` must remain `application/json` and the body must never be Cloudflare challenge HTML. When a valid test customer session is available, repeat the list, subscribe, cancel, wishlist mutation, and wishlist-products flows and verify the expected application JSON response. Record status, content type, Cloudflare Ray ID, and route without recording cookies, customer data, or request bodies. A challenge page, `text/html`, or Turnstile interstitial blocks rollout; restore the boundary/descendant exclusions while retaining dedicated exact-path Block rules, DDoS protection, session binding, and application authorization.

## Rollback, rotation, and incidents

Application rollback: set affected `NUXT_*_CAPTCHA_PROVIDER=none`, publish a new release, and retain origin/WAF protection. Do not delete keys until the rollback has propagated and old releases can no longer be restored with them.

WAF rollback: disable only the newly offending rule or return it to logging. Do not broadly disable managed WAF, DDoS protection, AOP, or the origin firewall to solve one false positive. Checkout must never be “fixed” by bypassing all API protections.

Secret rotation:

1. Create replacement widget credentials or rotate the selected widget secret.
2. Install the new sitekey/secret pair in the pending runtime environment.
3. Publish and smoke test all actions using that widget.
4. Revoke the old secret only after the new release is healthy and rollback implications are accepted.
5. Check logs and diffs for accidental values; rotate immediately if a real secret was exposed.

Incident checks, in order:

1. Confirm active hostname, release ID, `NUXT_PUBLIC_SITE_URL`, provider parity, sitekey/secret pair, and `NUXT_TURNSTILE_HOSTNAMES`.
2. Separate token 403s from verifier/configuration 503s and application 429s.
3. Confirm Cloudflare is proxying the hostname and AOP/origin health is intact.
4. Confirm OpenResty is using current Cloudflare ranges and overwriting `CF-Connecting-IP`.
5. Confirm WAF exclusions for callback, webhook, merchant, and authenticated account paths.
6. Check Shopify status and webhook delivery logs without replaying non-idempotent operations.
7. Preserve request IDs, timestamps, route, status, Cloudflare Ray ID, and hashed application identifiers; never retain tokens, secrets, cookies, authorization headers, complete emails, or complete order numbers.

Related runbooks: [security architecture](storefront-security-hardening.md), [domain cutover](domain-cutover-runbook.md), and [DigitalOcean deployment](digitalocean-deployment.md).


2026-09-21: with explicit user approval, the existing production `ozero.com` machine-endpoint rule added exactly `POST /api/shopify/webhooks/tracking` and `POST /api/webhooks/seventeen-track` (custom ruleset version 19). Other rules and skip parameters were verified unchanged; managed WAF and rate limits remain. Application checks reject unsigned callbacks with HTTP 401. Release and acceptance details: [17TRACK production rollout](seventeen-track.md#2026-09-21-production-rollout).
