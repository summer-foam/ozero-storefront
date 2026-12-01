# Google Tag Manager consent configuration

The Nuxt storefront treats Shopify Customer Privacy as the source of truth. Until Shopify reports a ready permission state, the application keeps all four Google consent signals denied and does not load GTM. A `visitorConsentCollected` event causes the application to re-read Shopify's granular permissions; newsletter email opt-in never changes tracking consent.

This custom-storefront integration loads Shopify's standalone `https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js`, without rendering the native banner or writing consent on startup. User-initiated saves pass a **public** Storefront API token, the checkout host, the shared storefront root domain and `headlessStorefront: true` to `setTrackingConsent`. The checkout and storefront must share that root domain for checkout to read the consent cookie. See [Shopify Customer Privacy API](https://shopify.dev/docs/api/customer-privacy).

The footer **Cookie settings** action opens a storefront-owned preference modal and reads and writes choices through Shopify Customer Privacy. The storefront displays its own banner globally when no explicit cookie choice exists. Optional categories are on by default where Shopify permits processing, and visitors can opt out at any time. See [Cookie settings](../cookie-settings.md).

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
| `consent.analytics !== "no" && analyticsProcessingAllowed()` | `analytics_storage` |
| `consent.marketing !== "no" && marketingAllowed()` | `ad_storage` |
| `consent.marketing !== "no" && marketingAllowed() && (saleOfDataAllowed() && !GPC)` | `ad_user_data`, `ad_personalization` |

`currentVisitorConsent()` supplies `consent`. Once Shopify is ready, an unset choice follows the corresponding Shopify regional permission. An explicit opt-out denies that category. `GPC` is true when `navigator.globalPrivacyControl === true` and only affects sale-of-data eligibility. Only `analytics_storage` is granted when analytics is the sole permitted category. When marketing is permitted and sale of data is blocked, `ad_storage` is the only Ads signal granted.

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
2. Start a fresh visit in a region where Shopify allows processing. Before making a choice, verify that `ozero_consent_update` grants the eligible signals once the SDK is ready. Confirm that a regional block keeps the corresponding signal denied.
3. Set analytics as the only permitted category and verify `analytics_storage=granted` and all Ads fields denied.
4. Verify that when Shopify permits marketing but sale of data is denied, including when GPC is active, `ad_storage=granted` and `ad_user_data` and `ad_personalization` are denied.
5. Opt out of all optional cookies from the banner or footer. Confirm Shopify reports `no` for the saved categories, the app denies analytics and marketing, and `ozero_consent_update` sets all four signals to denied. Check that both Shopify attribution cookies disappear on HTTPS.
6. Complete a newsletter opt-in and confirm it does not change Shopify or Google consent state.

Production validation must record only redacted host/status conclusions. Do not capture tokens, consent cookie values, customer identifiers, or checkout URLs with opaque parameters.
