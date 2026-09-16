# Plunk + Amazon SES Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy a hardened self-hosted Plunk instance on the existing OZERO VPS, connect it to SES Sydney for sandbox testing, then migrate the storefront's server-side mail paths from Resend behind a reversible provider boundary.

**Architecture:** 1Panel OpenResty terminates TLS and proxies loopback-only Plunk/MinIO ports. Plunk owns contacts, templates, campaigns, unsubscribe state, and analytics; SES owns outbound delivery and publishes events through SNS to Plunk. Storefront code uses a private Plunk API key only from Nuxt server routes.

**Tech Stack:** Ubuntu 24.04, Docker Compose, digest-pinned Plunk, PostgreSQL 16, Redis 7, MinIO, ntfy, 1Panel/OpenResty, Cloudflare DNS, Amazon SES/SNS/IAM in `ap-southeast-2`, Nuxt 4/Vitest.

**Spec:** `docs/superpowers/specs/2026-09-16-plunk-ses-deployment-design.md`

## Global Constraints

- Preserve all pre-existing uncommitted work; do not commit, push, or rewrite unrelated files.
- Keep the existing `ozero-storefront` container online throughout infrastructure deployment.
- Use `mail.ozero.cc` and `mail-api.ozero.cc`; keep Plunk SMTP and internal data services private.
- Pin Plunk to the reviewed immutable digest; no unattended `latest` image. The release tag `v0.12.0` is not published as a GHCR image tag.
- Use SES/SNS region `ap-southeast-2`; sandbox rate is 1 message/second.
- Never print or commit AWS, Plunk, database, MinIO, webhook, or application secrets.
- Do not send to real customers or import customer contacts during sandbox acceptance.
- Treat SES production access and the future formal domain as later explicit release gates.
- Update `docs/` and `README.md` when deployment and migration results are known.

---

### Task 1: Establish the auditable deployment baseline

**Files:**
- Create: `docs/superpowers/specs/2026-09-16-plunk-ses-deployment-design.md`
- Create: `docs/superpowers/plans/2026-09-16-plunk-ses-deployment.md`
- Modify: `.gitignore`

**Interfaces:**
- Consumes: user-approved VPS, domain, DNS, and SES choices.
- Produces: the fixed topology, security boundaries, exact domains, and acceptance gates used by every later task.

- [x] Record the live read-only inventory: Ubuntu 24.04.5, 2 vCPU, 3.8 GiB RAM, no swap, Docker 29.8.0, Compose 5.5.1, 1Panel 2.3.0, OpenResty host networking, and current containers.
- [x] Record that local and remote AWS CLI are absent and that the SES account is in `ap-southeast-2` sandbox mode.
- [x] Add only the three mail deployment documentation allowlist entries to the existing dirty `.gitignore`.
- [x] Review `git diff --check` and confirm no unrelated file was changed by this task.

### Task 2: Install and authenticate the local AWS CLI safely

**Files:**
- No repository files.

**Interfaces:**
- Consumes: user approval to install AWS CLI; current AWS account owner interaction for browser authentication.
- Produces: AWS CLI v2.32+ short-lived credentials and a confirmed caller identity without logging secrets.

- [x] Install the current AWS CLI v2 for Windows from the official AWS MSI after sandbox escalation approval. The existing per-user installation was current, so no repair was needed.
- [x] Run `aws --version` and require version 2.32.0 or newer. Verified `2.36.46` at `C:\Users\Ryo\AppData\Local\Programs\Amazon\AWSCLIV2\aws.exe`.
- [x] Ask for explicit confirmation immediately before invoking `aws login`, as required by the AWS authentication runbook.
- [x] Run `aws login`, then `aws sts get-caller-identity`; confirmed account `311916835469` with a short-lived `AccountFullAccessRole` session.
- [x] Run `aws sesv2 get-account --region ap-southeast-2`; confirmed healthy sandbox status, daily quota 200, maximum send rate 1, and bounce/complaint suppression.
- [x] Run `aws sesv2 get-email-identity --email-identity ozero.cc --region ap-southeast-2`; confirmed domain verification, DKIM success, and existing `notify.ozero.cc` MAIL FROM success.

### Task 3: Create reviewed Plunk deployment artifacts

