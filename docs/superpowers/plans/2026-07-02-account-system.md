# OZERO Account System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace account placeholders with a usable OZERO auth and member center system, including checkout account enhancements and tests.

**Architecture:** Keep the existing Nuxt 4 flow: `app/pages -> composables -> services/api -> services/adapters -> types -> components`. All backend field normalization must live in adapters; pages and components consume stable frontend types only. Auth state is global Pinia state persisted through Nuxt cookies, while account pages load data through composables.

**Tech Stack:** Nuxt 4.4, Vue 3, Pinia, `$fetch`, `@nuxt/ui`, `@nuxt/image`, Vitest.

---

## Scope Decisions

- Implement the full document scope in one pass.
- Sensitive write endpoints (`Register`, `ForgotPassWord`, `ResetPass`, `UpdateMyInformation`, `SaveAddresses`, `ChangePass`) get wrappers, UI, and unit coverage, but should not be live-executed during verification.
- Preserve guest checkout. Logged-in checkout adds prefill and cart merge only.
- Keep mock-mode behavior available where the project already supports `NUXT_PUBLIC_USE_MOCK`.
- Use subagents with disjoint write ownership. Workers must not revert edits made by other workers.

## File Ownership

### Task 1: Auth Foundation

**Owned files:**
- Create: `types/auth.ts`
- Create: `services/adapters/auth.adapter.ts`
- Create: `services/api/auth.ts`
- Create: `stores/auth.ts`
- Create: `composables/useAuth.ts`
- Modify: `services/api/client.ts`
- Test: `test/unit/adapters/auth.adapter.test.ts`
- Test: `test/unit/stores/auth.test.ts`
- Test: `test/unit/api/client-auth.test.ts`

- [ ] **Step 1: Write failing adapter/store/API-client tests**

Cover:
- `mapLoginResponse` extracts `token` and stable user fields from raw login response.
- `mapVerifyTokenResponse` unwraps `{ msg, data }`.
- auth store persists token through `useCookie`, stores current user, and logout preserves remembered account.
- API client attaches `Authorization: Bearer <token>` when a token exists.
- API client converts `HTTP 200 {"message":"Login status invalid"}` into a 401-style error and clears token.

Run:

```bash
& .\node_modules\.bin\vitest.cmd run test/unit/adapters/auth.adapter.test.ts test/unit/stores/auth.test.ts test/unit/api/client-auth.test.ts
```

Expected before implementation: failures because files/functions do not exist.

- [ ] **Step 2: Implement auth types, adapter, API wrappers, and store**

Create stable types:
- `AuthUser`: `id`, `email`, `contact`, `tel`, `company`, `country`
- `RememberedAccount`: `email`, optional `contact`, optional `country`
- request types for login/register/forgot/reset/change password.

API paths must omit `/api` prefix:
- `POST /account/login`
- `GET /Account/VerifyToken`
- `GET /Account/Logout`
- `POST /Account/Register`
- `POST /Account/ForgotPassWord`
- `GET /Account/ResetPass`

Store rules:
- Token cookie key: `ozero_auth_token`
- Remembered account cookie key: `ozero_remembered_account`
- Cookie `maxAge`: 7 days for token, 1 year for remembered account.
- Never persist password.

- [ ] **Step 3: Update `createApiClient()`**

Keep existing base URL and `Accept` behavior. Add:
- `Authorization` header from auth token cookie.
- Response hook for `Login status invalid`.
- Token clear through a small shared helper to avoid circular imports with Pinia.

- [ ] **Step 4: Run auth tests until green**

Run the focused command from Step 1. Then run:

```bash
& .\node_modules\.bin\vitest.cmd run test/unit/stores/auth.test.ts test/unit/api/client-auth.test.ts
```

Expected after implementation: all focused auth tests pass.

### Task 2: Member, Orders, Favorites Data Layer

**Owned files:**
- Create: `types/account.ts`
- Create: `services/adapters/member.adapter.ts`
- Create: `services/api/member.ts`
- Modify: `types/order.ts`
- Modify: `services/adapters/order.adapter.ts`
- Modify: `services/api/order.ts`
- Modify: `services/api/cart.ts`
- Create or update mocks under `services/mocks/` only if tests need stable fixtures.
- Test: `test/unit/adapters/member.adapter.test.ts`
- Test: `test/unit/adapters/order.adapter.test.ts`

