# Sentry Error and Availability Monitoring Design

**Status:** Approved in conversation on 2026-09-23  
**Sentry organization:** `BML`  
**Sentry project:** `ozero-nuxt`  
**Production site:** `https://ozero.com`  
**Notification channel:** Sentry account email

## Context

OZERO is in trial operation as a Nuxt 4 SSR storefront. Production releases are immutable GHCR images deployed through 1Panel and Docker behind OpenResty. The release process already verifies the container's `/api/health` endpoint and the SSR homepage and rolls back a failed deployment. Those checks cover deployment activation, but they do not provide continuous external availability checks or runtime error visibility after activation.

The storefront handles customer sessions, authentication, profiles, addresses, carts, orders, and checkout. Monitoring must therefore provide useful diagnostic context without collecting customer or payment data.

## Goals

- Capture actionable browser, Vue, SSR, and Nitro errors in `BML/ozero-nuxt`.
- Associate events with the exact production release through the existing `OZERO_RELEASE_ID`.
- Upload private source maps so minified stack traces resolve to repository source.
- Continuously check the production health endpoint, homepage, and one stable product page from outside the deployment host.
- Notify the registered Sentry user by email for actionable errors and downtime.
- Minimize alert noise, data volume, and sensitive-data exposure during trial operation.
- Document configuration, verification, incident triage, and rollback in the repository.

## Non-goals

- Session Replay, Sentry Logs, profiling, full observability, or infrastructure metrics.
- Public status pages, on-call schedules, SMS, Slack, or enterprise messaging integrations.
- Synthetic cart mutations, checkout creation, or real payment probes.
- Self-hosted Sentry, Grafana, Prometheus, or Uptime Kuma.
- Monitoring `ozero.cc` or any non-production domain.
- Replacing the existing deploy-time health checks and rollback behavior.

## Selected Approach

Use Sentry as the single monitoring platform for the trial period:

1. The official Sentry remote MCP connects Codex to Sentry using OAuth.
2. The existing `ozero-nuxt` project receives both browser and server events.
3. The official `@sentry/nuxt` integration instruments the Nuxt application.
4. Sentry Uptime checks the public production endpoints.
5. Sentry Alerts routes actionable issues to the registered account email.

An independent uptime provider can be added after launch if order volume or availability requirements justify eliminating Sentry as a shared failure domain.

## Architecture and Data Flow

```text
Browser/Vue errors -----------+
                              +--> BML/ozero-nuxt --> email alert
Nuxt SSR/Nitro errors --------+

CI production build --> private source-map upload --> Sentry release
Docker runtime ------> OZERO_RELEASE_ID -----------> event release tag

Sentry Uptime -------> https://ozero.com/
                  +--> https://ozero.com/api/health
                  +--> stable https://ozero.com/product/<handle>

Deploy activation ---> local /api/health + SSR homepage ---> rollback on failure
```

Browser and server events remain in one project because they describe one deployable storefront release. Events receive an explicit runtime tag such as `browser` or `server` so they remain filterable without splitting releases or alert configuration across projects.

## MCP Connection and Permissions

Connect the official remote endpoint at `https://mcp.sentry.dev/mcp` through Codex and complete Sentry OAuth in the user's browser.

Permission rollout follows least privilege:

1. Start with Sentry MCP's read-only inspection capability.
2. Verify organization, project, team ownership, current plan capabilities, existing alerts, and existing monitors.
3. Enable project-management/write capability only for the monitor and alert mutations required by this design.
4. Do not create or paste long-lived Sentry API tokens into chat, repository files, command output, or committed configuration.

Use MCP for supported mutations. If the official MCP does not expose a required Uptime or Alert operation, use Sentry's official UI or API only for that operation and record the exception in the implementation handoff.

## Nuxt Integration

The implementation will add the official Nuxt SDK and its module, with separate client and server initialization files following the current SDK documentation.

