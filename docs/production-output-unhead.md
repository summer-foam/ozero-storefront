# Production SSR output: Unhead tracing

## Problem

`pnpm build` completed, but the generated Node server returned HTTP 500 when an
SSR page such as `/product/thermal-pro-glove` was requested. The server log
reported:

```text
ERR_MODULE_NOT_FOUND: Cannot find module
.output/server/node_modules/unhead/dist/server.mjs
```

The output contained the `unhead` package and several of its subpath files, but
not `dist/server.mjs`. The generated renderer still imports `unhead/server`, so
the failure appeared only when the renderer was loaded for a request rather
than during compilation.

## Fix

`nuxt.config.ts` explicitly includes the lazy server subpath in Nitro's external
dependency trace:

```ts
nitro: {
  externals: {
    traceInclude: ['unhead/server']
  }
}
```

Nitro now copies `dist/server.mjs` and its transitive imports into the
deployable `.output/server/node_modules/unhead` package. Do not replace this
with a post-build file copy: the server entry imports additional parser and
shared modules that must be traced together.

## Verification

Stop any process currently running `.output/server/index.mjs` before rebuilding.
On Windows, a running server loads native modules from `.output` and can make the
next build fail with `EPERM ... unlink`.

```bash
pnpm build
node .output/server/index.mjs
```

In another terminal, smoke-test both a general SSR route and a PDP:

```bash
curl -I http://localhost:3000/
curl -I http://localhost:3000/product/thermal-pro-glove
```

Both responses must be HTTP 200. The production artifact should also contain:

```text
.output/server/node_modules/unhead/dist/server.mjs
```

Run `pnpm test` after the runtime smoke test for the regular unit regression
gate.
