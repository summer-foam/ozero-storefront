# Shopify Transactional Emails Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build, validate, document, and deploy a complete OZERO-branded English source set for all 46 in-scope Shopify customer transactional notification templates exposed by `ozero-store.myshopify.com`.

**Architecture:** Preserve the currently deployed Shopify subject and HTML/Liquid for each notification as the business-logic baseline, then maintain one standalone branded subject/body pair and one safe static preview per included notification under `shopify/notifications/`. A dependency-free Node validator enforces inventory, file, safety, design-token, and required-Liquid-marker contracts; Shopify Admin Preview remains the rendering authority and deployment surface because Shopify CLI does not expose notification-template writes.

**Tech Stack:** Shopify Admin customer notifications, Shopify CLI, Shopify notification Liquid, HTML email table layouts, CSS inlining, Node.js ESM, Vitest, JSON, Nuxt repository documentation.

**Spec:** `docs/superpowers/specs/2026-09-23-shopify-transactional-email-design.md`

## Global Constraints

- Scope is all 46 editable customer-facing English transactional notifications visible in the target store on 2026-09-23.
- Exclude staff notifications, SMS, Shop app notifications, Shopify Messaging/marketing content, `customer_marketing_confirmation`, third-party-owned emails, and the uneditable Customer Accounts verification-code email.
- Preserve the current Shopify template's applicable financial, fulfillment, pickup, delivery, return, exchange, bundle, gift-card, store-credit, payment-term, address, tracking, and custom-message Liquid branches.
- Do not add recommendations, coupon codes, promotional banners, cross-sells, JavaScript, external stylesheets, theme snippets, or production dependencies.
- Every deployable `body.liquid` is a complete standalone HTML document.
- Use `#f4f3ef` canvas, `#ffffff` surface, `#20231e` primary text/action, `#68715f` secondary text, `#e8e8e2` dividers, and `#ff6900` for small accents only.
- Use an Arial/Helvetica/system sans-serif stack; do not require MiSans or another network font.
- Keep preview fixtures fictional and commit no real customer or order data.
- Deploy only through Shopify Admin after local validation and Admin Preview; do not claim a CLI upload path exists.
- Before the first Admin save and before sending test emails, obtain action-time user confirmation describing the exact store and effect.
- Modify only notification-related files, `package.json`, the implementation document, and the relevant README section; preserve unrelated workspace changes.

## Review Focus

- A missing order-status, tracking, refund, or payment marker must fail local validation before a template reaches Shopify Admin; Task 1 tests exact marker loss and Tasks 3-9 assign markers per slug.
- A malicious or mistaken inventory path that escapes `shopify/notifications/` must fail closed; Task 1 tests `../` path traversal and absolute paths.
- Long product names, variants, addresses, and totals must wrap without horizontal overflow at 320 px; Task 10 renders and checks the longest fixtures at 320 px and 600 px.
- Shopify inventory drift must be visible rather than silently ignored; Task 2 records all 47 Admin entries, marks 46 included and one marketing exclusion, and Task 11 compares the live list before deployment.
- Customized templates must not silently fall behind future Shopify default changes; Task 2 stores SHA-256 backup hashes and Task 12 documents the comparison and rollback process.

---

### Task 1: Notification Repository Contract and Validator

**Files:**
- Create: `scripts/shopify-notifications/core.mjs`
- Create: `scripts/shopify-notifications/validate.mjs`
- Create: `test/unit/scripts/shopify-notifications.test.ts`
- Modify: `package.json`

**Interfaces:**
- Consumes: repository root and `shopify/notifications/inventory.json` when present.
- Produces: `validateNotificationRepository(root, { phase }) -> { errors: string[], warnings: string[], checked: number }`, `validateInventory(inventory) -> string[]`, `validateTemplate(entry, subject, body) -> string[]`, and CLI command `pnpm shopify:notifications:check --phase=<backup|source|deploy>`.

- [ ] **Step 1: Write failing validator tests**

Create Vitest cases that build temporary notification repositories and pin these behaviors:

