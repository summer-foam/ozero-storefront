# Address region data

Local snapshot of [Shopify/worldwide](https://github.com/Shopify/worldwide), revision `05ec10941272bbbe36438926768b4b87c8e430cd`, retrieved 2026-09-10.

`countries.json` is a frontend model, not a raw API response. It contains 244 countries/regions and 1,124 address subdivisions. Codes retain Shopify conventions (for example US/CA and JP/JP-13). The snapshot is bundled locally; rendering the address form does not call a third-party service.

Sources and projection:

- `data/regions/[A-Z][A-Z].yml`: country code/name and zone code/name. Exclude the unknown ZZ entry. Omit zones when `hide_provinces_from_addresses` is set or the address edit format does not include `{province}`.
- `data/cldr/locales/ja/territories.yml`: Japanese country names.
- `data/cldr/locales/ja/subdivisions.yml`: Japanese subdivision names, keyed by lowercase ISO subdivision code without hyphens. Use each zone's `iso_code`, or country code plus zone code when absent. Fall back to the source English name if no translation exists.
- Preserve Shopify's subdivision order; country display order is sorted by the selected UI locale.

When updating, pin and record a new upstream commit, repeat the projection, verify unique country/zone codes and non-empty string labels, then run the address form tests. Do not replace Japan's JP-13 with a numeric code or map country names directly into API fields.

The included [LICENSE.md](LICENSE.md) preserves Shopify and Unicode CLDR notices. This address-book list does not define checkout shipping availability; Shopify shipping markets and rules still apply at checkout.