**Files:**
- Create: `deploy/plunk/docker-compose.yml`
- Create: `deploy/plunk/plunk.env.example`
- Create: `deploy/plunk/openresty-mail.conf`
- Create: `deploy/plunk/openresty-cloudflare-real-ip.conf`
- Create: `deploy/plunk/backup.sh`
- Create: `deploy/plunk/systemd/plunk-backup.service`
- Create: `deploy/plunk/systemd/plunk-backup.timer`
- Create: `scripts/deploy/plunk_config_test.py`
- Modify: `package.json`
- Test: `scripts/deploy/plunk_config_test.py`

**Interfaces:**
- Consumes: topology and resource limits from the design spec.
- Produces: `docker compose --env-file <private-file> -f deploy/plunk/docker-compose.yml config`, loopback ports 18080/19000, and a secret-free deployment template.

- [x] Write a failing configuration test that rejects `latest`, public database/cache/object-management ports, missing memory/log limits, SMTP host mappings, default passwords, or non-Sydney SES configuration.
- [x] Run `python scripts/deploy/plunk_config_test.py` and verify it fails because the artifacts do not exist.
- [x] Add a Compose stack pinned to reviewed immutable digests for Plunk, PostgreSQL 16, Redis 7, MinIO, and ntfy.
- [x] Bind Plunk to `127.0.0.1:18080:80` and MinIO API to `127.0.0.1:19000:9000`; expose no other host port.
- [x] Add health checks, `no-new-privileges`, PID/memory/CPU limits, dependency ordering, fixed persistent host paths, an internal data network plus an edge network restricted to loopback-published Plunk/MinIO, and 10 MiB × 3 log rotation.
- [x] Add `plunk.env.example` with literal non-secret values: the four Plunk hostnames, `USE_HTTPS=true`, `AWS_SES_REGION=ap-southeast-2`, `SES_CONFIGURATION_SET=plunk-tracking`, `SES_CONFIGURATION_SET_NO_TRACKING=plunk-no-tracking`, `MAIL_FROM_SUBDOMAIN=notify`, `EMAIL_RATE_LIMIT_PER_SECOND=1`, `EMAIL_WORKER_CONCURRENCY=1`, `DISABLE_SIGNUPS=false`, and blank secret fields.
- [x] Add OpenResty locations that preserve `Host`, `X-Forwarded-Proto`, and the trusted client IP, proxy dashboard/API to 18080, and proxy only `/uploads/` to MinIO 19000 with bounded request sizes.
- [x] Add a backup script that uses `pg_dump`, archives the Plunk/MinIO data, writes atomically under `/srv/backups/plunk`, and never embeds credentials.
- [x] Add `pnpm test:plunk-deploy` and rerun the configuration test to PASS.
- [x] Run `docker compose --env-file deploy/plunk/plunk.env.example -f deploy/plunk/docker-compose.yml config` locally and confirm the rendered file contains no unexpected public ports.

### Task 4: Prepare SES, SNS, and least-privilege runtime credentials

**Files:**
- Create: `deploy/plunk/aws/plunk-ses-policy.json`
- Create: `deploy/plunk/aws/plunk-sns-topic-policy.json`
- Create: `deploy/plunk/aws/plunk-tracking-event-destination.json`
- Create: `deploy/plunk/aws/plunk-no-tracking-event-destination.json`
- Test: `scripts/deploy/plunk_config_test.py`

**Interfaces:**
- Consumes: authenticated local AWS CLI and public `https://mail-api.ozero.cc/webhooks/sns`.
- Produces: IAM user `plunk-ses`, topic `plunk-ses-events`, configuration sets `plunk-tracking` and `plunk-no-tracking`, and one runtime access-key pair stored only in the VPS secret file.