```ts
import { describe, expect, it } from 'vitest'
import {
  validateInventory,
  validateNotificationRepository,
  validateTemplate,
} from '../../../scripts/shopify-notifications/core.mjs'

describe('Shopify notification repository validation', () => {
  it('rejects duplicate slugs and paths outside the notification root', () => {
    const errors = validateInventory({
      store: 'ozero-store.myshopify.com',
      notifications: [
        { slug: 'order_confirmation', included: true, subjectPath: '../subject.liquid', bodyPath: 'templates/order_confirmation/body.liquid' },
        { slug: 'order_confirmation', included: true, subjectPath: 'templates/order_confirmation/subject.liquid', bodyPath: 'templates/order_confirmation/body.liquid' },
      ],
      exceptions: [],
    })
    expect(errors.join('\n')).toContain('duplicate slug: order_confirmation')
    expect(errors.join('\n')).toContain('path escapes notification root')
  })

  it('rejects scripts, external stylesheets, theme includes, and missing markers', () => {
    const errors = validateTemplate(
      { slug: 'shipping_update', requiredMarkers: ['order_status_url', 'fulfillment.tracking_numbers'] },
      'Shipping update for {{ order_name }}',
      '<html><head><link rel="stylesheet" href="https://bad.test/x.css"></head><body><script>x()</script>{% render "card" %}{{ order_status_url }}</body></html>',
    )
    expect(errors).toEqual(expect.arrayContaining([
      expect.stringContaining('external stylesheet'),
      expect.stringContaining('script'),
      expect.stringContaining('theme include/render'),
      expect.stringContaining('fulfillment.tracking_numbers'),
    ]))
  })

  it('requires the approved design tokens and a complete responsive document', () => {
    const errors = validateTemplate(
      { slug: 'order_confirmation', requiredMarkers: ['order_status_url'] },
      'Order {{ order_name }} confirmed',
      '<html><head></head><body>{{ order_status_url }}</body></html>',
    )
    expect(errors.join('\n')).toContain('viewport meta')
    expect(errors.join('\n')).toContain('#f4f3ef')
    expect(errors.join('\n')).toContain('#20231e')
  })
})
```

- [ ] **Step 2: Run the focused test and verify failure**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: FAIL because `scripts/shopify-notifications/core.mjs` does not exist.

- [ ] **Step 3: Implement the validator core**

Implement exact phase semantics:

```js
export const PHASES = new Set(['backup', 'source', 'deploy'])
export const PREVIEW_STATUSES = new Set(['not_started', 'passed', 'failed', 'not_applicable'])
export const DEPLOY_STATUSES = new Set(['not_started', 'deployed', 'rolled_back', 'blocked'])
export const REQUIRED_COLORS = ['#f4f3ef', '#ffffff', '#20231e', '#68715f', '#e8e8e2', '#ff6900']

export function validateInventory(inventory) {
  const errors = []
  if (inventory?.store !== 'ozero-store.myshopify.com') errors.push('store must be ozero-store.myshopify.com')
  if (!Array.isArray(inventory?.notifications)) errors.push('notifications must be an array')
  const seen = new Set()
  for (const entry of inventory?.notifications ?? []) {
    if (seen.has(entry.slug)) errors.push(`duplicate slug: ${entry.slug}`)
    seen.add(entry.slug)
    for (const key of ['subjectPath', 'bodyPath', 'backupSubjectPath', 'backupBodyPath']) {
      const value = entry[key]
      if (value && (value.includes('..') || value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value))) {
        errors.push(`${entry.slug} ${key}: path escapes notification root`)
      }
    }
  }
  return errors
}
```

`validateTemplate` must require `<!doctype html>`, `<html`, charset, viewport meta, `<style`, all six approved colors, `shop.email_logo_url`, an OZERO text fallback, a hidden preheader, a table with `role="presentation"`, and every entry-specific `requiredMarkers` item. Reject `<script`, event-handler attributes, `<link rel="stylesheet"`, `{% include`, `{% render`, `asset_url`, `javascript:`, and non-HTTPS external image sources.

`validateNotificationRepository` must resolve every declared path against the notification root, verify the resolved path stays inside it, require backup files during `backup`, require source and preview files during `source`, and additionally require `adminPreviewStatus: "passed"` for included templates during `deploy`.

- [ ] **Step 4: Add the CLI wrapper and package script**

`scripts/shopify-notifications/validate.mjs` must parse only `--phase=backup`, `--phase=source`, or `--phase=deploy`, print one error per line, and set `process.exitCode = 1` on any error.

Add to `package.json`:

```json
"shopify:notifications:check": "node scripts/shopify-notifications/validate.mjs"
```

