# FAQ and Policy Pages

The FAQ and policy routes are static content pages for the Phase 1 storefront. They use original OZERO placeholder copy modeled after common DTC help-center structure, with a North America-first policy stance. Operations and legal teams should replace the copy before final launch.

## Routes

| Route | Purpose |
|---|---|
| `/faq` | Categorized FAQ page with anchor navigation and accordion answers |
| `/policies/shipping` | Shipping policy |
| `/policies/returns` | Return, refund, and cancellation policy |
| `/policies/privacy` | Privacy policy |
| `/policies/cookies` | Cookie policy and storage inventory |
| `/policies/accessibility` | Accessibility statement |
| `/policies/terms` | Terms of service |

## Content Source

All FAQ and policy content lives in `data/support.ts`.

- `faqCategories` defines FAQ groups, anchor slugs, questions, and answers.
- `policyPages` defines each policy page title, summary, update date, SEO copy, section anchors, paragraphs, bullet lists, and optional table rows.
- Cookie and accessibility compliance controls are documented in [`privacy-consent-compliance.md`](privacy-consent-compliance.md).
- Page components import this data directly; no backend API or CMS provider is involved.

This keeps copy replacement simple: update `data/support.ts`, then run the normal verification commands.

## Page Structure

`/faq` includes:

- Help-center hero copy.
- Quick action links to order status, return policy, and contact support.
- Category anchor navigation.
- `UAccordion` question groups.
- `FAQPage` JSON-LD plus breadcrumb JSON-LD.
- Explicit SEO title, description, and canonical link.

Policy routes share `components/ui/PolicyPage.vue`, which renders:

- Breadcrumb.
- Policy title, description, and last-updated date.
- Sticky table of contents on desktop.
- Anchor sections with paragraph, bullet-list, and optional table support.
- Contact support callout.
- Explicit SEO title, description, and canonical link per route.

## Verification

Run focused schema tests after changing FAQ structured data:

```bash
pnpm test test/unit/utils/schema.test.ts
```

Run the build-level gate before merging policy or FAQ page changes:

```bash
pnpm build:dev
```