- [x] Add tests that require the Plunk-documented SES actions and reject IAM administrator wildcards such as `iam:*`, `sns:*`, or `*` actions.
- [x] Add the reviewed SES policy containing only `ses:SetIdentityMailFromDomain`, `ses:GetIdentityDkimAttributes`, `ses:SendRawEmail`, `ses:GetIdentityVerificationAttributes`, `ses:VerifyDomainDkim`, `ses:ListIdentities`, and `ses:SetIdentityFeedbackForwardingEnabled` on `Resource: "*"` as required by the SES v1 identity API.
- [x] Create `plunk-ses-events` as a Standard SNS topic in `ap-southeast-2` and restrict SES publishing to the two exact configuration-set ARNs.
- [x] Create `plunk-tracking` and attach Send, Delivery, Open, Click, Bounce, and Complaint events to the SNS topic.
- [x] Create `plunk-no-tracking` and attach Send, Delivery, Bounce, and Complaint events to the same topic.
- [x] Create the `plunk-ses` IAM user and attach only the reviewed SES policy. Plunk requires no runtime SNS permission because SES publishes to the topic and SNS calls the public webhook.
- [x] Create one access key, transfer it directly into `/srv/plunk/secrets/plunk.env`, and ensure it is not stored in shell history or written to the repository.
- [x] Verify with IAM simulation in `ap-southeast-2` that all seven required SES calls are allowed while SNS, S3, and IAM enumeration remain denied.

### Task 5: Prepare the shared VPS without interrupting the storefront

**Files:**
- Deploy copies under `/srv/plunk/compose`, `/srv/plunk/secrets`, `/srv/plunk/data`, and `/srv/backups/plunk` on the VPS.

**Interfaces:**
- Consumes: reviewed deployment artifacts and current root SSH access.
- Produces: a 4 GiB swap file, protected Plunk directories, and a validated but not-yet-started Compose configuration.

- [x] Recheck `docker ps`, memory, disk, listeners, and current storefront health immediately before mutation.
- [x] Create a 4 GiB `/swapfile` with mode `0600`, initialize it, enable it, and add the exact entry `/swapfile none swap sw 0 0` to `/etc/fstab` only if not already present.
- [x] Create `/srv/plunk/{compose,secrets,data}` and `/srv/backups/plunk` with root ownership; set the secrets directory and environment file to `0700`/`0600`.
- [x] Copy only the reviewed Compose/OpenResty/backup files to `/srv/plunk/compose` and render the private environment file from generated secrets.
- [x] Run remote `docker compose ... config --quiet`; do not start containers if validation fails. Validation used ephemeral test-only AWS values while the real credential fields remain blank.
- [x] Confirm public listeners are unchanged and the existing `ozero.cc` OpenResty route still returns its expected HTTP redirect.

### Task 6: Start Plunk privately and prove container health

**Files:**
- No repository changes beyond Task 3 artifacts.

**Interfaces:**
- Consumes: `/srv/plunk/secrets/plunk.env` and loopback ports.
- Produces: healthy Plunk, PostgreSQL, Redis, MinIO, and ntfy containers reachable only from the host/Compose network.

- [x] Pull every digest-pinned image successfully before startup.
- [x] Start PostgreSQL, Redis, MinIO, and ntfy; wait for all health checks.
- [x] Start Plunk and require a healthy status without restart loops.
- [x] Request dashboard and API routes through `127.0.0.1:18080` with explicit Host headers for `mail.ozero.cc` and `mail-api.ozero.cc`.
- [x] Verify `127.0.0.1:19000` responds while ports 18080/19000 are unreachable from the public internet.
- [x] Capture `docker stats --no-stream`; host retained 2.6 GiB available memory and swap use was negligible.
- [x] Recheck the storefront homepage and all container health.

### Task 7: Publish Cloudflare DNS and 1Panel/OpenResty TLS routes

**Files:**
- Modify deployed 1Panel website configuration through its managed path/UI.
- Reference: `deploy/plunk/openresty-mail.conf`

**Interfaces:**
- Consumes: `mail.ozero.cc`, `mail-api.ozero.cc`, VPS IP `138.197.105.78`, and healthy loopback services.
- Produces: trusted HTTPS dashboard/API and a reachable SNS callback endpoint.

- [x] Create proxied Cloudflare A records for `mail.ozero.cc` and `mail-api.ozero.cc` pointing to `138.197.105.78`; proxying is required because the installed wildcard certificate is a Cloudflare Origin CA certificate.
- [x] Add both HTTPS vhosts in the 1Panel-managed OpenResty configuration using the existing `*.ozero.cc` Origin CA certificate without changing the existing `ozero.cc` website.
- [x] Install the reviewed proxy locations and trusted Cloudflare IP include, run OpenResty configuration validation, and reload rather than restart.
- [x] Verify certificate names, HTTP-to-HTTPS redirects, security headers, dashboard route, API health, upload path, and existing storefront behavior. `/uploads/` returns the expected protected 403 rather than an origin/proxy failure.
- [x] Confirm both web records resolve to Cloudflare edge addresses, while the existing SES identity and custom MAIL FROM remain verified.

