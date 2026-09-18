# OZERO Production Domain Migration Implementation Plan

> **For agentic workers:** Execute this plan inline in the current `shopify-headless` workspace. Keep each completed operation verifiable before moving to the next.

**Goal:** Move the OZERO storefront, Shopify callbacks and webhooks, Plunk dashboard/API, and SES sending identity from `ozero.cc` to the canonical `https://ozero.com` domain.

**Architecture:** Keep the existing Cloudflare zones and DigitalOcean origin. Prepare and verify each `.com` hostname and TLS vhost while keeping the `.cc` service endpoints available for the documented drain period. Build and deploy a fresh storefront image with `SITE_URL=https://ozero.com`; only retire the old storefront host after OAuth callbacks and webhook traffic have drained.

**Tech Stack:** Nuxt 4, GitHub Actions, Docker Compose, 1Panel/OpenResty, Cloudflare DNS/proxy, Shopify Customer Accounts and webhooks, Plunk, Amazon SES/SNS.

**Spec:** `docs/domain-cutover-runbook.md`; mail runtime details in `docs/plunk-ses-deployment.md`.

## Repository preparation — 2026-09-18

The Plunk environment example now selects `.com` hostnames. OpenResty adds explicit dashboard and API `.com` vhosts while retaining the `.cc` vhosts. The three legacy proxy locations send their corresponding `.com` upstream Host so they remain compatible with the new Plunk domain configuration. Forwarded host headers continue to describe the original request.

The existing deployment test reproduced the missing legacy Host overrides before the three-line fix. These are repository configuration changes only; certificate installation, runtime changes, DNS cutover, and live mail verification remain deployment tasks below.

## Global Constraints

- The canonical public origin is exactly `https://ozero.com`.
- Preserve old `.cc` callback and webhook paths until their drain gates pass; never rely on redirects for POST delivery.
- Redirect only exact storefront hosts and only GET/HEAD; return 404 for other methods. Never use `*.ozero.cc` forwarding.
- Keep mail DNS records DNS-only where required by SES; web dashboard/API hosts remain Cloudflare-proxied.
- Keep credentials, SES keys, origin certificates, and private runtime environment files outside Git and chat.
- Build a new immutable image for `.com`; its image manifest and runtime `NUXT_PUBLIC_SITE_URL` must match.
- Maintain rollback snapshots for the storefront, Plunk environment, OpenResty vhosts, DNS, and Shopify registrations.

---

### Task 1: Inventory and prepare production hostnames

**Files:**
- Read: `docs/domain-cutover-runbook.md`
- Read: `docs/plunk-ses-deployment.md`
- Read: `docs/digitalocean-deployment.md`

- [ ] Record current Cloudflare `.com` and `.cc` records, origin routing, and SES identity status.
- [ ] Verify the `.com` origin certificate covers `ozero.com`, `www.ozero.com`, `mail.ozero.com`, `mail-api.ozero.com`, `mail-www.ozero.com`, and `mail-docs.ozero.com` before enabling any corresponding vhost.
- [ ] Check Shopify Customer Account, app, webhook, privacy checkout, Turnstile, and deployment values without removing the old registrations.

### Task 2: Stage application and Plunk configuration for `.com`

**Files:**
- Modify: `.env.production.example`
- Modify: `deploy/plunk/plunk.env.example`
- Modify: `deploy/plunk/openresty-mail.conf`
- Verify: `nuxt.config.ts`, `scripts/deploy/release.mjs`, `scripts/deploy/release.py`, `shopify/newsletter/shopify.app.toml`

- [ ] Point the storefront's Plunk API endpoint at `https://mail-api.ozero.com`.
- [ ] Set Plunk's dashboard, API, landing, and wiki hostnames to their exact `.com` hosts.
- [ ] Add explicit OpenResty virtual hosts for each Plunk web hostname using the verified `.com` certificate path; keep the existing `.cc` host blocks until drain completes.
- [ ] Keep `.cc` build validation only as long as the temporary site remains a supported rollback target; ensure the production pipeline selects only `https://ozero.com`.
- [ ] Verify no public Shopify callback, app, or webhook URL still targets `.cc` after cutover while retaining the old registrations during the drain window.

### Task 3: Migrate DNS, SES, and edge/origin configuration

**Files:**
- Modify: `docs/domain-cutover-runbook.md`
- Modify: `docs/plunk-ses-deployment.md`

- [ ] Ensure the `.com` storefront and each Plunk web hostname resolve to the existing origin with the required Cloudflare proxy mode; add `mail-www.ozero.com` only after its vhost is ready.
- [ ] Verify `.com` SES DKIM, custom MAIL FROM MX, SPF, and DMARC records and the SES identity's sending status before changing Plunk's active sender address.
- [ ] Install a valid `.com` origin certificate and update OpenResty without changing Cloudflare Full (strict), AOP, firewall, or real-IP protections.
- [ ] Update Shopify Customer Account callback/origin/logout registrations, app URL, enabled webhook destinations, checkout allowlist, same-root privacy checkout, and Turnstile hostname configuration while keeping old callbacks/webhooks registered.
- [ ] Switch Plunk and storefront runtime mail URLs/sender domain to `.com`, then verify health and one non-customer SES simulator delivery.

### Task 4: Deploy the canonical storefront and complete the staged drain

**Files:**
- Modify: `README.md`
- Update: `docs/domain-cutover-runbook.md`
- Update: `docs/digitalocean-deployment.md`

- [ ] Set GitHub deployment `SITE_URL` and server runtime `NUXT_PUBLIC_SITE_URL` to `https://ozero.com`.
- [ ] Build, smoke-test, and deploy a fresh immutable image; verify release manifest and runtime URL agree.
- [ ] Smoke-test canonical public pages, SEO metadata, login/logout, new cart, checkout preparation, Customer Privacy consent, Plunk dashboard/API, and mail delivery.
- [ ] Observe old-host OAuth callbacks and webhook retries through the configured transaction TTL plus safety margin and the approved webhook observation window.
- [ ] After evidence shows both drains complete, remove old Shopify/provider registrations and apply exact-host GET/HEAD redirects for `ozero.cc` and `www.ozero.com`; return 404 for non-GET/HEAD requests.
- [ ] Update README and operational records with verified final host status, remaining exceptions, test results, and rollback references.

### Task 5: Run repository verification

**Files:**
- Verify: changed configuration and documentation files

- [ ] Run `pnpm test`.
- [ ] Run `pnpm test:deploy`.
- [ ] Run `pnpm build:dev`.
- [ ] Run live read-only HTTP checks for the canonical storefront and all migrated Plunk web hosts.
- [ ] Re-scan tracked configuration for `.cc` references and classify each remaining hit as a drain/rollback rule, historical record, test fixture, or unrelated mail-service exception.