- [ ] **Step 5: Run focused and full tests**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

Run: `pnpm test`

Expected: all tests pass.

- [ ] **Step 6: Commit the contract**

```bash
git add package.json scripts/shopify-notifications/core.mjs scripts/shopify-notifications/validate.mjs test/unit/scripts/shopify-notifications.test.ts
git commit -m "test: add Shopify notification contract"
```

### Task 2: Live Inventory and Immutable Source Backups

**Files:**
- Create: `shopify/notifications/inventory.json`
- Create: `shopify/notifications/backups/2026-09-23/<slug>/subject.liquid` for each included slug
- Create: `shopify/notifications/backups/2026-09-23/<slug>/body.liquid` for each included slug
- Create: `shopify/notifications/README.md`

**Interfaces:**
- Consumes: Task 1 validator and the live Shopify Admin customer-notification page.
- Produces: a 47-entry live inventory with 46 included transactional entries, one marketing exclusion, SHA-256 hashes for every captured subject/body backup, and three platform exceptions.

- [ ] **Step 1: Confirm Shopify CLI and target-store context**

Run the attribution-prefixed equivalents of these clean user-facing commands:

```bash
shopify version
shopify commands
shopify help store
```

If `shopify` is missing, stop and request approval to install the current official CLI globally; do not use an unreviewed third-party package. Record the version in `shopify/notifications/README.md`.

- [ ] **Step 2: Re-read the live customer notification list**

Open `https://admin.shopify.com/store/ozero-store/settings/notifications/customer` and confirm these groups and slugs still exist:

```text
orderprocessing: order_confirmation, draft_order_invoice, shipping_confirmation
pickup: ready_for_pickup, pickup_receipt
delivery: local_out_for_delivery, local_delivered, local_missed_delivery
giftcard: gift_card_notification, gift_card_confirmation
store_credit: store_credit_issued
orderexception: order_invoice, order_edited, order_cancelled, order_payment_receipt, refund_notification, abandoned_checkout_notification, order_link
payments: failed_payment_processing, pending_payment_failure, pending_payment_success, payment_reminder
pos: buy_online, pos_send_cart, store_receipt, pos_exchange_v2_receipt, return_receipt
shippingupdated: shipping_update, shipment_out_for_delivery, shipment_delivered
returns: return_created, return_label_notification, return_approved, return_declined, change_requested, requested_edit_declined
accounts: customer_account_activate, customer_account_welcome, customer_account_reset, customer_add_payment_method, customer_update_payment_method, customer_restore_payment_method, company_contact_welcome_email, company_location_update_payment_method, contact_buyer, customer_email_address_changed_confirmation
marketing exclusion: customer_marketing_confirmation
```

If a slug was added or removed, update the inventory to match the live page and record the drift in `shopify/notifications/README.md`; do not silently omit the difference.

- [ ] **Step 3: Capture each included template without changing Admin state**

For each of the 46 included slugs, open its Preview/Edit code screen, copy the current subject and complete body into the dated backup paths, then navigate away without saving. Do not copy test-order values rendered in Preview. Preserve byte-for-byte Liquid source aside from repository line-ending normalization.

- [ ] **Step 4: Populate the inventory**

Use this concrete entry shape for every included notification:

```json
{
  "slug": "order_confirmation",
  "displayName": "Order confirmation",
  "group": "orderprocessing",
  "included": true,
  "subjectPath": "templates/order_confirmation/subject.liquid",
  "bodyPath": "templates/order_confirmation/body.liquid",
  "previewPath": "previews/order_confirmation.html",
  "backupSubjectPath": "backups/2026-09-23/order_confirmation/subject.liquid",
  "backupBodyPath": "backups/2026-09-23/order_confirmation/body.liquid",
  "backupSubjectSha256": "<64 lowercase hexadecimal characters computed from the captured file>",
  "backupBodySha256": "<64 lowercase hexadecimal characters computed from the captured file>",
  "requiredMarkers": ["order_status_url", "line_items", "subtotal_price", "total_price"],
  "adminPreviewStatus": "not_started",
  "testEmailStatus": "not_started",
  "deployStatus": "not_started"
}
```

The implementation must replace the documented hash shape with computed values before committing. Add an excluded `customer_marketing_confirmation` entry with `included: false`, null source/backup paths, and reason `marketing double opt-in`. Add exceptions for Customer Accounts verification code, Shop app notifications, and third-party-owned notifications.

