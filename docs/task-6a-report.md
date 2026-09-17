# Task 6A — Managed public forms

## Scope

Task 6A wires the existing Task 5 `TurnstileChallenge` Managed-mode contract into only these public flows:

- Contact form, action `contact`
- Guest order lookup, action `guest_order_lookup`

Newsletter and customer login/register remain outside this task. Cart, shipping, checkout, authenticated account mutations, merchant routes, and webhooks are unchanged.

## Takeover note

This task was resumed from an interrupted subagent with uncommitted Contact/Guest changes, tests, and a `nuxt.config.ts` change already present. The existing work was retained where valid. The first executable focused run reported 26 passing tests and two failures:

- Contact's optional token behavior had been coupled to the provider flag, breaking the existing non-empty token payload contract.
- Guest lookup incremented its challenge reset counter while the user entered credentials before any token existed, then incremented it again on submission.

The contact payload now includes `captchaToken` only when a non-empty token exists, while the provider flag independently controls whether submission requires one. Guest lookup now resets the widget on credential changes only when it is invalidating an existing token; every submitted attempt still consumes and resets its token.

## Implemented contract

- Provider `turnstile` renders the Managed widget with the Task 4 action and `turnstileManagedSiteKey`.
- Contact and guest submit controls remain unavailable until Managed verification emits a token, with an additional submit-handler guard.
- Contact resets its token and widget in `finally`, covering request success and failure.
- Guest lookup consumes and resets its token as soon as an attempt is emitted, so a failed or successful attempt cannot reuse it.
- Provider `none` renders no widget and preserves the existing submission flow.
- Contact and guest API clients send the token only in the POST body. They do not add it to URLs, storage, cookies, or analytics.
- Existing loading, validation, retryable errors, `aria-live`/`aria-busy`, field error descriptions, and labels are preserved. Guest inputs use explicit nested labels to satisfy the repository accessibility lint rule.

## Runtime configuration

Task 4 established the server provider names `contactCaptchaProvider` and `guestOrderCaptchaProvider`, backed by:

```dotenv
NUXT_CONTACT_CAPTCHA_PROVIDER=none
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=none
```

The client must know whether to render a Managed widget, so `nuxt.config.ts` mirrors those same values into `runtimeConfig.public.contactCaptchaProvider` and `runtimeConfig.public.guestOrderCaptchaProvider`. This deliberately retains the Task 4 environment-variable names instead of introducing competing `NUXT_PUBLIC_*_CAPTCHA_PROVIDER` names. A configuration test covers the private/public alignment. The Managed site key remains `runtimeConfig.public.turnstileManagedSiteKey`; secrets remain server-only.

## Verification evidence

Run from `.worktrees/security-hardening` on 2026-09-17:

- Takeover focused run: 6 files, 28 tests; 26 passed and 2 failed for the two issues described above.
- Corrected focused run: 7 files, 43 tests passed.
- Guest retry regression after the final component/test adjustment: 1 file, 5 tests passed.
- Final focused Contact/Guest, Task 5 component/service, API route, and runtime-config run: 11 files and 96 tests passed.
- Final `pnpm typecheck`: passed.
- Final targeted ESLint over all Task 6A source and test files: passed with no output.
- Final `git diff --check`: passed.
- `pnpm test`: 257 files and 1,673 tests passed.

## Remaining risk

Automated tests use component doubles and local request interception. A deployed environment still needs a browser smoke test with the real Cloudflare Managed site key, matching server secret, exact hostname allowlist, and provider flags enabled. Provider flags continue to default to `none`, and no production credentials are included here.
