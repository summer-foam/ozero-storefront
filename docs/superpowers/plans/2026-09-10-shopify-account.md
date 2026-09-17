# Shopify Account Implementation Plan

> **For agentic workers:** Use superpowers:subagent-driven-development, execute each task with behavioral tests and review. User authorized writing the plan and implementation with `begin`.

**Goal:** Deliver a Nuxt customer account with editable profile/email, addresses and complete order self-service with merchant-reviewed refunds/returns/exchanges.

**Architecture:** Reuse Shopify OAuth and server-only sessions. Add bounded Customer Account/Admin services, typed adapters, durable verification/action records, configurable mail transport, and an authenticated Shopify-embedded merchant request screen.

**Tech Stack:** Nuxt 4, Vue 3, TypeScript, Nuxt UI, native $fetch, Shopify GraphQL 2026-07, existing jose/unstorage; Resend and pluggable private mail transport.

**Spec:** `docs/superpowers/specs/2026-09-10-shopify-account-design.md`

## Global constraints

- Work on current `shopify-headless` feature checkout: it contains required uncommitted integration prerequisites. Preserve them and record baseline; do not reset/stash or make unrelated commits.
- Skills' isolated-workspace default is superseded by the need to preserve the user's authorized current working state; no second checkout omitting prerequisites.
- Server credentials never enter public runtimeConfig, Pinia or SSR payload.
- Customer ID derives exclusively from verified session; check ownership before each Admin operation.
- Fields normalized in adapters only; components receive frontend types and emit events.
- Financial effects require merchant review except explicitly permitted non-financial unpaid cancellation. Unknown upstream result must not be retried blindly.
- No invented return period. Unconfirmed policy is displayed for merchant review, never silently approved.
- Production Shopify/email writes and deployment are not part of local verification. Report external prerequisites explicitly.
- API operations must be checked against Shopify documentation and validated before use.

## Shared interfaces and files

Each workstream owns its types to avoid concurrent edits. Root coordinates routes, UI, runtime config, documentation and integration checks.

- Profile: `types/customer-profile.ts`; export `CustomerProfile`, `CustomerProfileInput`, `CustomerAddress`, `CustomerAddressInput`. Fields are id/email/firstName/lastName/nickname/birthday/gender/acceptsMarketing and addresses use id/firstName/lastName/company/address1/address2/city/provinceCode/countryCode/zip/phone/isDefault.
- Mail: `types/account-email.ts`; export input/result models. POST `/api/shopify/account/email/start` body `{newEmail,locale}`, response `{requestId,expiresAt,resendAt}`; POST `/email/verify` body `{requestId,oldCode,newCode}` response `{ok:true,requiresLogin:true}`. Resend via `/email/start`; preserve request safety and cooldown.
- Profile APIs: GET/PATCH `/api/shopify/account/profile`; GET/POST `/addresses`; PATCH/DELETE `/addresses/:id`; POST `/addresses/:id/default`. All private, writes require `X-Ozero-Session` matching sessionKey and Origin.
- Orders: `types/customer-order.ts`; export `CustomerOrder`, `CustomerOrderPage`, `OrderRequest`, `OrderActionInput`. GET `/orders?after=...`, GET `/orders/:id`, POST `/orders/:id/actions` body `{action,requestId,...}`; GET `/requests`. IDs in paths encoded opaque Shopify IDs. Stable order type includes id/number/createdAt/currency/paymentStatus/fulfillmentStatus/total/lines/shippingAddress/fulfillments/paymentUrl/actions/requests.
- Order actions: cancel/change_address/return/refund/exchange/confirm_receipt. Actions include eligibility and human-readable reason. UI uses current state returned by server. `requestId` generated per user intent and reused on uncertain retry.
- Merchant: GET `/api/shopify/merchant/requests`, POST `/api/shopify/merchant/requests/:id/decision` body `{decision,reason,...}` using bearer App Bridge session token. Merchant page `/shopify/account-requests` uses Shopify online token exchange; root owns merchant auth. Order stream owns decision implementation.

## Task 1 — durable mail and email change

Owned files: `server/utils/account-mail/*`, `server/utils/account-email/*`, `server/api/shopify/account/email/*`, `types/account-email.ts`, related tests. Coordinate session-revocation hook with root.

- [x] Write tests proving invalid/expired/replayed codes, wrong customer/session and cooldown reject without any customer mutation.
- [x] Run focused Vitest and observe missing behavior fail.
- [x] Implement transport interface `send(message)` with Resend, configurable HTTP and SMTP extension support; centralized escaped English/Japanese templates. Never auto-failover after timeout.
- [x] Persist hashed, expiring, attempt-limited challenge with single-use state and locks. Verify both mailboxes before updating same Shopify customer ID.
- [x] On upstream timeout read back current email; if not proven, retain uncertain transaction for reconciliation rather than resend update.
- [x] Revoke all old local customer sessions only after confirmed update; preserve failure to send final notification separately.
- [x] Test delivery failures, resend limits, replay, restart persistence, upstream ambiguous outcome and session revocation.
- [x] Document environment variables and self-hosted provider contract; run focused tests.