The integration must:

- enable reporting only when a Sentry DSN is configured;
- set environment to `production` for `ozero.com` deployments;
- derive the release from `OZERO_RELEASE_ID` rather than inventing a second version identifier;
- tag events by runtime and feature where useful;
- preserve existing Nuxt error rendering and business error handling;
- fail open at application runtime if Sentry ingestion is unreachable;
- avoid a permanent public error-generation route.

The DSN is not treated as a secret, but it is still supplied through environment configuration rather than hard-coded. The source-map upload token is a build secret and must never enter the runtime image, Nuxt public runtime configuration, browser bundle, deployment metadata, or repository.

## Source Maps and Releases

Production source maps are generated for upload to Sentry and are not served as public website assets. The build pipeline supplies the Sentry organization, project, release, and upload credential. Uploaded artifacts use the same release value emitted by runtime events.

The implementation must inspect the current GHCR build workflow before deciding the exact secret names and build arguments. It must ensure that:

- source maps are available during the upload step;
- upload happens for the immutable production image release;
- maps are removed from deployable public assets after upload;
- the upload credential does not persist in a Docker layer or final image;
- development builds and unit tests do not send events or require Sentry credentials.

## Event Collection

### Enabled initially

- Unhandled browser and Vue errors: 100%.
- Unhandled SSR and Nitro errors: 100%.
- Selected handled failures that prevent a customer from adding to cart or entering checkout, using safe operation tags only.
- Production performance tracing: 5% initial sample rate.

### Disabled initially

- Session Replay.
- Sentry Logs and console-log forwarding.
- Browser or server profiling.
- User identity attachment.
- Request or form body capture.

Performance sampling can be changed after one week of production data. Replay remains disabled until a separate privacy review and explicit design approval.

## Privacy and Data Scrubbing

`sendDefaultPii` remains disabled and the SDK does not call `setUser`. A shared, testable sanitizer must remove or redact sensitive values before an event leaves the application.

The sanitizer covers at least:

- `Cookie`, `Set-Cookie`, `Authorization`, proxy authorization, and API-token headers;
- request and response bodies, form data, and attachments;
- query strings and fragments from captured URLs;
- email addresses, names, phone numbers, and postal addresses;
- session identifiers, Shopify access tokens, CAPTCHA tokens, and webhook secrets;
- Shopify customer, order, cart, checkout, and address identifiers when they can identify a person or transaction;
- arbitrary error metadata copied from upstream fetch failures.

Safe context includes route templates, HTTP method, sanitized status code, runtime, feature name, operation name, release, browser class, and coarse device information supplied by the SDK without user identity.

The site privacy documentation must be checked for whether operational error monitoring requires a Sentry disclosure. This design does not make a legal determination; it requires documenting the actual technical collection accurately.

## Filtering and Error Semantics

Expected business outcomes must not become Sentry issues. Filter expected validation errors, authentication failures, CAPTCHA failures, not-found responses, user cancellations, aborted requests, browser-extension errors, and other verified harmless noise.

Keep:

- unexpected server 5xx errors;
- upstream Shopify or network failures that break a customer-visible operation;
- unhandled client exceptions;
- release regressions;
- repeated failures at a critical cart or checkout boundary.

Filters must be narrow and covered by tests. Status-code filtering alone must not hide a programming error incorrectly returned as 4xx.

## Uptime Monitors

Create the following production monitors, using the shortest check interval available on the organization's current plan without upgrading the plan:

### Production health

- URL: `https://ozero.com/api/health`
- Method: `GET`
- Assertions: status `200`, JSON content type, and JSONPath `$.status == "ok"`.
- Purpose: validate external routing, TLS, OpenResty, container reachability, and the Nitro liveness route.

### Production homepage

- URL: `https://ozero.com/`
- Method: `GET`
- Assertions: status `200` and HTML content type.
- Purpose: validate the externally served SSR entry page rather than only the liveness route.