- [ ] **Step 5: Validate backups and privacy**

Run: `pnpm shopify:notifications:check --phase=backup`

Expected: 46 included entries checked, zero errors.

Search only the new backup tree for the logged-in admin email address and for values rendered from live customers/orders. Expected: no matches; template variables such as `{{ email }}` are allowed.

- [ ] **Step 6: Commit the inventory and backups**

```bash
git add shopify/notifications/inventory.json shopify/notifications/backups/2026-09-23 shopify/notifications/README.md
git commit -m "chore: archive Shopify notification sources"
```

### Task 3: OZERO Reference Template and Preview Contract

**Files:**
- Create: `shopify/notifications/templates/order_confirmation/subject.liquid`
- Create: `shopify/notifications/templates/order_confirmation/body.liquid`
- Create: `shopify/notifications/previews/order_confirmation.html`
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: `backups/2026-09-23/order_confirmation/*` and Shopify's notification-variable documentation.
- Produces: the `OZERO_EMAIL_SHELL_V1` structure used explicitly by every later template: hidden preheader, logo/text fallback, eyebrow, title, body, primary action, detail sections, support link, and restrained footer.

- [ ] **Step 1: Search Shopify's current notification documentation before writing Liquid**

Use the Shopify Liquid skill's official search script with the query `notification order confirmation line items discounts duties taxes bundles order status url`. Review the returned primary documentation for every object or filter used by the current backup.

- [ ] **Step 2: Extend tests for the reference shell**

Add assertions that the order-confirmation source contains all approved colors, `shop.email_logo_url`, fallback text `OZERO`, `order_status_url`, line-item iteration, duties/tax/discount branches found in the backup, `@media only screen and (max-width: 620px)`, and no promotional phrases `recommended for you`, `coupon code`, or `you may also like`.

- [ ] **Step 3: Run the focused test and verify failure**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: FAIL because the reference source does not exist.

- [ ] **Step 4: Build the standalone reference source**

Use this outer structure while moving the backup's existing financial and line-item blocks into the matching content sections without simplifying their Liquid:

```liquid
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Order {{ order_name }} confirmed</title>
  <style>
    body { margin: 0; background: #f4f3ef; color: #20231e; font-family: Arial, Helvetica, sans-serif; }
    .email-shell { width: 100%; background: #f4f3ef; }
    .email-card { width: 100%; max-width: 600px; background: #ffffff; }
    .email-copy { color: #68715f; line-height: 1.65; }
    .email-divider { border-top: 1px solid #e8e8e2; }
    .email-accent { color: #ff6900; }
    .email-button { display: inline-block; background: #20231e; color: #ffffff !important; padding: 15px 24px; text-decoration: none; text-transform: uppercase; letter-spacing: .12em; }
    @media only screen and (max-width: 620px) { .email-pad { padding-left: 20px !important; padding-right: 20px !important; } .email-button { display: block !important; text-align: center !important; } }
  </style>
</head>
<body>
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">Your OZERO order {{ order_name }} is confirmed.</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-shell">
    <tr><td align="center" style="padding:32px 12px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" class="email-card">
        <tr><td class="email-pad" style="padding:36px 32px 20px">
          {% if shop.email_logo_url %}<img src="{{ shop.email_logo_url }}" alt="{{ shop.name }}" width="{{ shop.email_logo_width }}">{% else %}<strong style="letter-spacing:.24em">OZERO</strong>{% endif %}
        </td></tr>
        <!-- event heading, preserved Shopify detail blocks, action, support, and footer follow -->
      </table>
    </td></tr>
  </table>
</body>
</html>
```

The implementation must replace the explanatory HTML comment with the actual approved sections and keep the deployed artifact comment-free. Use the current backup as the authoritative source for all monetary and conditional blocks.

- [ ] **Step 5: Create the safe static preview**

Create `previews/order_confirmation.html` with fictional customer `Alex Morgan`, order `#1042`, two fictional glove products, a long variant name, a two-line US address, discount, shipping, tax, and total. The preview must contain no Liquid tags and no real store/customer identifiers beyond public OZERO branding.

- [ ] **Step 6: Validate the reference**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: only entries not yet implemented are reported as incomplete; `order_confirmation` has no template-level errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