## Task 2 — profile, addresses and Customer API client

Owned files: `types/customer-profile.ts`, `services/shopify/customer-account.ts`, `services/adapters/customer-profile.adapter.ts`, profile/address server routes and tests.

- [x] Test adapter defaults, birthday validation, enum validation, private fields, address defaults, API user errors and customer binding.
- [x] Run RED tests, then implement generic `requestCustomerAccount<T>(accessToken,query,variables)` using discovery and bounded requests. Export for orders stream.
- [x] Create private customer field definition configuration; definitions before values; use app-owned fields consistently through Admin API.
- [x] Implement profile reads and separate writes with explicit errors; no fake all-saved success after partial result.
- [x] Implement address CRUD/default through Customer Account API; handle Shopify opaque IDs and normalized country/province fields.
- [x] Validate GraphQL documents and test against documented response fixtures; run focused tests.

## Task 3 — orders, eligibility, actions and merchant decision service

Owned files: `types/customer-order.ts`, `services/shopify/customer-orders.ts`, `services/adapters/customer-order.adapter.ts`, `server/utils/account-orders/*`, orders/requests and merchant API routes, webhook routes, tests.

- [x] Write eligibility and ownership tests including paid/authorized, partly fulfilled, warehouse accepted and unknown states.
- [x] Implement paginated list/detail query with shipment/return/refund state and original currency. Keep customer scope for historical display.
- [x] Implement durable operation ledger with request deduplication, customer+order binding, pending/executing/uncertain/completed/rejected states and state transitions.
- [x] Implement nonfinancial automatic cancellation and same-rate-region address edits only after rechecking current Shopify state.
- [x] Implement native return submission and durable refund/exchange/address/cancel review requests. Submitted is not approved/refunded.
- [x] Implement fulfillment-level customer receipt record without changing carrier or financial state.
- [x] Implement merchant decisions through injected online-authorized Admin client. Validate current refundable amounts/line quantities/inventory; do not accept arbitrary customer-provided totals.
- [x] Add webhook HMAC validation and duplicate-safe reconciliation; direct reads reconcile pending outcomes when possible.
- [x] Cover race, repeat request, unknown outcome and restart tests; validate GraphQL; expose native Shopify admin links for operational follow-up.

## Task 4 — customer UI and integration (root)

Owned files: new `composables/useCustomerAccount.ts`, `services/api/customer-account.ts`, `components/account/Customer*.vue`, account pages/middleware/nav, English/Japanese translations.

- [x] Add meaningful UI tests for profile validation, request-state display, login expiry and action gating.
- [x] Implement typed same-origin API wrappers and composable; cookie forwarding during SSR, no shared customer cache, reset on session change.
- [x] Build profile/email form, address list/editor, cursor order list/detail, action dialogs and request timeline in existing Nuxt UI style.
- [x] Reorder by current variant IDs through existing cart service; handle unavailable items and market changes.
- [x] Remove password entry points and convert old forgot-password route to login; fix account navigation and favorites manage-account link.
- [x] Route login default to orders; preserve explicit return path and locale; preserve mock/dev behavior where required by existing tests.
- [x] Run UI/route regression tests and review mobile/desktop English/Japanese.

## Task 5 — Shopify merchant screen, configuration and security integration (root)

- [x] Verify official App Bridge token exchange docs; implement `requireMerchantClient(event)` validating issuer/audience/destination/lifetime and exchanging to online Admin token.
- [x] Add embedded `/shopify/account-requests` page with request list, detail, approve/decline and native order links. No public static shared admin secret.
- [ ] Extend existing Shopify app configuration with actual app URL, scopes, field definitions and webhooks; provide release instructions, do not publish implicitly.
- [x] Integrate email revocation with every customer session and callback path; add cross-tab/session tests.
- [x] Add private runtime config defaults and example variables; protect account/merchant responses from shared cache and indexing.
- [x] Test invalid merchant token, wrong store, expired token, denial of customer token on merchant route, origin/CSRF and stale account requests.

## Task 6 — review, verification, documentation

- [x] Run independent bounded reviews of mail, financial actions and authorization; address concrete findings.
- [x] Run `pnpm test`, `pnpm typecheck`, focused `pnpm exec eslint ...`, `pnpm i18n:check`, `pnpm build:dev`. Record baseline vs introduced failures.
- [x] Browser-check build/dev on desktop and phone: loading, empty, populated, failure/retry, English/Japanese, account links, email flow, order action dialogs and merchant auth boundary.
- [x] Add `docs/shopify-account.md`, `docs/shopify-account-email.md`, `docs/shopify-order-self-service.md`; update `README.md` and previous wishlist doc to match final implementation.
- [x] Report exact build/test results, artifacts, operational prerequisites and any live verification that remains unavailable.

## Deployment acceptance (requires configured services)

