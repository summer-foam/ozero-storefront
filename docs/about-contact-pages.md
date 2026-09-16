# About and Contact Pages

This document describes the Phase 1 `/about` and `/contact` storefront pages.

## Page Structure

`/about` now reads Shopify-managed sections and items while retaining its original layout. Missing content displays an updating state. See [Shopify support content](shopify-support-content.md) for the deployed definitions and authoring workflow. Its layout includes:

- Hero story block with shopping and blog CTAs.
- Mission section focused on warmth, grip, dexterity, and daily cold-weather use.
- Craft/process section with glove material testing imagery.
- Values and process sections for product principles and feedback loops.
- Page-level `title`, `description`, and Open Graph metadata.

`/contact` is a customer care page with:

- Support shortcuts for order support and product advice.
- Validated contact form with name, email, optional phone, category, free-text subject, message, optional product photos and order number, and honeypot field.
- Safe contact defaults: service hours and online support language, without an invented street address or phone number.
- Success and failure feedback states.
- Page-level `title`, `description`, and Open Graph metadata.

## Generated Assets

The original design assets remain in `public/generated/`. About now reads Shopify image references, with no local image fallback; Contact continues to use its existing asset:

- `/generated/about-hero-winter-gloves.png`
- `/generated/about-craft-glove-testing.png`
- `/generated/contact-support-winter-care.png`

The source prompts avoided text, logos, watermarks, and brand names. Page templates use `<NuxtImg>` for all page imagery.

## Contact Submission

Browser submissions post to:

```text
POST /api/contact
```

The server route validates a bounded JSON payload, rejects honeypot submissions, enforces five images / 10 MB total, and sends email through the configured Plunk, Resend or HTTP mail transport. The support recipient is configured through `NUXT_CONTACT_EMAIL_TO`; the customer's email is used as Reply-To. The old Tarbo endpoint is no longer used.

Browser image compression runs in a dedicated Worker. Human verification is reserved through a client widget slot, token field, and server verifier interface; it defaults to disabled.

See [Contact email delivery](contact-email.md) for configuration, attachment rules, proxy/body limits, retry behavior, tests and deployment acceptance.

## Replaceable Defaults

Current contact details intentionally avoid unverifiable business data. When real support data is available, update `app/pages/contact.vue`:

- Customer care hours.
- Public support email or phone number.
- Social media links.
- Physical mailing or office address, if one should be shown publicly.

## Tests

Coverage added:

- `test/unit/utils/contact.test.ts`: field validation, honeypot detection, and stable contact categories.
- `test/unit/pages/about-contact.test.ts`: page content, CTA/image references, contact form surface, honeypot, policy links, and validation announcement/focus.