### Task 8: Bootstrap and lock down Plunk

**Files:**
- Update only `/srv/plunk/secrets/plunk.env` and Plunk application data.

**Interfaces:**
- Consumes: HTTPS dashboard/API and SES runtime credentials.
- Produces: one administrator, one OZERO project, a verified `ozero.cc` sender domain, and one secret project API key.

- [x] Create the first administrator over HTTPS and store the credential in the user's password manager, never in the repository or transcript.
- [x] Create the `OZERO-DTC` project and a secret `sk_*` key; store it only in `/srv/plunk/secrets/storefront-plunk.key` on the VPS.
- [x] Add `ozero.cc` in Plunk and compare Plunk's DKIM/MAIL FROM DNS requirements against the already verified SES identity; Plunk verification returned `Success`.
- [x] Confirm the existing DNS-only SES DKIM and MAIL FROM records satisfy Plunk; no duplicate Cloudflare records were required.
- [x] Set `DISABLE_SIGNUPS=true`, restart only the Plunk container, and verify `/config` reports `signupsDisabled=true` while the administrator/project remains present.
- [x] Keep inbound email unavailable and SMTP relay disabled/not host-published; `/config` reports `smtp.enabled=false` and there is no SES inbound receipt rule.

### Task 9: Complete SES event delivery and sandbox acceptance

**Files:**
- Create: `docs/plunk-ses-deployment.md`

**Interfaces:**
- Consumes: Plunk API, verified SES identity, two configuration sets, SNS topic, and a verified internal recipient.
- Produces: visible send/delivery/bounce/complaint events and an operational runbook.

- [x] Subscribe `https://mail-api.ozero.cc/webhooks/sns` to `plunk-ses-events` and confirm the subscription automatically in Plunk (`PendingConfirmation=false`).
- [x] Send to the SES mailbox simulator success, bounce, and complaint addresses at no more than 1 message/second.
- [x] Send exactly one transactional message to a user-designated verified test inbox and record only non-sensitive receipt/event IDs.
- [x] Confirm Plunk records sent/delivery/bounce/complaint outcomes and timestamp/state changes for all three simulator contacts.
- [ ] Create a marketing contact/list, send one test campaign, use the hosted unsubscribe page, and verify a second marketing send is blocked while a transactional send remains allowed.
- [x] Document DNS records by purpose (never secret values), runtime locations, start/stop/upgrade/rollback commands, backup/restore, sandbox constraints, formal-domain migration, and incident checks in `docs/plunk-ses-deployment.md`.
- [ ] Request SES production access with the real website URL, consent process, unsubscribe handling, and bounce/complaint controls; do not enable customer sends while approval is pending.

### Task 10: Add the Plunk transactional provider with TDD

**Files:**
- Modify: `server/utils/account-mail/transport.ts`
- Modify: `server/utils/contact/mail.ts`
- Modify: `server/utils/account-email/config.ts`
- Modify: `nuxt.config.ts`
- Modify: `.env.development.example`
- Modify: `.env.production.example`
- Test: `test/unit/server/account-mail.test.ts`
- Test: `test/unit/server/contact.test.ts`
- Test: `test/unit/server/contact-route.test.ts`

**Interfaces:**
- Consumes: `NUXT_ACCOUNT_EMAIL_PLUNK_API_URL=https://mail-api.ozero.cc` and server-only `NUXT_ACCOUNT_EMAIL_PLUNK_API_KEY=sk_*`.
- Produces: `provider=plunk` support using `POST /v1/send`, existing `AccountMailMessage`, and unchanged callers.

- [x] Write failing tests requiring `Authorization: Bearer sk_*`, `Idempotency-Key`, `to`, `from`, `subject`, HTML `body`, `reply`, and Plunk attachment mapping; require `subscribed` to be omitted so transactional sends never alter marketing consent.
- [x] Add failure tests for HTTP errors, malformed success envelopes, unsafe base URLs, missing secret keys, newline injection, and browser-visible runtime leakage.
- [x] Run the focused tests and verify they fail because `plunk` is unsupported.
- [x] Extend `AccountMailConfig` with `plunkApiUrl` and `plunkApiKey`; accept only an HTTPS base URL without credentials/hash and resolve `/v1/send` from it.
- [x] Parse success only when `success === true` and `data.emails[0].email` is a non-empty string; preserve the current timeout, redirect, retry, and safe error behavior.
- [x] Wire private Nuxt runtime configuration and environment examples without exposing the key under `public`.
- [x] Rerun focused account/contact tests to PASS, then run `pnpm test` and `pnpm typecheck`.

