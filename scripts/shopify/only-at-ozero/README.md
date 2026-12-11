# Only at OZERO setup operations

These operations target Admin API `2026-10`.

## Current state (2026-12-11)

Created on the production store `gv1j1n-cf.myshopify.com`:

| Resource | GID |
|---|---|
| Metafield definition `PRODUCT custom.only_at_ozero` (boolean, `PUBLIC_READ`, smart collection condition) | `gid://shopify/MetafieldDefinition/638367858823` |
| Smart collection `only-at-ozero` (rule: metafield equals `true`) | `gid://shopify/Collection/332619382919` |

The collection is published to POS, Ozero Headless, Google & YouTube, Facebook & Instagram, and Shop. It is intentionally **not** published to the Online Store channel.

These were run with `shopify store execute`, which uses the operator's own store auth instead of the app config (the app configs under `shopify/newsletter/` lack `write_products` and the publication scopes):

```powershell
shopify store auth --store gv1j1n-cf.myshopify.com --scopes read_products,write_products,read_publications,write_publications
shopify store execute --store gv1j1n-cf.myshopify.com --version 2026-10 --query-file scripts/shopify/only-at-ozero/preflight.graphql
# mutations additionally need --allow-mutations and --variable-file
```

The `shopify app execute` steps below remain as an alternative for app-based access.

## Read before creating

Run from the repository root in PowerShell. Replace the store placeholder with the verified development store domain and select the config for the app installed there. Omit `--config` for `shopify.app.toml`.

```powershell
$ozeroStore = 'verified-dev-store.myshopify.com'
$ozeroArgs = @('--path', 'shopify/newsletter', '--config', 'account-dev', '--store', $ozeroStore, '--version', '2026-10', '--no-input', '--json')
$ozeroOps = 'scripts/shopify/only-at-ozero'
shopify app execute @ozeroArgs --query-file "$ozeroOps/preflight.graphql"
```

Confirm `shop.myshopifyDomain`, `shop.plan.partnerDevelopment`, and the installed app scopes. Creating a product metafield definition and collection requires `write_products`. Looking up and publishing to sales channels requires `read_publications` and `write_publications` respectively. Proceed only on the verified development store with the required access and operator permissions.

1. If `PRODUCT custom.only_at_ozero` exists, confirm the exact name `Only at OZERO`, type `boolean`, access `PUBLIC_READ`, and enabled smart collection condition. Reuse its GID. If anything differs, stop for review.
2. If `only-at-ozero` exists, confirm the title `Only at OZERO` and its single `PRODUCT_METAFIELD_DEFINITION` / `EQUALS` rule with condition `true` and the matching definition GID. Reuse its GID. If anything differs, stop for review.
3. Create only missing resources. Use the verified definition GID as `conditionObjectId` in `collection-create.variables.json`. Confirm the exact returned handle and rerun preflight to verify the rule. Admin API `2026-10` still documents `collectionCreate(input:)` and `ruleSet`, which it marks deprecated in favor of collection sources.

```powershell
shopify app execute @ozeroArgs --query-file "$ozeroOps/metafield-definition-create.graphql" --variable-file "$ozeroOps/metafield-definition-create.variables.json"
shopify app execute @ozeroArgs --query-file "$ozeroOps/collection-create.graphql" --variable-file "$ozeroOps/collection-create.variables.json"
```

## Publish to the storefront

Enter the verified collection GID in both publication variable files. Use the publication query and Shopify Admin to identify the **Online Store** and the channel that owns the website's Storefront credentials, typically **Headless** in this project. Confirm the actual channel and GIDs in the target store. For more pages, set `publicationAfter` or `collectionAfter` in `publications.variables.json` to the corresponding connection's `endCursor`.

```powershell
shopify app execute @ozeroArgs --query-file "$ozeroOps/publications.graphql" --variable-file "$ozeroOps/publications.variables.json"
```

Set `publications` in `collection-publish.variables.json` to the verified IDs that are still unpublished. If both channels are already published, skip the mutation. Re-run the publication query to verify both channels afterwards.

```powershell
shopify app execute @ozeroArgs --query-file "$ozeroOps/collection-publish.graphql" --variable-file "$ozeroOps/collection-publish.variables.json"
```

Run one operator at a time. Blind repeats may fail on an existing definition or produce a different collection handle. Check GraphQL errors and mutation `userErrors`, and rerun the read queries after errors, timeouts, or uncertain results before retrying.

Set **Only at OZERO** to true on eligible products in Shopify Admin. Confirm those products are published to the site's sales channel and available in the target market. Verify the homepage and `/only-at-ozero` after the collection updates and storefront caches refresh.

- [Shopify CLI app execute](https://shopify.dev/docs/api/shopify-cli/app/app-execute)
- [Metafield definition creation](https://shopify.dev/docs/api/admin-graphql/2026-10/mutations/metafieldDefinitionCreate) and [capabilities](https://shopify.dev/docs/apps/build/custom-data/metafields/use-metafield-capabilities)
- [Collection creation](https://shopify.dev/docs/api/admin-graphql/2026-10/mutations/collectionCreate) and [rule input](https://shopify.dev/docs/api/admin-graphql/2026-10/input-objects/CollectionRuleInput)
- [Publications query](https://shopify.dev/docs/api/admin-graphql/2026-10/queries/publications) and [publication mutation](https://shopify.dev/docs/api/admin-graphql/2026-10/mutations/publishablePublish)
