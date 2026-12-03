# Journal setup operations — Admin API 2026-07

Prepared for `gv1j1n-cf.myshopify.com`. These files do not execute themselves.

Execution record (2026-10-26): following user authorization, the main agent created
Journal `100364320903`, ARTICLE definition `525902512263`, and unpublished draft
`563913228423`. All mutations returned empty userErrors. Admin readback confirmed
the draft remains unpublished; a tokenless Storefront query returned an empty
article list and null for this draft. Variable files now contain the verified
Journal ID. Always run preflight before rerunning; do not create duplicates.
No mutation was executed during preparation. The handoff described the CLI as
read-only. However, the live preflight on 2026-10-26 returned `write_content`
alongside `read_content` in `currentAppInstallation.accessScopes` (and customer
and product scopes). This reports the app installation's scopes, not proof of
successful write access for this operator. No write was attempted to test it.

## Verified API contract

On 2026-10-26, read-only Admin introspection requested with `--version 2026-07`
confirmed `BlogCreateInput.title/handle`, `ArticleCreateInput.blogId/title/handle/
author/body/summary/tags/isPublished`, `AuthorInput.name`, and
`MetafieldDefinitionInput.name/namespace/key/ownerType/type/access`.
`MetafieldAccessInput.storefront` accepts `PUBLIC_READ`.
`ArticleCreateInput.author` and `title` are required. The body field is `body`.

Official references:

- https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/blogCreate
- https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/articleCreate
- https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/metafieldDefinitionCreate
- https://shopify.dev/docs/api/admin-graphql/2026-07/input-objects/ArticleCreateInput
- https://shopify.dev/docs/api/admin-graphql/2026-07/input-objects/MetafieldDefinitionInput

## Read before creating

Run from the repository root (PowerShell):

```powershell
shopify store execute --store gv1j1n-cf.myshopify.com --version 2026-07 --no-input --json --query-file scripts/shopify/blog/preflight.graphql --variable-file scripts/shopify/blog/preflight.variables.json
```

1. Inspect every page. If `hasNextPage` is true, set that connection's `after`
   variable to its `endCursor` and repeat. Start a fresh audit with null cursors.
2. Find an exact blog handle `journal`. Reuse its ID if its identity/title is
   correct. If there is a conflicting title/handle or multiple candidates, stop
   for review. Create the blog only when absent; confirm the returned handle is
   exactly `journal` and record its ID. Shopify may normalize handles on conflict.
3. Match definition owner `ARTICLE`, namespace `custom`, key `related_products`.
   If present, require type `list.product_reference` and storefront `PUBLIC_READ`.
   Skip creation if it matches; stop for review if it differs. Do not overwrite.
4. Replace `REPLACE_WITH_VERIFIED_JOURNAL_BLOG_GID` in both article variable files
   with the verified `gid://shopify/Blog/...` ID. Query the articles:

```powershell
shopify store execute --store gv1j1n-cf.myshopify.com --version 2026-07 --no-input --json --query-file scripts/shopify/blog/articles.graphql --variable-file scripts/shopify/blog/articles.variables.json
```

Paginate until `hasNextPage` is false, including unpublished articles. Skip
article creation if `how-to-choose-your-glove-size` exists in this blog. Review
its content/status rather than overwriting it. Also review an existing article
with the same title and a different handle before creating another.

These are manual check-before-create operations, not atomic upserts. Run one
operator at a time. After a timeout or uncertain result, query again before any
retry; never blindly repeat a mutation. HTTP success does not imply success:
inspect GraphQL errors, `userErrors`, and returned IDs/handles/status.

## Authorization needed for later execution

The three writes require Admin `write_content` access. The live installation
already reports this scope, so do not request another grant solely on the basis
of the earlier handoff. If the actual stored credential lacks it, an authorized
operator must grant it and refresh the stored authorization. Blog/article creation
also supports `write_online_store_pages`, but `write_content` is the intended
resource scope for this ARTICLE metafield setup. Definition creation requires
write access to its owner resource and access to the `custom` namespace; there
is no separate generic `write_metafields` scope to request. `read_products` or
`write_products` is not needed merely to create this definition: these files
do not read products or assign product references.

Approval must cover creating the journal blog (if absent), creating the ARTICLE
definition (if absent), and creating this one unpublished draft (if absent).
`PUBLIC_READ` exposes values of that definition to the Storefront API; it does
not grant Admin writes or publish the draft. Publishing is a separate action.
No auth command or mutation is run by these instructions automatically.

After authorization and the checks above, execute only missing resources:

```powershell
shopify store execute --store gv1j1n-cf.myshopify.com --version 2026-07 --no-input --json --allow-mutations --query-file scripts/shopify/blog/blog-create.graphql --variable-file scripts/shopify/blog/blog-create.variables.json
shopify store execute --store gv1j1n-cf.myshopify.com --version 2026-07 --no-input --json --allow-mutations --query-file scripts/shopify/blog/related-products-definition-create.graphql --variable-file scripts/shopify/blog/related-products-definition-create.variables.json
shopify store execute --store gv1j1n-cf.myshopify.com --version 2026-07 --no-input --json --allow-mutations --query-file scripts/shopify/blog/article-create.graphql --variable-file scripts/shopify/blog/article-create.variables.json
```

Run each command individually, inspecting its result before proceeding. The
article variable file intentionally contains an invalid placeholder until the
blog ID is verified. It explicitly sets `isPublished: false`, omits scheduling
and images, and makes no product performance, numerical sizing, or care claims.
After creation rerun both read queries and confirm the article remains a draft.

## Preparation validation

All five GraphQL files passed GraphQL.js parsing and schema validation against
the live Admin introspection requested as API `2026-07`. All five JSON variable
files passed JSON parsing and GraphQL input coercion against that schema.
The draft guard confirmed `isPublished === false`, no `publishDate`, and no
`image`. Schema validation accepts an ID string; it does not verify that the
intentional blog ID placeholder identifies a real resource.

The read-only preflight executed successfully: only the existing `新闻` blog
(`gid://shopify/Blog/99028107399`) was present and no matching definition was
present, with both connections fully paginated. The article-list query was
schema-validated but not executed with the placeholder. The GraphQL.js tool
was installed only in the approved temporary directory; project dependencies
were not changed. An initial inline full-introspection command failed CLI
argument parsing; retrying with a query file succeeded. No mutation was sent.