1. Release/re-authorize Shopify app with required permissions; configure HTTPS app/callback/webhook URLs and persistent storage.
2. Verify Resend sender domain and set secret credentials; test SMTP/HTTP contract separately if selected.
3. On a test customer, change old to new verified email and re-login: Customer ID/orders/wishlist unchanged, old local sessions rejected.
4. On test orders verify automatic unpaid cancellation, allowed address edit, reviewed paid cancellation/refund, partial return, exchange and receipt per parcel.
5. Verify merchant permissions, native Shopify backend changes reflected in Nuxt and restart recovery.

## Execution ledger

2026-09-10: Plan created before implementation. Baseline normal sandbox test start failed because esbuild cannot read ancestor directories; approved elevated test process running. Current branch is `shopify-headless`; prior dirty files preserved. No live Shopify/customer/email write has been performed.


2026-09-10 implementation: all six code workstreams implemented. Initial baseline: 149 suites / 701 tests. Email29, profile18, merchant16, orders23 and UI/cart/session tests independently exercised; final aggregate below. Independent reviews fixed email crash recovery, cross-order request ID reservation, cancellation payment-state race, swallowed staff authorization errors, address read-only field leakage, current-market reorder, in-flight account focus changes, and email target/resend recovery.

Application TOML is authored with app-owned private customer fields, scopes and webhooks. The unchecked configuration item reflects **CLI validation/release still pending**, not missing local configuration: `shopify app config validate --json` requires a renewed interactive Shopify login. No app deployment, real email sends, customer edits, refunds or order mutations have been executed. App Bridge UI standalone validator also lacks optional React/Polaris type packages; Nuxt native TypeScript and UI tests cover the implementation instead.

Browser acceptance: English1440px, English390px and Japanese390px profile/save, address edit, preserved encoded order route, live-choice exchange form and dual-code email redirect passed with intercepted requests. Merchant standalone authorization401 and frame policy passed. Screenshots in `.data/account-browser/`; reproducible script `scripts/shopify-account-smoke.py`. Browser inspection caught/fixed actual NuxtLink decoding and missing nested order `<NuxtPage>` outlet that stubbed component tests could not detect.

`pnpm i18n:check` reports two pre-existing items outside account work: Japanese `commerce.search.resultCount` interpolation count mismatch and static checkout failure title. New account keys have parity and no missing-key report. Build warnings are existing dependency/source-map/chunk-size and local site URL warnings; no BigInt target warnings remain after the exact-arithmetic compatibility fix.

Final local gates: `pnpm test` **169 files / 818 tests passed**; `pnpm typecheck` **exit0**; focused account/server/merchant ESLint **exit0**; `pnpm build:dev` **exit0**. No account-specific i18n checker errors; the two unrelated existing checks above remain reported. All production acceptance steps remain intentionally separate from local completion.

Final browser script exit0: all three viewport/locale flows, retry after503, empty orders, expired-session private-data clearing, and merchant401/CSP passed. Screenshots reviewed at mobile width; no page-level horizontal overflow.

2026-09-10 follow-up: user requested Shopify reauthorization. CLI login completed successfully; `shopify app config validate --json` returned `{"valid":true,"issues":[]}` and exit0. The earlier CLI-login/config-validation blocker is resolved. App deployment and installation scope approval remain separate release steps and were not performed.


## 2026-09-10 发布准备进度

用户授权继续剩余上线步骤后，执行了 Shopify 远端版本创建。远端检查发现履约事件需要 `read_fulfillments`；已补齐并通过再次校验。创建未启用版本 `ozero-account-20260910` 成功：
https://dev.shopify.com/dashboard/233898346/apps/420942938113/versions/1122832973825

版本包含客户私有字段定义、订单权限和 Webhooks；尚未 release，现用 Newsletter 版本继续保持 active。历史记录：当时针对旧 `https://www.ozero.com/shopify/account-requests` 预定地址及 `/api/shopify/auth/session` 的可达性检查均超时，本地也没有生产部署配置。该 www 店面规划现已被 `https://ozero.com` apex canonical 方案取代；当前应用地址须按 `docs/domain-cutover-runbook.md` 重新验证。

本地 gitignored `.env.development` 已补齐随机会话密钥、持久化目录、Resend provider、订单目录、自动处理默认 false 和匹配的公开 App client ID，未覆盖已有配置，也未输出密钥。仍缺 Headless Customer Account client ID、Resend API key/From 和可访问的 HTTPS 部署地址。Chrome 后台接管分别超时/报告 `Debugger unattached`，安装权限确认与后台配置无法继续操作。

待补充实际部署域名/服务器或选择开发联调地址，恢复浏览器连接并配置缺少的凭据后，继续 release → 店铺安装权限更新 → Headless OAuth 配置 → Resend 发件验证 → 测试客户/订单验收。未触发真实邮件、订单、退款或客户变更。

2026-09-10 development follow-up: user chose development integration, no cloud deployment. Added isolated build-runtime launcher and ignored tunnel configuration. Current store failed CLI dev-preview eligibility lookup. Cloudflare URL created; runtime startup rejected by automatic approval review pending explicit destination consent. Runtime is not listening on4173. Missing Headless client ID, Resend key/From, test mailbox and browser attachment. See docs/shopify-account-development.md.
