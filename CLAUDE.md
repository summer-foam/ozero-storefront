# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

OZERO overseas DTC storefront built on Nuxt 4. Phase 1 adapts the existing backend API for Home, PLP, PDP, Search, Cart, Checkout, payment result pages, Blog, and policy pages.

## Commands

```bash
pnpm install          # install dependencies
pnpm dev              # dev server with .env.development
pnpm dev:prod         # dev server with .env.production
pnpm build:dev        # build with .env.development (CI verification)
pnpm build            # production build with .env.production
pnpm preview          # preview production build locally
pnpm test             # run unit tests once (vitest)
pnpm test:watch       # run unit tests in watch mode
```

Unit tests (`pnpm test`) cover the pure adapter/util layer; see `docs/testing-roadmap.md`. A Claude Code `PreToolUse` hook (`.claude/hooks/pre-commit-test.mjs`, wired in the gitignored `.claude/settings.local.json`) runs `pnpm test` before any Claude `git commit` and blocks the commit on failure. Build (`pnpm build:dev`) remains the build-level quality gate.

## Environment Variables

Copy `.env.development.example` → `.env.development` before running `pnpm dev`. Key variables:

| Variable | Scope | Purpose |
|---|---|---|
| `NUXT_PUBLIC_API_BASE` | browser + server | public API base URL |
| `NUXT_API_BASE` | server only | private API base URL |
| `NUXT_PUBLIC_SITE_URL` | browser + server | site domain for SEO/canonical |
| `NUXT_DISABLE_REMOTE_FONT_PROVIDERS` | build time | disable Google Fonts metadata fetch (defaults to `true` in non-production to avoid timeout) |

Secrets and payment configs go in `NUXT_API_BASE`-backed server routes, never in `NUXT_PUBLIC_*`.

## Architecture

### Data Flow

```
app/pages → composable → services/api → services/adapters → types → components
```

Pages read route params, configure SEO, call composables. Components receive typed props from the stable `types/` models — never raw backend fields.

### Key Layers

**`services/api/`** — wraps endpoint paths, HTTP methods, query/body params via `createApiClient()` (thin `$fetch.create` wrapper using `config.public.apiBase`).

**`services/adapters/`** — maps backend fields to frontend stable types with defaults. All field name normalization lives here, nowhere else.

**`types/`** — frontend-stable interfaces (`ProductCard`, `ProductDetail`, etc.). Components and pages depend on these, not on backend DTOs. Use `~~/types/...` for imports from root.

**`services/providers/`** — provider interfaces (e.g., `BlogProvider`) for swappable data sources. Blog uses a provider interface now so the Phase 2 backend swap doesn't touch pages.

**`stores/`** — Pinia stores for global state only: `cart.ts` (cart state), `ui.ts` (search open/close), `visitor.ts` (visitor ID).

**`server/api/`** — Nuxt server routes for checkout creation, payment status, and CORS proxy. All private logic goes here.

### Nuxt 4 Directory Layout

The app source is under `app/`. `nuxt.config.ts` registers auto-import paths pointing one level up (`../components`, `../composables`, `../stores`, `../utils`, `../services/api`), so files in those directories are auto-imported without explicit imports in Vue files.

### HTTP Requests

Use Nuxt-native `$fetch`, `useFetch`, or `useAsyncData`. **No axios.** `createApiClient()` in `services/api/client.ts` is the standard wrapper for service-layer calls.

## Conventions

- **No direct backend field access in pages or components.** Always go through adapters.
- **Components don't call APIs.** Data flows down from composables.
- **Global state only in stores.** Page/component-local state stays local.
- Naming: `PascalCase` components, `useXxx.ts` composables, `xxx.adapter.ts` adapters.
- Images: use `<NuxtImg>` from `@nuxt/image`, not plain `<img>`.
- Styles: `@nuxt/ui` first, project components second, global CSS in `app/assets/css/main.css`.
- SEO: core pages need `title`, `description`, `canonical`, Open Graph, and relevant schema (Product, Breadcrumb, Article, FAQ).
- `ogImage` is disabled in `nuxt.config.ts`; re-enable when social share images are needed.