- [ ] **Step 7: Commit the reference**

```bash
git add shopify/notifications/templates/order_confirmation shopify/notifications/previews/order_confirmation.html shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO order confirmation email"
```

### Task 4: Remaining Order Processing and Shipping Status Templates

**Files:**
- Create: `shopify/notifications/templates/<slug>/{subject.liquid,body.liquid}` for `draft_order_invoice`, `shipping_confirmation`, `shipping_update`, `shipment_out_for_delivery`, `shipment_delivered`
- Create: `shopify/notifications/previews/<slug>.html` for the same five slugs
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: each same-slug backup and the `OZERO_EMAIL_SHELL_V1` contract from Task 3.
- Produces: five complete standalone order/shipping sources and previews.

- [ ] **Step 1: Search current Shopify docs**

Search the official Liquid documentation for `draft order invoice payment terms fulfillment tracking numbers estimated delivery order status url` before editing these files.

- [ ] **Step 2: Add batch-specific failing tests**

Require these markers by slug and assert each file contains its event-specific headline/preheader and the full visual-token set:

```ts
const shippingMarkers = {
  draft_order_invoice: ['invoice_url', 'payment_terms'],
  shipping_confirmation: ['fulfillment', 'tracking_url', 'order_status_url'],
  shipping_update: ['fulfillment.tracking_numbers', 'order_status_url'],
  shipment_out_for_delivery: ['order_status_url', 'fulfillment'],
  shipment_delivered: ['order_status_url', 'fulfillment'],
}
```

Use a marker only when it exists in the captured same-slug backup; if Shopify uses an equivalent current variable, record that exact variable in `requiredMarkers` and the test.

- [ ] **Step 3: Run the focused test and verify failure**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: FAIL for missing batch files.

- [ ] **Step 4: Author all five subjects, bodies, and previews**

Preserve every Liquid branch from each backup and apply the approved shell. Use a single primary action per event: pay/view invoice, view order, or track/view shipment. The shipping emails must retain multiple-tracking-number behavior when present in the backup.

- [ ] **Step 5: Validate and commit**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: the six completed order/shipping entries have no template-level errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

```bash
git add shopify/notifications/templates shopify/notifications/previews shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO order and shipping emails"
```

### Task 5: Pickup, Local Delivery, Gift Card, and Store Credit Templates

**Files:**
- Create template and preview pairs for `ready_for_pickup`, `pickup_receipt`, `local_out_for_delivery`, `local_delivered`, `local_missed_delivery`, `gift_card_notification`, `gift_card_confirmation`, `store_credit_issued`
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: eight same-slug backups and `OZERO_EMAIL_SHELL_V1`.
- Produces: eight standalone sources and safe previews.

- [ ] **Step 1: Search current Shopify docs**

Search official docs for `local pickup local delivery gift card recipient store credit notification Liquid variables`.

- [ ] **Step 2: Add failing marker tests**

Pin backup-derived markers for pickup instructions/location, local-delivery state, gift-card URL/code/value/recipient, and issued-store-credit amount/balance. The gift-card preview must use a clearly fictional code `OZERO-PREVIEW-1042` and must not resemble a production credential.

- [ ] **Step 3: Verify tests fail, then author the batch**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected before implementation: FAIL for missing batch files.

Author all subjects, standalone bodies, and static previews. Pickup and delivery actions must lead only to the order-status or location/directions URL provided by the backup. Gift-card and store-credit emails must state value accurately and avoid promotional copy.

- [ ] **Step 4: Validate and commit**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: all 14 completed entries have no template-level errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

```bash
git add shopify/notifications/templates shopify/notifications/previews shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO delivery and value emails"
```

### Task 6: Order Exceptions and Payment Templates

**Files:**
- Create template and preview pairs for `order_invoice`, `order_edited`, `order_cancelled`, `order_payment_receipt`, `refund_notification`, `abandoned_checkout_notification`, `order_link`, `failed_payment_processing`, `pending_payment_failure`, `pending_payment_success`, `payment_reminder`
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: eleven same-slug backups and `OZERO_EMAIL_SHELL_V1`.
- Produces: eleven standalone financial/order-state sources and previews.

- [ ] **Step 1: Search current Shopify docs**

Search official docs for `order invoice edited cancelled payment receipt refund pending payment failure payment reminder abandoned checkout notification variables duties Shop Cash`.

