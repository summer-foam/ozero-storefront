# Shopify login and wishlist implementation plan

**Goal:** Restore PDP saving, persist guest saves locally, and merge them into the authenticated Shopify customer's wishlist.

**Approved scope:** User approved Shopify login plus guest merging and said `begin` on 2026-09-09. Work directly on the existing working tree, preserving ongoing Shopify changes. Execute inline.

**Architecture:** Nuxt server OAuth authorization code flow with PKCE, state, nonce and verified ID tokens. Opaque HttpOnly cookies reference encrypted persistent server sessions. Customer Account API establishes identity; the existing server Admin client accesses merchant-owned `custom.ozero_wishlist` (`list.product_reference`) with compare-and-set writes. Storefront API resolves saved products in the current market. Nuxt/Pinia manages transient account state and guest IDs; components emit actions.

**Approved refinement:** Keep an on-site email form, then Continue submits to the server and redirects to Shopify with `login_hint`. Shopify verifies the customer and returns to the existing callback/session/wishlist flow. Login, register and forgot-password routes share this passwordless entry in non-mock mode.

**Constraints:** No tokens in public config or browser storage. Customer ID is derived only from the authenticated server session. No Tarbo calls from the new flow. Keep existing mock account pages usable. Route non-mock legacy account sections to Shopify's hosted account pages; do not implement an unrelated orders/address migration. Maximum 128 saved products; no silent truncation. Failed merges retain guest data. Deployment remains the user's task.

- [x] Auth: first test local redirect validation, PKCE/state/nonce, encrypted storage expiry/tampering, refresh and logout. Implement `server/utils/shopify/customer-auth.ts`, `customer-session.ts`, auth routes, and stable customer adapter/type. Add private runtime settings.
- [x] Wishlist: first test strict product IDs, deduplication, idempotent add/remove/merge, capacity, compare-digest conflicts and malformed upstream data. Implement pure wishlist utilities, Admin wishlist service, Storefront product resolver and server routes.
- [x] UI: test the button with no features and saved/loading/error states, guest persistence and failed merge retention. Implement wishlist store/composable, wire PDP through props/events, and replace non-mock favorites/login pages. Add hosted account navigation and logout.
- [x] Verification: validate GraphQL against Shopify schemas, run focused tests then `pnpm test` and `pnpm build:dev`. Review auth boundaries and changed-file diff. Document server env, HTTPS callback/logout allowlists, metafield definition and permission setup, persistent session directory, and end-to-end acceptance steps in `docs/shopify-wishlist.md`; link from README.

**Validation result:** Full suite 699 passing tests plus 2 subsequent login recovery tests; typecheck, scoped ESLint and build passed. Built-server Chromium smoke passed at 1440px and 390px with real public catalog/guest saves and mocked OAuth handoff. Live email/HTTPS callback/customer writes remain deployment acceptance steps. Existing unrelated i18n checker findings are recorded in the feature document.
