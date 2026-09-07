# Newsletter Discount Popup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the Newsletter discount / exit-intent popup 1.0 described in `docs/newsletter-discount-popup.md`.

**Architecture:** Extend the existing popup and composable instead of adding a second modal system. Keep backend access in `services/api/newsletter.ts`, fixed offer data in `config/newsletter-offer.ts`, public types in `types/newsletter.ts`, and global mounting in `app/app.vue`.

**Tech Stack:** Nuxt 4, Vue 3 Composition API, Nuxt UI, VueUse storage helpers, `$fetch` via `createApiClient()`, Vitest with Nuxt test utils.

---

### Task 1: Popup State And Trigger Rules

**Files:**
- Modify: `composables/useNewsletterPopup.ts`
- Test: `test/unit/composables/useNewsletterPopup.test.ts`
- Create: `types/newsletter.ts`

- [ ] **Step 1: Write failing composable tests**

Add tests that cover these behaviors:
- delay opens after 8000 ms when no local/session block exists.
- close stores `newsletter_popup_closed_until` as a future timestamp and prevents reopening during the 7 day cooldown.
- `newsletter_popup_subscribed=true` prevents auto-open.
- `newsletter_popup_seen_session=true` prevents repeated auto-open in the current tab session.
- desktop exit-intent opens once when mouse leaves above the top viewport.
- routes containing `/checkout` or `/payment` do not auto-open.

Use fake timers and clear `localStorage` and `sessionStorage` before each test.

- [ ] **Step 2: Run the composable test file and confirm failure**

Run: `pnpm test test/unit/composables/useNewsletterPopup.test.ts`

Expected: failures because the current composable only supports `newsletter_popup_closed`.

- [ ] **Step 3: Implement trigger/state logic**

Implement:
- storage keys:
  - `newsletter_popup_closed_until` in `localStorage`
  - `newsletter_popup_subscribed` in `localStorage`
  - `newsletter_popup_seen_session` in `sessionStorage`
  - `newsletter_coupon_copied` in `localStorage`
- trigger types: `delay`, `exit_intent`, `manual`
- 7 day close cooldown
- 8000 ms delayed trigger
- desktop-only exit-intent trigger
- checkout/payment route blocking
- `markSubscribed()`, `markCouponCopied()`, `open(trigger)`, `close()`
- analytics events for view and close through `useAnalytics()`

Expose at least `{ isOpen, trigger, open, close, markSubscribed, markCouponCopied }`.

- [ ] **Step 4: Run composable tests and confirm pass**

Run: `pnpm test test/unit/composables/useNewsletterPopup.test.ts`

Expected: all tests in the file pass.

### Task 2: Newsletter API And Fixed Offer Config

**Files:**
- Create: `services/api/newsletter.ts`
- Create: `config/newsletter-offer.ts`
- Modify: `types/newsletter.ts`
- Test: `test/unit/api/newsletter.test.ts`

- [ ] **Step 1: Write failing API/config tests**

Test that:
- `newsletterOffer.code` is `WELCOME15`.
- `newsletterOffer.label` is `15% off`.
- `newsletterOffer.autoExchange` is `false`.
- `subscribeNewsletter(email)` calls `/Home/Subscribe` with `method: 'POST'` and query `{ email }`.
- The API returns a normalized `{ message }` object using `msg` when present.

- [ ] **Step 2: Run API/config tests and confirm failure**

Run: `pnpm test test/unit/api/newsletter.test.ts`

Expected: failure because files do not exist yet.

- [ ] **Step 3: Implement API/config/types**

Implement `subscribeNewsletter(email: string): Promise<NewsletterSubscribeResult>` using `createApiClient()`.
Do not implement or call coupon exchange in 1.0. Keep `autoExchange: false`.

- [ ] **Step 4: Run API/config tests and confirm pass**

Run: `pnpm test test/unit/api/newsletter.test.ts`

Expected: all tests in the file pass.

### Task 3: Popup UI, Submission, Copy, And Analytics

**Files:**
- Modify: `components/marketing/NewsletterPopup.vue`
- Test: `test/unit/components/marketing/NewsletterPopup.test.ts`

- [ ] **Step 1: Write failing component tests**

Test that:
- empty email shows an error and does not call the API.
- invalid email shows an error and does not call the API.
- valid submit calls `subscribeNewsletter`.
- while submitting, the submit button is loading/disabled.
- successful subscribe displays `WELCOME15`.
- failed subscribe displays an error and does not show the code.
- copy calls `navigator.clipboard.writeText('WELCOME15')` and emits/records the copy behavior.

- [ ] **Step 2: Run component test and confirm failure**

Run: `pnpm test test/unit/components/marketing/NewsletterPopup.test.ts`

Expected: failure because the existing component uses a timeout placeholder.

- [ ] **Step 3: Implement UI behavior**

Update the popup to:
- call `subscribeNewsletter(email.trim())`.
- emit `subscribed` on successful subscription.
- emit `coupon-copy` after copy.
- show fixed offer code and terms from `newsletterOffer`.
- track submit/success/error/copy using `useAnalytics()`.
- preserve the existing close button, focus handling, Escape close, and scroll lock.
- avoid wording that implies a unique code.

- [ ] **Step 4: Run component tests and confirm pass**

Run: `pnpm test test/unit/components/marketing/NewsletterPopup.test.ts`

Expected: all tests in the file pass.

### Task 4: Global Mount And Documentation

**Files:**
- Modify: `app/app.vue`
- Modify: `docs/newsletter-discount-popup.md`
- Modify: `README.md`

- [ ] **Step 1: Mount the popup globally**

Use `useNewsletterPopup()` in `app/app.vue`, render `NewsletterPopup` inside the existing `UApp`, bind `v-model`, call `close()` on update false, call `markSubscribed()` on subscribed, and call `markCouponCopied()` on copy.

- [ ] **Step 2: Document the implemented 1.0 behavior**

Update `docs/newsletter-discount-popup.md` with an implementation status section that names the concrete files and confirms `autoExchange: false`.

Update `README.md` with a concise entry for the newsletter discount popup and its verification commands.

- [ ] **Step 3: Run focused and full verification**

Run:
- `pnpm test test/unit/composables/useNewsletterPopup.test.ts`
- `pnpm test test/unit/api/newsletter.test.ts`
- `pnpm test test/unit/components/marketing/NewsletterPopup.test.ts`
- `pnpm test`
- `pnpm build:dev`

Expected: all commands exit 0.

---

## Acceptance Checklist

- [ ] First eligible visit opens after 8 seconds.
- [ ] Closing prevents immediate reopen for 7 days.
- [ ] Subscribed browsers do not auto-open.
- [ ] Current session shows the popup at most once automatically.
- [ ] Checkout/payment routes do not auto-open.
- [ ] Desktop exit-intent opens once.
- [ ] Invalid email does not call the API.
- [ ] Successful subscribe shows `WELCOME15`.
- [ ] Copy code uses Clipboard API and records the behavior.
- [ ] Failed subscribe keeps the user unsubscribed and hides the code.
- [ ] Analytics events exist for view, close, submit, success, error, copy.
- [ ] No automatic coupon exchange call exists in 1.0.
- [ ] `pnpm test` and `pnpm build:dev` pass.