### Task 11: Migrate restock delivery and authenticated callbacks

**Files:**
- Modify: `server/utils/restock/mail.ts`
- Modify: `server/utils/restock/config.ts`
- Modify: `server/utils/restock/runtime.ts`
- Create: `server/api/webhooks/restock-plunk.post.ts`
- Modify: `server/utils/restock/webhook.ts`
- Modify: `nuxt.config.ts`
- Modify: `.env.development.example`
- Modify: `.env.production.example`
- Test: `test/unit/server/restock-mail.test.ts`
- Test: `test/unit/server/restock-config.test.ts`
- Test: `test/unit/server/restock-webhook.test.ts`

**Interfaces:**
- Consumes: Plunk returned email ID and workflow callback header `Authorization: Bearer <shared-secret>`.
- Produces: restock `providerId` equal to the Plunk email ID and authenticated delivery/bounce/complaint reconciliation.

- [x] Write failing tests for Plunk send response correlation, `email.sent`, `email.delivery`, `email.bounce`, and `email.complaint` callback payloads, missing/wrong bearer secrets, oversized bodies, duplicate events, and unrelated campaign events.
- [x] Send restock messages through the shared Plunk request mapper and return `data.emails[0].email` as the persisted provider ID.
- [x] Add a constant-time bearer-secret verifier and accept only `sourceType=TRANSACTIONAL`; the existing receipt service ignores unknown provider IDs because no delivery record matches.
- [x] Map Plunk delivery to the existing delivered state, permanent bounce/complaint to terminal failure, and transient bounce to a non-terminal event; retain the old Resend route disabled for rollback.
- [ ] Create enabled Plunk workflows for delivery, bounce, and complaint callbacks using the shared secret header.
- [x] Rerun focused restock tests, then the full unit/type/build gates.

### Task 12: Deploy storefront configuration behind a rollback gate

**Files:**
- Modify VPS `/srv/ozero/shared/storefront.env` through the existing release workflow.
- Modify: `docs/plunk-ses-deployment.md`
- Modify: `docs/contact-email.md`
- Modify: `docs/shopify-account-email.md`
- Modify: `docs/back-in-stock.md`
- Modify: `README.md`

**Interfaces:**
- Consumes: tested Plunk provider, project API key, verified sender, and existing immutable-image deployment.
- Produces: account/contact mail through Plunk; restock remains disabled until callback acceptance completes.

- [ ] Back up the current private storefront environment and record the current immutable image digest for rollback.
- [ ] Set the account/contact provider to `plunk`, the private API URL/key, `OZERO <notify@ozero.cc>`, and the existing contact recipient; retain unused Resend values only in the protected rollback copy.
- [ ] Deploy through the existing GitHub Actions/release transaction and verify the storefront, login start, contact validation, and account routes before sending email.
- [ ] Send one user-authorized account verification and one contact-form message to verified test recipients; verify Plunk/SES events and attachment handling.
- [x] Keep all existing restock feature flags false until the new image and authenticated Plunk workflows are deployed and accepted.
- [x] Update the operational documents and `README.md` with actual deployed versions, DNS/proxy status, test evidence, known sandbox limitations, rollback steps, and remaining production-domain work.
- [ ] Run `pnpm test`, `pnpm typecheck`, `pnpm build:dev`, `pnpm test:deploy`, and `pnpm test:plunk-deploy`.
- [ ] Run `git diff --check`, review only intended files, and do not commit without a separate user request.

## Execution checkpoints

- Checkpoint A: Tasks 1–3 complete; user can review all deployment artifacts before any VPS mutation.
- Checkpoint B: Tasks 4–9 complete; Plunk is live and SES sandbox acceptance passes, but storefront still uses its previous provider.
- Checkpoint C: Tasks 10–11 complete locally; all mail adapters and callback tests pass.
- Checkpoint D: Task 12 complete; user-authorized live test messages pass and documentation reflects reality.
