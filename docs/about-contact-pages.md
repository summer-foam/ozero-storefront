# About and Contact Pages

This document describes the Phase 1 `/about` and `/contact` storefront pages.

## Page Structure

`/about` is a static brand story page inspired by premium athletic retail content structure, but written as original OZERO copy. It includes:

- Hero story block with shopping and blog CTAs.
- Mission section focused on warmth, grip, dexterity, and daily cold-weather use.
- Craft/process section with glove material testing imagery.
- Values and process sections for product principles and feedback loops.
- Page-level `title`, `description`, and Open Graph metadata.

`/contact` is a customer care page with:

- Support shortcuts for order support and product advice.
- Validated contact form with name, email, topic, message, and honeypot field.
- Explicit `for`/`id` associations for every form label and control, including the honeypot field.
- Type-safe request error handling that catches `unknown` values and narrows the expected contact error response shape.
- Safe contact defaults: service hours and online support language, without an invented street address or phone number.
- Success and failure feedback states.
- Page-level `title`, `description`, and Open Graph metadata.

## Generated Assets

The pages use local generated imagery stored in `public/generated/`:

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
- `test/unit/pages/about-contact.test.ts`: page content, CTA/image references, contact form surface, honeypot field presence, and explicit label/control associations.