### Stable product page

- Candidate URL: `https://ozero.com/product/ozero-thermal-glove`
- Method: `GET`
- Assertions: status `200` and HTML content type.
- Purpose: cover a critical product-rendering path that depends on storefront catalog data.

Before creating the third monitor, verify that the product is intended to remain published. If it is not a stable product, omit this monitor until the user identifies a permanent product handle; do not silently select another product.

Do not probe cart mutations, checkout creation, authentication, account data, or payments during this phase.

## Alerts

Route alerts only to the registered Sentry account email.

Configure:

- uptime incidents after repeated failures rather than one isolated failed probe, when supported by the current plan;
- new production issues;
- production regressions;
- a high-priority error-volume monitor when the same issue exceeds 5 events in 5 minutes.

Uptime recovery should resolve the corresponding issue automatically. Performance alerts are deferred until at least one week of representative data exists, avoiding arbitrary Web Vitals or latency thresholds.

## Failure Behavior

- Sentry ingestion failure must never break browsing, SSR, cart, checkout, or deployment runtime.
- The SDK must use bounded network behavior and must not retry indefinitely.
- Monitoring initialization errors must not expose configuration values to customers.
- Missing monitoring configuration in local development disables monitoring cleanly.
- Production CI must make missing release/source-map configuration visible before deployment; the exact gate will be chosen after inspecting the existing build workflow.
- Uptime monitor failures create Sentry issues and email notifications but do not trigger automated server restarts or rollbacks.

## Verification

Automated verification includes:

- unit tests for scrubbing, URL sanitization, expected-error filtering, and tag construction;
- the existing `pnpm test` suite;
- `pnpm typecheck`;
- `pnpm build:dev`;
- relevant deployment tests if the production build or Docker workflow changes.

End-to-end verification sends one synthetic browser error and one synthetic server error without personal data. The test mechanism must be development-only or temporary and must not leave a callable production test endpoint.

Verify in Sentry that:

- both events land in `BML/ozero-nuxt` with environment `production`;
- events have the correct `OZERO_RELEASE_ID` release and runtime tag;
- stack traces resolve to repository source through uploaded source maps;
- events contain no token, cookie, request body, query value, email, address, or customer/order identifier;
- the registered email receives the intended notification;
- each Uptime monitor passes from the external probe;
- one controlled failure and recovery produces the expected incident lifecycle without affecting customers.

## Documentation

After implementation:

- add `docs/monitoring.md` covering architecture, environment variables, CI secrets, Sentry project, sampling, privacy filters, monitors, alerts, verification, triage, and rollback;
- add a concise Monitoring section to `README.md` linking to that document;
- never include DSNs copied from a private console, auth tokens, customer data, or other secrets in examples.

## Rollout and Rollback

Roll out in this order:

1. Connect and inspect Sentry through MCP.
2. Add SDK configuration with sending disabled by default.
3. Add sanitizer and automated tests.
4. Wire production release and source-map upload.
5. deploy and verify error ingestion;
6. create email alert routing;
7. create Uptime monitors and verify failure/recovery behavior.

Rollback options are independent:

- disable event sending by removing the configured DSN;
- mute or disable Sentry monitors and alerts;
- revert the SDK/module integration if it affects runtime behavior;
- leave the existing `/api/health`, deploy verification, and rollback system unchanged.

## Acceptance Criteria

The feature is complete when:

- the official Sentry MCP connection can inspect the intended organization and project;
- production browser and Nitro test errors arrive with correct environment, release, runtime tags, and readable source locations;
- automated privacy tests pass and inspected events contain no prohibited data;
- the health endpoint and homepage monitors are green, with the product monitor added only if its handle is confirmed stable;
- a controlled alert test reaches the Sentry account email and recovers correctly;
- all required repository tests and builds pass;
- `docs/monitoring.md` and `README.md` describe the final, verified setup.