- [ ] **Step 1: Write failing member/order adapter tests**

Cover:
- Profile maps from `GetMyInformation` without exposing raw password.
- Address maps from `GetAddresses`.
- Member home maps days, recent orders, and summary counts.
- Favorites maps `collectVMs[].product` through `mapProductCard`.
- Order list maps `{ data: { orderViewResponses, pageCount, totalCount } }`.

Run:

```bash
& .\node_modules\.bin\vitest.cmd run test/unit/adapters/member.adapter.test.ts test/unit/adapters/order.adapter.test.ts
```

Expected before implementation: new member tests fail; order list test fails because mapper is missing.

- [ ] **Step 2: Implement stable account types and member adapters**

Stable models:
- `AccountProfile`
- `AccountAddress`
- `AccountHome`
- `AccountOrderSummary`
- `SavedItem`
- `PaginatedResult<T>`

Adapter helpers must unwrap `{ data }` envelopes where present and return safe defaults.

- [ ] **Step 3: Implement member and order API wrappers**

Member paths:
- `GET /Member/GetMyInformation`
- `POST /Member/UpdateMyInformation`
- `POST /Member/ChangePass`
- `GET /Member/GetAddresses`
- `POST /Member/SaveAddresses`
- `GET /member/GetMemberHomeData`
- `POST /member/getCollect`
- `POST /member/collect`

Order list:
- `POST /order/GetOrderDataSource`
- Always include `dateRange: []` when no date range is supplied.

Cart merge:
- Add `insertVisitorsCart(visitorsLogo: string)` to `services/api/cart.ts`.

- [ ] **Step 4: Run data-layer tests until green**

Run the focused command from Step 1.

### Task 3: Auth UI, Route Guards, and Email Completion

**Owned files:**
- Create: `composables/useEmailDomainCompletion.ts`
- Create: `components/auth/AuthShell.vue`
- Create: `components/auth/LoginForm.vue`
- Create: `components/auth/RegisterForm.vue`
- Create: `components/auth/ForgotPasswordForm.vue`
- Create: `app/pages/login.vue`
- Create: `app/pages/register.vue`
- Create: `app/pages/forgot-password.vue`
- Create or modify middleware if route guarding is centralized.
- Test: `test/unit/composables/useEmailDomainCompletion.test.ts`

- [ ] **Step 1: Write failing email completion tests**

Cover:
- `name@gm` suggests `name@gmail.com`.
- `name@out` suggests `name@outlook.com`.
- Complete email does not intercept Tab.
- Inputs without `@` do not force completion.

Run:

```bash
& .\node_modules\.bin\vitest.cmd run test/unit/composables/useEmailDomainCompletion.test.ts
```

Expected before implementation: fails because composable is missing.

- [ ] **Step 2: Implement email completion composable**

Domains:
- `gmail.com`
- `outlook.com`
- `hotmail.com`
- `yahoo.com`
- `icloud.com`

Expose:
- `suggestion`
- `complete()`
- `handleKeydown(event)`

Only intercept Tab when there is a non-empty suggestion.

- [ ] **Step 3: Build auth pages and forms**

Rules:
- `/login`, `/register`, `/forgot-password`
- All set `robots: 'noindex,nofollow'`.
- Login/register success returns `redirect` query if present, otherwise `/account`.
- Login page prefills remembered account email.
- Login success calls guest cart merge through auth composable.
- AuthShell uses a left lifestyle image with gradient on desktop and a form-first mobile layout.

- [ ] **Step 4: Run focused tests until green**

Run the command from Step 1.

### Task 4: Account Pages and Components

