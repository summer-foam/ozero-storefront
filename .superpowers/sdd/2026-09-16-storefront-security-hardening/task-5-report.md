# Task 5 implementation report

## Status

Implemented the reusable client-only Cloudflare Turnstile component and its shared script loader. The change is intentionally limited to the Task 5 component, service, and focused tests; no form or API integration from Task 6 was modified.

## Takeover validation

The prior implementer was stopped after staging the five Task 5 files and before committing. During takeover, the staged diff was reviewed in full against `global-constraints.md`, `task-5-brief.md`, and the Task 5 implementation-plan section. The focused tests were rerun before any edits and passed 9/9, so no production-code correction was needed. The implementation was also cross-checked against Cloudflare's current explicit-rendering and widget-lifecycle contract.

The RED evidence below is the prior implementer's recorded pre-implementation run. It was preserved rather than manufacturing a second RED by deleting the already-staged production files. All GREEN and verification results in this report were rerun during takeover on the tree being committed.

## RED evidence

Focused RED command:

```powershell
pnpm test -- test/unit/services/turnstile-client.test.ts test/unit/components/security/TurnstileChallenge.test.ts
```

The valid RED run collected two failing suites and zero tests because both required production modules were absent:

- `Failed to resolve import "~~/services/security/turnstile-client"`
- `Failed to resolve import "~~/components/security/TurnstileChallenge.client.vue"`

An earlier attempt was blocked before collection by the filesystem sandbox while esbuild loaded `vitest.config.ts`; that environment error was discarded and was not treated as RED evidence. The same command was rerun with worktree access to obtain the expected missing-module failures above before any production implementation was added.

## Implementation

- Added a single-flight loader for the exact canonical script URL `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit`.
- Added a client-only Vue component with the required `siteKey`, `action`, `mode`, and optional `resetKey` props.
- Explicitly renders one Cloudflare widget per component instance and retains the returned widget ID per instance.
- Managed mode emits `verified`, `expired`, and `error` lifecycle events without consuming a successful token.
- Invisible mode exposes `execute(): Promise<string>`, requests a new challenge for every call, and resets after successful token delivery.
- Expiry, provider error, and interactive timeout callbacks reject the active Invisible execution and reset the widget.
- Exposes `reset()`, reacts to `resetKey` changes, and rejects an execution interrupted by reset.
- Removes the owned widget and rejects an active execution on unmount.
- Accepts only the public site key. No secret or private runtime configuration was added to props or public config.

## Test coverage

Focused tests cover:

- one canonical explicit-render script insertion for concurrent callers;
- explicit rendering and separate widget IDs for simultaneous footer/popup-style instances;
- Managed verification token emission;
- repeated Invisible execution with distinct returned tokens;
- reset after each successful Invisible use;
- expiry, error, and timeout rejection/reset behavior;
- `resetKey` and exposed `reset()` behavior;
- unmount removal and rejection of pending execution.

Verification results:

```text
Focused tests: 2 files passed, 9 tests passed
Full suite:     256 files passed, 1,653 tests passed
Typecheck:      pnpm typecheck, exit 0
Targeted lint:  component/service/two focused test files, exit 0
Diff check:     git diff --check, exit 0
```

The plan's documented pre-existing Restock timeout did not reproduce in the final full-suite run.

## Fix round 1

Independent review identified that Invisible callbacks were bound to component-global pending state, unsupported clients had no callback contract, the shared script loader could wait forever or attach to a stale script, and callbacks could still emit after teardown.

### Fix-round RED evidence

Focused command:

```powershell
pnpm test -- test/unit/services/turnstile-client.test.ts test/unit/components/security/TurnstileChallenge.test.ts
```

After removing test-harness artifacts, the clean RED run collected 19 tests: 9 failed and 10 passed. The failures demonstrated:

- stale success callbacks resolving a later Invisible execution;
- stale expiry, error, and timeout callbacks rejecting a later execution;
- missing generation-scoped widget replacement and explicit retry/refresh options;
- missing `unsupported-callback` behavior;
- reuse of a pre-existing canonical script with no available client API;
- no bounded timeout or timeout recovery for a stalled script load.

### Fix-round implementation

- Bound every widget callback closure to a monotonically increasing widget generation and require the active pending Invisible execution to carry that same generation.
- Retire and explicitly re-render an Invisible widget before every execution after the first, so callbacks retained by the provider cannot target a later promise.
- Added disposed and generation guards to all success, expiry, provider-error, timeout, and unsupported callbacks.
- Added `unsupported-callback` with a sanitized `TurnstileChallengeError` rejection and error emission.
- Explicitly configured provider retries and expiry/timeout refreshes as `never`; the component owns reset and re-render behavior.
- Added a 15-second script-load bound, removal of stale canonical scripts, single-flight cleanup on every terminal outcome, and successful retry after error or timeout.

### Fix-round verification

```text
Focused tests: 2 files passed, 19 tests passed
Full suite:     256 files passed, 1,663 tests passed
Typecheck:      pnpm typecheck, exit 0
Targeted lint:  component/service/two focused test files, exit 0
Diff check:     git diff --check, exit 0
```

The full suite was run once for this fix round. No Task 6 form or request integration was changed.

## Fix round 2

Review found a synchronous state race in the loader: when `document.head.append(script)` threw inside the Promise executor, `fail()` cleared `loading`, but the outer `loading = new Promise(...)` assignment then stored the rejected Promise after the executor returned. Every later caller received that same rejection instead of starting a fresh insertion.

### Fix-round RED evidence

Focused RED command:

```powershell
pnpm test -- test/unit/services/turnstile-client.test.ts
```

The service suite collected 5 tests: 1 failed and 4 passed. The regression test observed the first insertion rejection, then failed with `expected "append" to be called 2 times, but got 1 times` when the retry reused the cached rejected Promise.

### Fix-round implementation

- Constructed a deferred Promise and assigned it to `loading` before any script lookup, timer setup, or DOM insertion can fail synchronously.
- Moved loader setup outside the Promise executor and return the attempt-local Promise directly.
- Clear shared state only when it still belongs to the same load attempt, preserving single-flight behavior and existing error/timeout recovery.

### Fix-round verification

```text
Focused tests: 2 files passed, 20 tests passed
Typecheck:      pnpm typecheck, exit 0
Targeted lint:  loader and loader test, exit 0
Diff check:     git diff --check, exit 0
Full suite:     skipped for this minimal loader-only fix; fix round 1 passed 1,663 tests
```

No component, form, request, or Task 6 integration behavior changed.

## Changed files

- `components/security/TurnstileChallenge.client.vue`
- `services/security/turnstile-client.ts`
- `test/unit/components/security/TurnstileChallenge.test.ts`
- `test/unit/services/turnstile-client.test.ts`
- `.superpowers/sdd/2026-09-16-storefront-security-hardening/task-5-report.md`

## Residual risks and follow-up

- The Cloudflare browser API is represented by a focused test double; real hostname, widget-mode, CSP, and provider behavior still requires the planned deployment validation with Cloudflare test keys.
- Task 6 must own request integration and call `reset()` or advance `resetKey` after every Managed request attempt, successful or failed. Task 5 deliberately does not modify forms.
- Invisible-mode privacy disclosure and CSP allowlisting remain assigned to later plan tasks.
- The shared loader retries after a script load failure, but network/browser compatibility behavior depends on Cloudflare and should be observed during rollout.
