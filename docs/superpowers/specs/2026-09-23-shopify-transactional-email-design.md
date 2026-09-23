# Shopify Transactional Email Design

## Summary

Create a complete, English-language OZERO design system for every customer-facing Shopify transactional email that the store exposes as editable under **Settings > Notifications > Customer notifications**. The work will preserve Shopify's current transactional Liquid behavior while replacing the visual hierarchy and customer-facing copy with a restrained OZERO presentation.

The canonical source will live in this repository. Shopify Admin remains the deployment and rendering authority because Shopify CLI and the Admin API do not provide a supported bulk-write operation for customer notification templates.

## Goals

- Make editable Shopify customer notifications visually consistent with the current OZERO storefront.
- Give every notification concise, reliable English copy with a subtle outdoor-brand tone.
- Preserve Shopify's current order, payment, tax, duties, discount, refund, fulfillment, return, exchange, pickup, delivery, gift-card, and account-related Liquid behavior when applicable.
- Keep every deployable template self-contained and compatible with major email clients.
- Store subjects, bodies, backups, previews, inventory, validation rules, deployment status, and maintenance guidance in version control.
- Provide a safe per-template backup, preview, test, deployment, and rollback workflow.

## Non-goals

- Marketing campaigns, newsletters, recommendations, discounts, and promotional banners.
- Staff notifications, SMS notifications, or Shop app notifications.
- Replacing Shopify's delivery infrastructure.
- Customizing the passwordless Customer Accounts verification-code email, whose body Shopify does not expose for editing.
- Customizing third-party application emails unless the application exposes them in Shopify's customer notification area.
- Building a general-purpose email component compiler or adding a new production dependency.
- Claiming that Shopify CLI can publish notification templates when Shopify does not expose that capability.

## Confirmed Platform Boundaries

Shopify Admin supports per-notification subject and HTML/Liquid editing, global email logo and accent-color settings, preview, test email delivery, previous/default restoration, CSS inlining, preserved media queries, and automatic plain-text conversion.

The following remain outside the editable transactional set:

- The Customer Accounts six-digit verification-code email body.
- Shop app tracking and order-status notifications.
- Notifications owned by third-party applications outside Shopify's notification editor.
- Any notification not enabled or exposed by the store's current features.

Shopify Basic supports the required template editing. Removal of Shopify footer branding depends on store eligibility; the design must remain acceptable if that branding cannot be removed.

## Repository Architecture

The implementation will add the following structure:

```text
shopify/notifications/
├── inventory.json
├── templates/
│   └── <notification-slug>/
│       ├── subject.liquid
│       └── body.liquid
├── backups/
│   └── <capture-date>/
│       └── <notification-slug>/
│           ├── subject.liquid
│           └── body.liquid
├── previews/
│   └── <notification-slug>.html
└── README.md
```

Supporting validation and preview utilities will live under `scripts/` and will not introduce a production runtime dependency.

`inventory.json` will be populated from the actual `ozero-store.myshopify.com` customer-notification screen. Each entry will record the Shopify display name, stable local slug, category, editability, subject/body paths, backup status, preview status, Admin validation status, test-email status, deployment status, and any platform exception.

Every `body.liquid` file will be a complete standalone artifact. Shopify notification templates cannot depend on theme snippets, repository partials, JavaScript, or external stylesheets. Visual consistency will therefore be enforced by documented tokens and automated checks rather than runtime includes.

## Source and Deployment Flow

1. Authenticate to `ozero-store.myshopify.com` and confirm the target store.
2. Read the actual customer-notification inventory from Shopify Admin.
3. Capture the current subject and body for every editable notification before changing it.
4. Use each current Shopify template as the business-logic baseline.
5. Create the branded standalone subject and body locally.
6. Run repository checks and review safe static previews.
7. Paste one template into Shopify Admin and run Preview.
8. Send a test email for the template when appropriate.
9. Save only after the template renders successfully.
10. Record the deployment result before proceeding to the next template.

Shopify CLI will be used for authentication, store confirmation, command discovery, and supported read-only store checks. Template publishing will use Shopify Admin because there is no supported CLI notification-template push command.

## Visual System

### Palette

| Role | Value | Usage |
|---|---|---|
| Canvas | `#f4f3ef` | Warm neutral outer background |
| Surface | `#ffffff` | Main email content |
| Primary text | `#20231e` | Titles, totals, essential information |
| Secondary text | `#68715f` | Supporting copy, metadata, footer |
| Divider | `#e8e8e2` | Section and table separators |
| Brand accent | `#ff6900` | Small status and emphasis details only |
| Primary action | `#20231e` | Button background with white text |

The brand orange will not be used as a large background or decorative banner. Transactional clarity takes precedence over promotional expression.

### Typography

Templates will use an email-safe Arial/Helvetica/system sans-serif stack that approximates the storefront's MiSans character. Network font loading will not be required because support is inconsistent across email clients.

Typography will use:

- Compact uppercase eyebrow labels with deliberate tracking.
- Clear sentence-case headings.
- Readable body copy with generous line height.
- Tabular-looking, strongly aligned monetary totals.
- Underlined text links where a button is not appropriate.

### Layout

- Approximately 600 px maximum content width.
- Warm neutral outer canvas and white main surface.
- Table-based structural layout for email-client compatibility.
- Comfortable desktop padding and reduced mobile padding.
- Full-width primary actions on narrow screens when useful.
- Flexible wrapping for long product names, variants, addresses, tracking numbers, and translated carrier names.
- No scripts, animations, unsupported layout dependencies, or external CSS.

### Branding