## Backend API Reference

The full endpoint index for the existing ("Tarbo") backend lives in [`docs/API-LLM.md`](docs/API-LLM.md) — each entry links to its Apifox spec. Extracted per-endpoint schemas (method, path, request params, response field tree) for the storefront groups are in [`docs/api-schemas/`](docs/api-schemas/README.md) — **start there** when adding a `services/api/` wrapper or `services/adapters/` mapping. Companion docs: [`docs/api-availability.md`](docs/api-availability.md) (which endpoints are usable/blocked, live-verified) and [`docs/api-integration-guide.md`](docs/api-integration-guide.md) (how to wire an endpoint through the layers — token injection, envelope unwrap, env, guest cart). Wrap and adapt only the storefront-relevant groups below; the large `CMS > …` block is the admin panel and is **out of scope** for this storefront.

> **Schema reliability:** method/path/request params are reliable; most response trees are undocumented in Apifox (marked `_verify in Apifox_`) — confirm against the live API before writing strict adapters. The per-endpoint Bearer flag is an Apifox folder-wide default (even `登录`/`忘记密码` show it) — treat as a hint. Backend quirks to copy verbatim: inconsistent path casing (`/api/Member/...` vs `/api/member/...`), misspelling `Categroy`, guest-cart `visitorsLogo` field, `currency` header on some checkout endpoints. See [`docs/api-schemas/README.md`](docs/api-schemas/README.md).

Storefront-facing groups:

- **首页 Home** — homepage data
- **登录注册 Auth** — login, register, logout, password reset, token verify
- **会员中心 Member Center** — profile, addresses, favorites, browse history, reviews list
- **产品分类 Categories** / **规格 Specs** — category tree, category products, spec sets
- **产品 Products** — PDP detail, hot/new lists, quick-view, product routing, product videos
- **评价 Reviews** — product reviews (list + save)
- **搜索 Search** — product/blog search, search module data
- **购物车 Cart** — add (item/bundle), list, merge guest↔user, delete, count
- **结算 Checkout** — settlement, save customer + address, promo-usage check
- **物流 Shipping** / **公共接口 → 获取手续费** — available shipping methods, processing fee
- **优惠券 Coupons** — redeem, list available, discount amount, my coupons
- **订单 Orders** — create, payment-page data, status, detail, confirm complete, after-sales
- **支付 Payments** — PayPal & Stripe (normal + express); PaySsion is unused
- **博客 Blog** — blog home, detail, ComfortLab blog
- **推广 Promotion** — affiliate links, promo codes, short links
- **活动 Campaigns** — flash sale (闪购), campaign topics (活动专题), limited-time offers (限时活动), surveys (问卷活动)
- **公共接口 Common** — header broadcast, site common data, visitor/behavior logging, payment logs, site comments
- **其它 Misc** — contact message, brand-story/contact/help-center banners; 公式页 formula page

Backend field names from these endpoints must be normalized in `services/adapters/` — never accessed directly in pages or components.

## Interaction Rules   

1. First, summarize in your own words the problem I need to solve and what the deliverable is. Mark any areas where you are unsure but have made assumptions.   
2. Then, ask me questions—no more than 3 most critical ones at a time—until you are 100% certain about the following:    
   - What is the real goal I want to achieve (not just what I literally say)     
   -  What constraints or preferences I haven’t explicitly stated (tech stack, performance requirements, existing code to be compatible with, parts that cannot be changed)     
   - How you plan to implement it—what is the core approach and why you choose this solution   
3. Do not write any code or modify any files until I explicitly say "You may begin."   
4. Once a feature is completed, help me document it by placing the documentation in the `docs` directory and updating the `README.md` file.
