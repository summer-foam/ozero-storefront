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
- Validated contact form with name, email, topic, message, and honeypot field.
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

The server route validates the payload with `utils/contact.ts`, rejects honeypot submissions, and forwards valid messages to the Tarbo endpoint:

```text
POST {NUXT_API_BASE}/home/leaveword
```

Tarbo accepts only:

```ts
{
  contactName: string
  email: string
  content: string
}
```

Because Tarbo has no standalone `subject` field, the storefront maps the public form into:

```text
[Subject label] message body
```

The successful response contract exposed to the browser is:

```ts
{
  ok: true
  message: string
}
```

## Replaceable Defaults

Current contact details intentionally avoid unverifiable business data. When real support data is available, update `app/pages/contact.vue`:

- Customer care hours.
- Public support email or phone number.
- Social media links.
- Physical mailing or office address, if one should be shown publicly.

## Tests

Coverage added:

- `test/unit/utils/contact.test.ts`: contact validation, honeypot detection, subject options, and Tarbo payload mapping.
- `test/unit/pages/about-contact.test.ts`: page content, CTA/image references, contact form surface, and honeypot field presence.
