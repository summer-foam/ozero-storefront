# Email Consolidation Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans in this session. User authorized implementation with begin.

**Goal:** Reduce self-hosted email responsibilities while preserving Shopify Basic.
**Architecture:** Native Shopify email changes, Shopify marketing, explicit Resend Contact transport. Retire Plunk only after replacement acceptance and dependency checks.
**Tech Stack:** Nuxt 4, Vue, TypeScript, H3, Vitest, Shopify Customer Account API, Resend.
**Spec:** ../specs/2026-09-21-email-consolidation-design.md

## Global Constraints
Keep Mailu and shared SES resources. Restock switches remain false. No secrets in output or Git. Preserve existing account pages and welcome discount eligibility. Never count a provider receipt as inbox delivery.

## Review Focus
- Valid local sessions whose Shopify email changes externally must require fresh login.
- Shopify outages must not be misrepresented as anonymous sessions.
- Anonymous/open-redirect attempts must not reach an untrusted profile URL.
- Legacy OTP requests must not send mail or mutate a customer.
- Contact sender migration must preserve Reply-To, attachments and idempotency.

## Task 1: Native email changes and session validation
Files: server/utils/shopify/customer-profile-link.ts; server/api/shopify/auth/profile.get.ts; server/utils/shopify/customer-session.ts; server/api/shopify/account/email/{start,verify}.post.ts; components/account/CustomerProfileForm.vue; components/account/CustomerAccountPage.vue; composables/useCustomerAccountPage.ts; i18n/locales/{en,ja,ko}/account.json.
Interfaces: getHostedCustomerProfileUrl(storeDomain, locale, fetcher): Promise<string>; getCustomerSession keeps its public signature.
- [x] Add failing tests for strict discovery URL conversion, route authentication, changed identity, upstream outage and 410 legacy routes.
- [x] Run targeted Vitest tests and confirm failures.
- [x] Implement strict Shopify profile redirect and current identity comparison; remove UI/composable OTP submission while retaining historical revocation journal.
- [x] Run targeted tests, component tests and i18n check.

## Task 2: Explicit Contact Resend configuration
Files: .env*.example; docs/contact-email.md; existing server/utils/contact/mail.ts and tests as necessary.
- [x] Verify existing transport contract tests cover Resend receipt, attachments, Reply-To and retry=0.
- [x] Set documented Contact provider=resend and From=OZERO <notify@updates.ozero.com>, with independent server-only key. Leave production secrets untouched until validated.
- [x] Verify domain and live config read-only; prepare reversible deployment configuration.

## Task 3: Acceptance, deployment and retirement
Files: docs/email-services.md; README.md; relevant historical docs headers.
- [x] Run full pnpm test, pnpm i18n:check and pnpm build:dev; obtain independent final review.
- [ ] Inspect Shopify welcome automation and supported storefront profile URL; record evidence and any pending human verification.
- [x] Publish only verified changes via the existing release process. Live delivery needs an explicitly approved recipient.
- [ ] After all replacement chains pass, back up Plunk and check queue, callbacks, historical links before stopping it. Retain Mailu SES/DNS.
- [x] Record exact local/live state, rollback and remaining acceptance in docs and README.

## Execution ledger
- Initial worktree clean on shopify-headless. Existing SSH connection verified read-only.
- Ruling: execute directly in the current user workspace, preserving branch/history; approved scope is already concrete. No further design approval loop.
- Ruling: legacy OTP internals and historical revocations remain during transition, but public start/verify become 410; avoids deleting safety state during native switch.

- Full unit suite: 278 files / 1,891 tests; i18n and build passed. Build requires process-only production site URL override because local dev uses a tunnel. Typecheck found global Nuxt $fetch / ofetch mismatch; corrected to external $Fetch and typecheck passed.
- Independent reviewer found no blockers. Added suggested 401 invalidation, 502 preservation and normalized email tests; 23 affected tests passed. Declined external acceptance items are retained as pending below, not waived.
- Resend domain verified; user authorized one Contact smoke to existing recipient. Provider accepted it. Production Contact config staged with private backup; takes effect on next release.
- Browser access to existing Shopify Flow/Messaging tab timed out twice. Do not treat welcome automation as verified. Native real email-change acceptance also still pending. Plunk retirement remains gated.

- Provider status advanced to delivered; user initially did not see the message and then explicitly instructed to deploy first. This waives waiting for inbox confirmation for deployment, not the Plunk retirement gate.
- Published original source commit 9f96ae9 via normal Git after pinning a freshly resolved GitHub IPv4 for the command (TLS unchanged). API fallback refused ref update because commit metadata changed SHA. CI/CD in progress.

- CI attempt 1 and 2 both hit the same existing useRestock first-mount 5s timeout (1893 others passed). Root cause: mountSuspended navigates to actual PDP before controller mount; controller does not consume current route. Removed that unit-harness navigation only. Independent reviewer approved unchanged behavioral coverage; runtime behavior untouched.

- Final release a9f9dc6 / Actions 35559915727 succeeded: full CI suite 278 files / 1,894 tests, image build, isolated startup/SSR and deployment. Live image sha256:96bb504a06f7350eba803818bdca760ffb5f8b8d73e8e6af50d85f15f10c987f.
- Live readback: healthy with zero restarts; Contact Resend verified sender and original recipient loaded in active runtime snapshot; three anonymous locale redirects and public homepage pass; restock false.
- Remaining external acceptance: real controlled-account email change and inbox attachment confirmation; Shopify Flow UI timed out. Plunk historical transactions/backups audited; retirement deliberately not executed. All task code and deployment complete, retirement remains a documented follow-up gate.