- [ ] **Step 2: Add failing financial-integrity tests**

For each slug, assert retention of every backup marker among `payment_terms`, `total_outstanding`, `refund_line_items`, `refund_transactions`, `current_total_duties`, `tax_lines`, `discount_applications`, `checkout_url`, and `order_status_url`. Add a fixture test proving zero-value optional amounts do not remove the final total row.

- [ ] **Step 3: Verify tests fail, then author the batch**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected before implementation: FAIL for missing batch files.

Author all subjects, bodies, and previews from their backups. `abandoned_checkout_notification` must be strictly recovery-oriented: one return-to-checkout action, no coupon, urgency manipulation, product recommendation, or promotional banner.

- [ ] **Step 4: Validate and commit**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: all 25 completed entries have no template-level errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

```bash
git add shopify/notifications/templates shopify/notifications/previews shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO payment and order state emails"
```

### Task 7: Return and Cancellation Request Templates

**Files:**
- Create template and preview pairs for `return_created`, `return_label_notification`, `return_approved`, `return_declined`, `change_requested`, `requested_edit_declined`
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: six same-slug backups and `OZERO_EMAIL_SHELL_V1`.
- Produces: six standalone return/cancellation sources and previews.

- [ ] **Step 1: Search current Shopify docs**

Search official docs for `return created return label return request approved declined cancellation request notification Liquid`.

- [ ] **Step 2: Add failing return-state tests**

Require backup-derived label URL, tracking, return-line-item, request-status, and order-status markers. Assert that approved, declined, received, and cancellation-declined templates use distinct headings and do not imply a refund has occurred unless the backup exposes a completed refund.

- [ ] **Step 3: Verify tests fail, then author the batch**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected before implementation: FAIL for missing batch files.

Author six subjects, bodies, and previews with neutral, precise outcome wording. Keep all return-label and instruction blocks from the backups.

- [ ] **Step 4: Validate and commit**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: all 31 completed entries have no template-level errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

```bash
git add shopify/notifications/templates shopify/notifications/previews shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO return request emails"
```

### Task 8: POS Templates

**Files:**
- Create template and preview pairs for `buy_online`, `pos_send_cart`, `store_receipt`, `pos_exchange_v2_receipt`, `return_receipt`
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: five same-slug backups and `OZERO_EMAIL_SHELL_V1`.
- Produces: five standalone POS-related sources and previews even though the current headless storefront does not operate a documented POS flow.

- [ ] **Step 1: Search current Shopify docs**

Search official docs for `POS email cart receipt exchange return receipt notification Liquid variables`.

- [ ] **Step 2: Add failing receipt tests**

Require backup-derived cart/checkout URL, receipt line items, tender/payment, exchange, return, tax, and total markers. Assert the receipt previews contain at least two line items and a tender summary.

- [ ] **Step 3: Verify tests fail, then author the batch**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected before implementation: FAIL for missing batch files.

Author five subjects, bodies, and previews without assuming an online shipping address. Preserve store location and POS transaction branches from the backups.

- [ ] **Step 4: Validate and commit**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: all 36 completed entries have no template-level errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

```bash
git add shopify/notifications/templates shopify/notifications/previews shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO POS notification emails"
```

### Task 9: Legacy Account, Payment-Method, B2B, and Contact Templates

