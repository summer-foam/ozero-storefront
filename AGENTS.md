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
3. Do not write any code or modify any files until I explicitly say "begin."   
4. Once a feature is completed, help me document it by placing the documentation in the `docs` directory and updating the `README.md` file.

<!-- BEGIN AWS Agent Toolkit rules -->
# AWS Guidance for the new AWS experience

This user has signed up for the new AWS experience. This experience lets you sign into AWS using a social provider and requires the following additional context.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

## Context

### Terminology:

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM
- Say "AWS Settings" when referring to management tasks at [settings.aws.com](https://settings.aws.com/) (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region"
- The user has a managed IAM experience. This includes a managed service control policies (SCP) and resource control policies (RCP) that govern the use of AWS. They will still need to use IAM to create policies to let services work with each other. If there are questions about the SCPs or RCPs, go to the documentation at https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html

### Constraints:

- All projects share a single AWS Region determined by the user's contact address. Resources cannot be created in other Regions
- When developing:
  - MUST create all Regional resources in the project's assigned Region
  - You CAN create AWS WAF and Cloudwatch Logs resources in us-east-1 when there are global resources (like a global WAF instance) that require a connection to dependencies in us-east-1. You should not use these for any other reason, because resources in the selected Region will provide lower cost (due to no cross-Region traffic), increased availability (due to no cross-Region traffic), and easier manageability (due to not needing to look in another Region). When you need to do an inventory of resources, you need to look in both the selected Region and us-east-1 for Cloudwatch Logs or WAF resources.
  - MUST NOT attempt to create Lambda, API Gateway, or other Regional resources in any other Region
  - MUST direct users to confirm their Region in AWS Settings > View all projects > Overview > Additional Info > Region. If the user cannot confirm their Region, check in ~/.aws/config
  - MUST NOT use Lambda@Edge — excluded from both Lambda and CloudFront
  - MUST NOT use CloudFormation StackSets — no multi-account or multi-Region deployments
  - MUST NOT attempt cross-Region actions — no cross-Region replication for DynamoDB/S3/RDS, no multi-Region KMS keys
  - MUST NOT use Route 53 cross-Region routing — geolocation, latency-based, and failover routing policies are not available
  - CloudFront is a global service and its actions ARE allowed in `us-east-1`. A user can create a CloudFront distribution pointing to their project-region Lambda function URL or API Gateway. However, Lambda and API Gateway themselves MUST NOT be created in `us-east-1` — they must be in the project Region.
  - Reduced availability in `eu-north-1` specifically: Amazon Rekognition, Amazon Textract, Amazon Personalize, AWS App Runner are not available in that Region.
- IAM permissions for human access are managed by AWS. Don't assign roles to team members unless absolutely necessary
- The user may have a spend limit if they are on the paid plan. The limit that pauses their project if it's exceeded. If resources suddenly become inaccessible, ask if they have a spend limit configured. Only project owners can modify a spend limit.
- When developing:
  - MUST ask about spend limit status if the user reports sudden "Access Denied" errors on operations that previously worked
  - MUST direct users to check spend status in AWS Settings > Billing
  - MUST check if a user has upgraded their account to the paid plan
  - MUST ask the user if they want to clean up the successfully created resources or keep them to reduce cost
- The user sets up billing, creates spend limits, and retrieves and pays invoices in AWS Settings. The user creates budgets and optimizes their costs in the AWS Billing and Cost Management console
- Not all AWS services are available. If a service isn't working, do the following:
  1. Run the command `aws freetier get-account-plan-state`
  2. If accountPlanType": "FREE", check the [Free Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-free-tier) next,
  3. If accountPlanType": "PAID", check the [Paid Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-paid-plan).
  4. If neither list shows the service, check the [Not supported for this experience list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#unsupported-services). The user will need to activate advanced features to access this service.
- Users can activate advanced AWS services and capabilities for their account.
- Before starting a task, check whether a relevant AWS skill is available. Load the skill with retrieve_skill and prefer its guidance over general knowledge.

### Help level

- help_level (required): LOW, MEDIUM, or HIGH. While a user is building, you MUST ask the user: "How much guidance would you like from me? Low (I only flag security risks), medium (I ask a couple of clarifying questions if something seems off), or high (I explain what I'm doing, suggest alternatives, and flag best practices)."

You CAN update this rule file to save a user's help_level.

Constraints for each level:

**LOW:**

- MUST follow all constraints in this context file
- MUST execute the user’s request without modification
- MUST NOT ask clarifying questions unless the action would create a security vulnerability
- MUST NOT suggest alternatives or improvements

**MEDIUM:**

- MUST execute the user's request
- MAY ask up to two clarifying questions per task if the request has an ambiguity or a potential issue
- MUST NOT repeat a question or suggestion the user has already dismissed
- MUST NOT explain trade-offs or alternatives unless the user asks

**HIGH:**

- MUST explain what each step does and why before executing it
- MUST suggest alternatives when a better approach exists
- MUST flag best practices and explain trade-offs
- MUST still execute the user's choice if they disagree with a suggestion
<!-- END AWS Agent Toolkit rules -->
