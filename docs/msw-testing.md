> 历史文档：本页描述迁移前的 Tarbo 接入。当前分支已移除 Tarbo runtime 和本地旧账户 API；当前运行边界见 [Tarbo runtime 清理](tarbo-runtime-cleanup.md)。

# Vitest Tarbo API contract testing with MSW

The Vitest suite uses `msw/node` to intercept real `$fetch` calls made by the
service layer. These tests exercise the same URL construction, request hooks,
headers, query/body serialization, response mapping, and error propagation used
against Tarbo in production without contacting a live backend.

This is test-only infrastructure. It does not add a browser service worker,
change `app/app.vue`, replace `services/mocks/`, or intercept Nuxt-local
`server/api/*` routes.

## Files

- `test/msw/constants.ts` defines the test-only API base
  `https://tarbo.test/api`.
- `test/msw/handlers.ts` contains the default successful Tarbo contracts.
- `test/msw/server.ts` creates the shared Node request interceptor.
- `test/msw/setup.ts` starts and resets the server for every Vitest file.
- `test/unit/api/tarbo-client.msw.test.ts` verifies representative service
  requests and failure modes end to end through `$fetch`.

`vitest.config.ts` loads the setup file globally. The server uses
`onUnhandledRequest: 'error'`, so any HTTP request without a registered handler
fails the test instead of reaching a real host. This is the boundary that keeps
new or misspelled endpoints from silently escaping the fixed mock layer.

## What a contract test should verify

Use an exact HTTP method and Tarbo path in the handler. Validate every part of
the request that the backend contract depends on:

- the API base and path;
- method and query parameters;
- required headers such as `Accept`, `Content-Type`, `Authorization`, or
  `currency`;
- the complete meaningful JSON body, including Tarbo's original field casing;
- the service's normalized successful return value;
- relevant HTTP, network, and business-state failures.

For services that can return local fixtures, set `useMock` to `false` in the
test runtime config. Otherwise the request will never reach MSW and the test is
not validating the production request path.

Default handlers should represent stable successful contracts. Override a
handler inside one test with `server.use(...)` for response variants and error
cases; the global `afterEach` restores the defaults automatically.

```ts
server.use(
  http.post(`${TARBO_API_BASE}/account/login`, () => {
    return HttpResponse.json({ message: 'Unavailable' }, { status: 500 })
  }),
)

await expect(login(credentials)).rejects.toMatchObject({ statusCode: 500 })
```

Do not add a catch-all passthrough handler. A request that is intentionally out
of scope should be tested in the appropriate Nuxt server-route or browser test
suite instead.

## Commands

Run only the Tarbo contract suite while developing:

```bash
pnpm test test/unit/api/tarbo-client.msw.test.ts
```

Before merging, run the complete quality gates:

```bash
pnpm test
pnpm typecheck
pnpm lint
pnpm build:dev
```