**Files:**
- Create template and preview pairs for `customer_account_activate`, `customer_account_welcome`, `customer_account_reset`, `customer_add_payment_method`, `customer_update_payment_method`, `customer_restore_payment_method`, `company_contact_welcome_email`, `company_location_update_payment_method`, `contact_buyer`, `customer_email_address_changed_confirmation`
- Modify: `shopify/notifications/inventory.json`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`

**Interfaces:**
- Consumes: ten same-slug backups and `OZERO_EMAIL_SHELL_V1`.
- Produces: ten standalone sources/previews plus an explicit distinction between editable legacy/B2B/account notifications and the uneditable new Customer Accounts verification-code email.

- [ ] **Step 1: Search current Shopify docs**

Search official docs for `customer account activate welcome reset payment method B2B contact buyer email changed notification Liquid variables`.

- [ ] **Step 2: Add failing security-link tests**

Require each backup-derived activation, reset, payment-method, company-location, contact, or email-change URL marker. Assert that source and preview files never hard-code an authentication token, one-time code, customer email address, or admin address.

- [ ] **Step 3: Verify tests fail, then author the batch**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected before implementation: FAIL for missing batch files.

Author ten subjects, bodies, and previews. Security-sensitive actions must have one clear button, a plain-text fallback link when the backup supplies one, and copy that does not claim the action is complete before the recipient follows the link.

- [ ] **Step 4: Validate the complete 46-template source set**

Run: `pnpm shopify:notifications:check --phase=source`

Expected: `checked 46`, zero errors.

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit the account batch**

```bash
git add shopify/notifications/templates shopify/notifications/previews shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "feat: add OZERO customer account emails"
```

### Task 10: Preview Server and Responsive Visual QA

**Files:**
- Create: `scripts/shopify-notifications/serve-previews.mjs`
- Modify: `test/unit/scripts/shopify-notifications.test.ts`
- Modify: `package.json`
- Modify: `shopify/notifications/inventory.json`

**Interfaces:**
- Consumes: 46 static preview HTML files.
- Produces: dependency-free local server `pnpm shopify:notifications:preview` at `http://127.0.0.1:4317/<slug>.html` and recorded local preview status for all included entries.

- [ ] **Step 1: Write failing server tests**

Test that the request resolver serves only files inside `shopify/notifications/previews`, returns `text/html; charset=utf-8`, maps `/` to an index listing the 46 included slugs, and rejects encoded or plain path traversal with 404.

- [ ] **Step 2: Verify failure**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: FAIL because the preview server module does not exist.

- [ ] **Step 3: Implement the preview server and script**

Use only `node:http`, `node:fs/promises`, `node:path`, and `node:url`. Bind strictly to `127.0.0.1`, default to port `4317`, and export the pure path resolver for tests.

Add to `package.json`:

```json
"shopify:notifications:preview": "node scripts/shopify-notifications/serve-previews.mjs"
```

- [ ] **Step 4: Run automated checks**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

Run: `pnpm shopify:notifications:check --phase=source`

Expected: `checked 46`, zero errors.

- [ ] **Step 5: Perform visual QA at exact widths**

Start `pnpm shopify:notifications:preview`. Review every preview at 600 px and 320 px viewport widths. For each entry, record `localPreviewStatus: "passed"` only after verifying no horizontal scrolling, clipped totals, overlapping buttons, broken image fallback, or unreadable long address/product content.

Use these high-risk previews for explicit longest-content checks: `order_confirmation`, `shipping_update`, `refund_notification`, `return_created`, `store_receipt`, and `customer_email_address_changed_confirmation`.

- [ ] **Step 6: Commit preview tooling and QA status**

```bash
git add package.json scripts/shopify-notifications/serve-previews.mjs shopify/notifications/inventory.json test/unit/scripts/shopify-notifications.test.ts
git commit -m "test: add transactional email preview QA"
```

### Task 11: Shopify Admin Preview, Test Email, and Deployment

**Files:**
- Modify: `shopify/notifications/inventory.json`
- Modify: `shopify/notifications/README.md`

**Interfaces:**
- Consumes: the complete locally validated source set and live Shopify Admin.
- Produces: Admin-preview evidence for all 46 templates, deployed status per successful template, representative test-email evidence, and a per-template rollback source.

- [ ] **Step 1: Reconfirm target and inventory immediately before mutation**

Verify the browser shows store `ozero-store`, sender domain authentication is still successful, and the live customer-notification list still matches the 47-entry inventory. Do not change notification enable/disable switches.

- [ ] **Step 2: Obtain action-time confirmation before the first save**

Tell the user that the next action will replace the subject/body of the first notification in `ozero-store.myshopify.com`, that original content is backed up, and that subsequent saves will proceed one template at a time only after successful preview. Wait for confirmation.

- [ ] **Step 3: Deploy each template sequentially**

For each included slug in inventory order:

1. Open its Edit code view.
2. Confirm the current subject/body still hash to the captured backup or record the drift and stop that template.
3. Replace subject and body with the local sources.
4. Run Shopify Preview.
5. Inspect event heading, primary action, item/amount sections, optional data behavior, logo fallback, and footer.
6. If Preview fails or required information is missing, leave without saving, mark `adminPreviewStatus: "failed"` and `deployStatus: "blocked"`, and stop the deployment sequence.
7. If Preview passes, save the template and mark `adminPreviewStatus: "passed"`, `deployStatus: "deployed"`, and record the UTC deployment timestamp.