The header will prefer `shop.email_logo_url` and the configured email logo width. If no email logo is configured, it will fall back to a text OZERO wordmark. The footer will remain visually balanced whether Shopify's own branding is removable or mandatory.

## Standard Message Anatomy

Each notification will use only the sections that match its event:

1. Hidden preheader summarizing the event.
2. OZERO header.
3. Transaction-status eyebrow.
4. Direct headline and concise explanatory copy.
5. One event-relevant primary action.
6. Order, item, amount, refund, return, delivery, tracking, gift-card, or account details.
7. Conditional address, payment, tax, duties, pickup, delivery, or fulfillment information.
8. Order-status or support path when available.
9. Restrained footer with a low-priority `Continue shopping` link.

No template will include recommendations, coupon codes, product promotions, or cross-sell content.

## Content Voice

The English copy will be concise, calm, and dependable. It may carry a subtle outdoor sensibility but must never obscure the transaction state.

Copy may be rewritten when the meaning remains identical. The following content is treated conservatively:

- Payment success, pending, failure, and authorization state.
- Cancellation and refund scope.
- Tax, duties, discounts, and payment terms.
- Fulfillment, tracking, delivery, pickup, return, and exchange state.
- Account security and gift-card values.

Subjects will identify the event clearly and include an order reference when Shopify provides one. Preheaders will add context instead of repeating the subject verbatim.

## Liquid and Business-Logic Protection

The current Shopify template for each notification is the baseline. Visual restructuring must not delete applicable conditional logic or silently simplify financial data.

Protection includes, where present:

- Order-status and tracking URLs.
- Multiple fulfillments and multiple tracking URLs.
- Product variants, selling plans, custom properties, quantities, and images.
- Bundles and grouped component display.
- Discounts, gift cards, tips, taxes, duties, shipping, refunds, and outstanding balances.
- Payment terms and pending-payment states.
- Shipping, local delivery, pickup, and address branches.
- Returns, exchanges, and refund line items.
- Shop Cash or other current Shopify-provided transaction-record branches.
- Optional custom messages supported by the notification.

Each inventory entry will have a required-marker set appropriate to that notification. Automated checks will detect accidental removal of those markers, but Shopify Admin Preview remains the rendering authority.

## Validation Strategy

### Repository checks

The local validator will confirm:

- Every editable inventory entry has a subject and body.
- Every deployable body has a complete email document and required responsive metadata.
- Required Liquid markers for that notification remain present.
- No JavaScript, external stylesheet, theme snippet, or unsupported local asset dependency is present.
- Required links and safe fallbacks are present when relevant.
- Preview fixtures contain no real customer or order data.

### Static visual review

Safe fixture previews will cover:

- Desktop and narrow mobile widths.
- One-item and multi-item orders.
- Long product and variant names.
- Long postal addresses.
- Discounts, tax, shipping, duties, gift cards, and refunds when relevant.
- Missing optional images or optional address fields.

Static previews demonstrate visual behavior; they do not claim to execute Shopify's complete notification Liquid runtime.

### Shopify validation

Every edited template must pass Shopify Admin Preview before save. Core templates will also use **Send test email**. A Shopify test-mode order may be used only for flows that cannot be validated adequately through the preview, and it must not create a real charge.

The intended client matrix is Shopify's supported clients, with focused visual checks for Apple/iCloud Mail, Gmail, and Outlook where accessible.

## Error Handling and Rollback

- Deploy one notification at a time.
- Stop on any Liquid error, missing information, broken action, or material layout issue.
- Never continue a bulk sequence after a failed preview.
- Keep the captured original subject and body for each template in the repository backup set.
- Use Shopify's previous-version restoration for a single-template rollback when appropriate.
- Do not use **Revert to default** as the normal rollback path because it can discard store-specific customizations.
- Record the local template version, deployment date, preview result, test result, and rollback source.

Customized notifications do not automatically inherit every future change Shopify makes to its defaults. Maintenance documentation will require periodic comparison against Shopify release notes and the latest default templates, especially for tax, duties, bundles, exchanges, and Shop Cash behavior.

## Documentation Deliverables

Implementation will add `docs/shopify-transactional-emails.md` with:

- Supported and excluded notification inventory.
- Brand and content rules.
- Local file layout and validation commands.
- Shopify Admin deployment procedure.
- Preview and test-email checklist.
- Rollback procedure.
- Future Shopify-default update procedure.
- Deployment status table.

`README.md` will link to that document and summarize the transactional-email ownership and current deployment state.

## Acceptance Criteria

- Every editable customer notification exposed by the target store is inventoried.
- Every editable inventory item has an original backup and an OZERO English subject/body source.
- Templates consistently apply the approved visual and content system.
- No transactional template contains promotional modules.
- Required business Liquid markers are retained and local checks pass.
- Every deployed template passes Shopify Admin Preview.
- Core transactional flows have test-email evidence, and any untestable flow is explicitly recorded.
- No real customer or order data is committed.
- Platform exceptions are documented rather than represented as completed.
- Deployment and rollback instructions are complete.
- `docs/shopify-transactional-emails.md` and `README.md` are updated when implementation is complete.

## Approved Decisions

- Scope: all editable, customer-facing English transactional notifications.
- Exclusions: staff, SMS, Shop app, marketing, third-party-owned, and uneditable Customer Accounts verification-code messages.
- Approach: preserve Shopify business logic and replace the presentation with standalone OZERO templates.
- Content: transaction-only, with no recommendations, coupons, or promotional banners.
- Deployment: Shopify Admin preview/test/save, supported by CLI store checks but not a fictional CLI upload path.