**Owned files:**
- Create: `composables/useAccount.ts`
- Create: `components/account/AccountLayout.vue`
- Create: `components/account/AccountNav.vue`
- Create: `components/account/AccountDashboard.vue`
- Create: `components/account/AccountOrders.vue`
- Create: `components/account/AccountOrderDetail.vue`
- Create: `components/account/AccountAddressBook.vue`
- Create: `components/account/AccountSettings.vue`
- Create: `components/account/AccountSavedItems.vue`
- Modify: `app/pages/account/index.vue`
- Modify: `app/pages/account/orders.vue`
- Create: `app/pages/account/orders/[orderNumber].vue`
- Modify: `app/pages/account/favorites.vue`
- Create: `app/pages/account/address-book.vue`
- Create: `app/pages/account/settings.vue`
- Modify: `components/layout/AppHeader.vue`

- [ ] **Step 1: Create account composable using the data-layer APIs**

Expose loaders for:
- dashboard/home
- orders
- order detail
- profile
- addresses
- saved items

If an API call throws a 401-style auth error, clear auth session and navigate to `/login?redirect=<currentPath>`.

- [ ] **Step 2: Replace placeholder pages**

Every account route:
- Uses `AccountLayout`.
- Sets `robots: 'noindex,nofollow'`.
- Redirects unauthenticated visitors to `/login?redirect=<currentPath>`.
- Uses stable typed data only.

- [ ] **Step 3: Build account components**

UI rules:
- Top horizontal navigation.
- Practical management layout, no marketing hero.
- Empty states are explicit.
- Orders link to `/account/orders/<orderNumber>`.
- Saved items use existing `ProductCard`.
- Settings and address-book forms call wrappers, but destructive/sensitive behavior is not live-tested.

- [ ] **Step 4: Header integration**

Account icon continues to `/account`; mobile utility labels remain accurate. If logged in, account surfaces should not show placeholder comments.

### Task 5: Checkout Enhancements

**Owned files:**
- Modify: `composables/useCheckout.ts`
- Modify: `components/checkout/CheckoutContactForm.vue`
- Optionally modify: `components/checkout/CheckoutShippingForm.vue`
- Test: `test/unit/composables/useCheckout.test.ts`

- [ ] **Step 1: Write failing checkout tests**

Cover:
- Logged-in user email prefills checkout contact.
- First default member address prefills checkout address.
- Guest checkout still starts with empty defaults.

Run:

```bash
& .\node_modules\.bin\vitest.cmd run test/unit/composables/useCheckout.test.ts
```

Expected before implementation: logged-in prefill test fails.

- [ ] **Step 2: Implement checkout auth prefill**

Use auth store user email and `useAccount` address loading. Do not block guest checkout if address loading fails.

- [ ] **Step 3: Add email Tab completion to checkout contact**

Wire `useEmailDomainCompletion` into `CheckoutContactForm.vue`.

- [ ] **Step 4: Run checkout tests until green**

Run the command from Step 1.

### Task 6: Documentation and Full Verification

**Owned files:**
- Create or replace: `docs/account-system.md`
- Modify: `docs/account-placeholder.md`
- Modify: `README.md`

- [ ] **Step 1: Document the feature**

`docs/account-system.md` must cover:
- routes
- auth store/cookie behavior
- remembered account behavior
- API wrappers
- route guard behavior
- checkout enhancements
- test coverage
- sensitive endpoint verification policy

- [ ] **Step 2: Update placeholder documentation**

`docs/account-placeholder.md` should state that placeholders were replaced by the account system and link to `docs/account-system.md`.

- [ ] **Step 3: Update README**

Add the account system to project scope and document the new auth/member architecture in the relevant sections.

- [ ] **Step 4: Run full verification**

Run:

```bash
& .\node_modules\.bin\vitest.cmd run
pnpm typecheck
pnpm build:dev
```

Also retry CI-safe project test command:

```powershell
$env:CI='true'; pnpm test
```

Expected:
- Vitest passes.
- Typecheck passes.
- Build passes.
- If `pnpm test` still fails before Vitest due the local pnpm modules prompt, report that separately with the direct Vitest result.

## Self-Review

- Spec coverage: all documented auth, member center, order, favorites, checkout enhancement, email completion, test, and documentation requirements map to tasks above.
- Placeholder scan: no `TBD` or unspecified implementation placeholders remain in this plan.
- Type consistency: stable auth/account/order names are defined before downstream composables and components consume them.