Never use **Revert to default** during this sequence.

- [ ] **Step 4: Obtain action-time confirmation before sending tests**

Explain that Shopify's **Send test email** action will send representative notification messages to the email address used for the current Shopify Admin login. Wait for confirmation before sending.

- [ ] **Step 5: Send one representative test per Shopify group**

Send and visually inspect exactly these 11 representative templates:

```text
order_confirmation
ready_for_pickup
local_out_for_delivery
gift_card_notification
store_credit_issued
refund_notification
failed_payment_processing
store_receipt
shipping_update
return_created
customer_email_address_changed_confirmation
```

Record `testEmailStatus: "passed"` only after the message is received and the subject, logo, primary action, content hierarchy, and footer are legible. Set the remaining same-group templates to `not_applicable` with reason `covered by group representative plus individual Admin Preview`.

- [ ] **Step 6: Validate deployment records**

Run: `pnpm shopify:notifications:check --phase=deploy`

Expected: `checked 46`, zero errors, all included entries have `adminPreviewStatus: "passed"` and `deployStatus: "deployed"`.

- [ ] **Step 7: Commit deployment evidence**

```bash
git add shopify/notifications/inventory.json shopify/notifications/README.md
git commit -m "chore: record Shopify email deployment"
```

### Task 12: Operations Documentation, README, and Final Quality Gates

**Files:**
- Create: `docs/shopify-transactional-emails.md`
- Modify: `README.md`
- Modify: `shopify/notifications/README.md`

**Interfaces:**
- Consumes: completed inventory, backups, sources, previews, local checks, Admin results, and test-email results.
- Produces: maintainer-facing setup, deployment, rollback, Shopify-update, and status documentation.

- [ ] **Step 1: Write the implementation document**

Document:

- The 46 included slugs grouped exactly as in Task 2.
- The marketing and platform exclusions.
- The OZERO color, typography, layout, voice, and transaction-only rules.
- File responsibilities and the `pnpm shopify:notifications:check` / `pnpm shopify:notifications:preview` commands.
- How to edit from the current Shopify source without deleting business branches.
- The one-template-at-a-time Admin Preview/save process.
- Representative test-email coverage and any recorded limitation.
- Rollback from dated backups and Shopify Previous; explicitly warn against routine **Revert to default**.
- Quarterly comparison against current Shopify defaults and immediate comparison after Shopify announces tax, duties, bundle, return/exchange, Shop Cash, or notification-variable changes.
- Current deployment status drawn from `inventory.json`, without claiming success for blocked or untested entries.

- [ ] **Step 2: Update README**

Add a concise status paragraph near the existing email-service summary linking to `docs/shopify-transactional-emails.md`. State that Shopify owns transactional delivery, the repository owns versioned branded sources/backups/previews, Shopify Admin is the deployment surface, and the Customer Accounts verification-code email remains a platform exception.

- [ ] **Step 3: Run notification-specific verification**

Run: `pnpm vitest run test/unit/scripts/shopify-notifications.test.ts`

Expected: PASS.

Run: `pnpm shopify:notifications:check --phase=deploy`

Expected: `checked 46`, zero errors.

- [ ] **Step 4: Run repository quality gates**

Run: `pnpm test`

Expected: all tests pass.

Run: `pnpm lint`

Expected: no errors.

Run: `pnpm typecheck`

Expected: no errors.

Run: `pnpm build:dev`

Expected: build completes successfully.

- [ ] **Step 5: Review the final diff and privacy boundary**

Confirm the diff contains only planned notification files, tests, scripts, package script changes, `docs/shopify-transactional-emails.md`, and the intended README edit. Confirm no real customer/order data, admin email address, authentication token, or rendered production payload appears under `shopify/notifications/`.

- [ ] **Step 6: Commit documentation and final verification state**

```bash
git add README.md docs/shopify-transactional-emails.md shopify/notifications/README.md
git commit -m "docs: document Shopify transactional emails"
```

- [ ] **Step 7: Prepare the handoff**

Report the 46-template completion count, excluded templates, validation commands and results, representative test-email result count, Admin deployment status, rollback location, documentation links, and any template left blocked. Do not report completion while an included template remains `blocked`, `not_started`, or without successful Admin Preview.
