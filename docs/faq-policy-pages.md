# FAQ and Policy Pages

FAQ and the four primary policy routes now load Shopify content and keep the existing Nuxt layout. Backend content definitions, authoring, error states, locale handling and cache behavior are documented in [Shopify support content](shopify-support-content.md).

| Route | Source |
|---|---|
| `/faq` | `faq_category` and `faq_item` Metaobjects |
| `/policies/shipping` | Shopify shipping policy |
| `/policies/returns` | Shopify refund policy |
| `/policies/privacy` | Shopify privacy policy |
| `/policies/terms` | Shopify terms of service |

FAQ retains category anchors and accordion questions. Policy pages retain breadcrumbs, title, sticky contents navigation and the customer-care callout. Sanitized policy HTML receives the project's typography and layout; existing in-body anchor links are preserved through ID remapping.

Missing content displays an updating message. Request failures display an error with retry. These routes no longer import placeholder copy from `data/support.ts`; that file remains as legacy static content for any other consumers. Stable content interfaces are in `types/support.ts`.

Run `pnpm test`, `pnpm typecheck` and `pnpm build:dev` for verification. Read-only browser checks are available through `python scripts/support-browser-check.py --base http://localhost:3001`.
