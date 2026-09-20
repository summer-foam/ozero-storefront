# Google Tag Manager consent configuration

The Nuxt storefront treats Shopify Customer Privacy as the source of truth. Until Shopify reports a ready permission state, the application keeps all four Google consent signals denied and does not load GTM. A `visitorConsentCollected` event causes the application to re-read Shopify's granular permissions; newsletter email opt-in never changes tracking consent.

This custom-storefront integration loads Shopify's standalone `https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js`, without rendering the native banner or writing consent on startup. User-initiated saves pass a **public** Storefront API token, the checkout host, the shared storefront root domain and `headlessStorefront: true` to `setTrackingConsent`. The checkout and storefront must share that root domain for checkout to read the consent cookie. See [Shopify Customer Privacy API](https://shopify.dev/docs/api/customer-privacy).

The footer **Cookie settings** action opens a storefront-owned preference modal and reads/writes choices through Shopify Customer Privacy. It does not depend on the native banner being enabled for the visitor. A matching storefront-owned banner appears globally when no explicit Cookie choice exists; the Nuxt app does not load Shopify's bundled banner. Backend checkout privacy settings are unchanged. See [Cookie settings](../cookie-settings.md) for the SDK rendering issue and regression coverage.

## Runtime configuration

Configure the three `runtimeConfig.public.shopifyPrivacy` strings supplied by deployment. Nuxt maps these environment variables automatically:

| Environment variable | Runtime field | Required value |
| --- | --- | --- |
| `NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ACCESS_TOKEN` | `storefrontAccessToken` | A public Storefront API token. Never use an Admin API or private Storefront token. |
| `NUXT_PUBLIC_SHOPIFY_PRIVACY_CHECKOUT_ROOT_DOMAIN` | `checkoutRootDomain` | The exact verified checkout hostname, without a scheme or path. Depending on the final Shopify domain setup this might be `ozero.com` or a subdomain such as `checkout.ozero.com`; verify it in Shopify Admin rather than assuming either. |
| `NUXT_PUBLIC_SHOPIFY_PRIVACY_STOREFRONT_ROOT_DOMAIN` | `storefrontRootDomain` | The shared top-level cookie domain, `ozero.com` in production. |

All three values default to empty. Missing values or a token with a recognized private Shopify prefix keep the SDK disabled and permissions unknown; the custom UI remains available and shows an error when a user action cannot complete. The privacy script has an eight-second load timeout, and the complete initialization has a ten-second deadline for SDK initialization. A later click on **Cookie settings** retries a failed initialization.

Local and staging environments must use their own public token and checkout configuration. If the storefront and checkout do not share a root domain, browser tests can verify the Nuxt consent gate and banner interaction, but cannot prove that checkout honors the storefront cookie.

## `OZERO Consent` custom template

Google requires Tag Manager templates to use `setDefaultConsentState` and `updateConsentState`. See [Create a consent mode template](https://developers.google.com/tag-platform/tag-manager/templates/consent-apis) and the [custom template API reference](https://developers.google.com/tag-platform/tag-manager/templates/api).

Create a tag template named `OZERO Consent` with these fields:

| Field | Type | Accepted values |
| --- | --- | --- |
| `mode` | Dropdown | `default`, `update` |
| `analytics_storage` | Dropdown | `granted`, `denied` |
| `ad_storage` | Dropdown | `granted`, `denied` |
| `ad_user_data` | Dropdown | `granted`, `denied` |
| `ad_personalization` | Dropdown | `granted`, `denied` |

In **Permissions**, grant **Accesses consent state** write access only to `analytics_storage`, `ad_storage`, `ad_user_data`, and `ad_personalization`. Do not grant read access or additional consent types.

Use this sandboxed JavaScript in the template's **Code** tab:

```js
const setDefaultConsentState = require('setDefaultConsentState');
const updateConsentState = require('updateConsentState');
const grant = value => value === 'granted' ? 'granted' : 'denied';
const denied = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied'
};

if (data.mode === 'default') {
  setDefaultConsentState(denied);
} else {
  updateConsentState({
    analytics_storage: grant(data.analytics_storage),
    ad_storage: grant(data.ad_storage),
    ad_user_data: grant(data.ad_user_data),
    ad_personalization: grant(data.ad_personalization)
  });
}

data.gtmOnSuccess();
```

Create two tags from the template:

1. `OZERO Consent - Default`: set `mode` to `default`, set all four values to `denied`, and use **Consent Initialization – All Pages**.
2. `OZERO Consent - Update`: set `mode` to `update`, map the four fields to DLV Version 2 paths `ozero_consent.analytics_storage`, `ozero_consent.ad_storage`, `ozero_consent.ad_user_data`, and `ozero_consent.ad_personalization`, and use a Custom Event trigger named `ozero_consent_update`.

Do not add **Require additional consent for tag to fire** to either tag. The update tag must run when the new state is denied so withdrawal reaches Google.

The Nuxt mapping is:

| Shopify permission | Google consent |
| --- | --- |
| `consent.analytics === "yes" && analyticsProcessingAllowed()` | `analytics_storage` |
| `consent.marketing === "yes" && marketingAllowed()` | `ad_storage` |
| `consent.marketing === "yes" && marketingAllowed() && saleOfDataAllowed()` | `ad_user_data`, `ad_personalization` |

Here `consent` is returned by `currentVisitorConsent()`. The storefront applies explicit opt-in globally, including regions where Shopify would otherwise allow processing by default. This means analytics-only consent does not enable Ads. Marketing permission without sale-of-data permission does not enable advertising user data or personalization.

## Template tests

In the template editor's **Tests** tab, use `runCode` and `assertApi` as documented in [GTM custom template tests](https://developers.google.com/tag-platform/tag-manager/templates/tests). Mock `setDefaultConsentState` and `updateConsentState`, then cover:

- `mode: 'default'` writes all four fields as `denied` and does not call `updateConsentState`.
- `mode: 'update'` preserves each of the four possible granted/denied combinations.
- Any omitted or invalid field value becomes `denied`.
- Every path calls `gtmOnSuccess` once.

Record the exported `.tpl` template version and GTM container version here after creation:

| Artifact | Version | Status |
| --- | --- | --- |
| `OZERO Consent` template source | [ozero-consent.tpl](gtm/ozero-consent.tpl) | Imported into workspace 2; four write-only permissions verified in GTM UI |
| GTM container publish | — | Workspace saved; not published; storefront/consent/Google reception validation pending |

## Verification checklist

Keep real reporting disabled until the GTM container and GA4 property exist. In a non-production browser configured with test credentials:

1. Open English, Japanese and Korean routes and confirm the custom banner language.
2. Grant analytics only; verify `analytics_storage=granted` and all Ads fields remain denied.
3. Grant marketing while sale of data remains blocked; verify `ad_storage=granted`, with `ad_user_data` and `ad_personalization` denied.
4. Reopen preferences from the footer, withdraw consent, and confirm both Shopify's allowed methods and the `ozero_consent_update` event return to denied.
5. Complete a newsletter opt-in and confirm it does not change Shopify or Google consent state.

Production validation must record only redacted host/status conclusions. Do not capture tokens, consent cookie values, customer identifiers, or checkout URLs with opaque parameters.
