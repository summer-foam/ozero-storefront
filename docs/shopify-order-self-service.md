# Shopify order self-service

Customers read orders with Customer Account API authentication. Administrative operations use private server credentials; merchant decisions use the current staff member's online Admin token, verified by the embedded application authentication layer. Neither order number nor email grants access. Both customer submission and every Admin mutation verify Shopify Customer ID ownership.

## Customer operations

| Action | Behavior |
| --- | --- |
| Cancel unpaid order | Automatic only for known unpaid/voided/expired orders, no authorization/capture/pending payment transaction, no fulfillment, no active return, no fulfillment hold, and all fulfillment orders OPEN/UNSUBMITTED at verified manual locations. Otherwise requests review. |
| Cancel paid or authorized order | Persists a review request. Merchant approval calls Shopify cancellation with original-payment refund. Completion requires cancellation and confirmed refunded/voided/expired financial state. |
| Change order address | Automatic only before fulfillment/warehouse acceptance within the original country, province and postcode. Other changes are approved for native Shopify editing, where the merchant checks taxes, shipping and warehouse status. Reconcile verifies the complete requested address against Shopify. |
| Return | Calls Customer Account `orderRequestReturn`; REQUESTED means submitted for review, not refunded. Merchant approval/decline calls the corresponding native Return mutation. |
| Refund only | Creates a review request for selected quantities. Approval validates current refundable quantities and uses Shopify's suggested refund allocation, exact decimal comparisons, original transaction IDs, and no restock. Customer-provided amounts are discarded. Completion requires successful refund transactions. |
| Exchange | Persists requested replacement variant IDs. Approval validates current active variants and available inventory, fulfilled original quantities and absence of conflicting returns, then creates a native Return with exchange lines. Merchant receives/processes the Return and releases replacements in Shopify. No arbitrary price or discount comes from the customer. |
| Confirm receipt | Persists a declaration for one owned successful fulfillment. Does not create carrier events or perform financial operations. |
| Continue payment | Only displays HTTPS `paymentCollectionUrl` from Shopify for applicable payment status. The next order read determines the actual payment state. |

Customer list pages use 20-order cursors and compact previews. Detail reads paginate line items, returns, fulfillments and individual parcel contents. Money remains in original presentment currency. Historical order reads remain customer-scoped; administrative actions on older orders require Shopify's separate `read_all_orders` approval. Complex Admin orders exceeding the bounded execution snapshot are handled in native Shopify rather than making assumptions about unreturned lines or fulfillment data.

## API contracts

- `GET /api/shopify/account/orders?after=cursor` → `CustomerOrderPage`.
- `GET /api/shopify/account/orders/:encodedShopifyId` → `CustomerOrder` with shipments, requests, payment URL, returns and refunds.
- `POST /api/shopify/account/orders/:encodedShopifyId/actions` → `OrderRequest`; body uses `OrderActionInput` in `types/customer-order.ts`. The browser creates one request ID per intent and retains it for retries. All customer writes require same-origin `Origin` and matching `X-Ozero-Session`.
- `GET /api/shopify/account/requests` → customer's `OrderRequest[]`.
- `GET /api/shopify/merchant/requests?after=requestId` → `{requests,pageInfo}`. Each record is disclosed only after a successful order read with the staff online token; inaccessible records are omitted.
- `POST /api/shopify/merchant/requests/:id/decision` → `OrderRequest`, with `{decision:'approve'|'reject'|'reconcile',reason?}`. Completed/rejected requests are immutable. Approved requests and unknown outcomes only reconcile; they are not executed again.

## Durable states and recovery

The ledger uses AES-256-GCM encrypted files, restrictive file modes, file sync and atomic replacement. Request ID binds the customer, order and normalized complete input; different input cannot reuse it. Global request-ID reservation and per-order operations are serialized in the single Node worker. One unresolved non-receipt request per order prevents overlapping financial requests with different IDs. Storage read/decryption failures fail closed.

`pending` means review is required. `executing` is persisted **before** an upstream mutation. A timeout, crash or missing response leaves `uncertain`; no money mutation is replayed. Reads, merchant reconciliation and signed webhooks query current Shopify state. Refunds match the native refund ID or the unique ledger marker in its note. Cancellations require native cancellation/financial confirmation. Addresses require a full snapshot match.

Native Return creation/approval becomes `approved`, not completed. Native closure becomes `completed`, with refund and parcel status still shown separately. Cross-region address approval also remains `approved` until the merchant edits the order in Shopify and reconciliation observes the requested address. A lost native Return creation response without a returned ID is deliberately left uncertain: staff must investigate the native order; the service does not guess a matching Return or blindly create another one. Financial and fulfillment actions requiring receipt, shipping refunds, fee policy, or replacement release remain in the native Shopify order/Return workflow.

## Configuration and deployment

Private runtime settings: `accountOrdersDir` (persistent directory), `accountOrdersSecret` (32+ characters; falls back to `customerSessionSecret`), and `accountOrdersManualFulfillmentVerified` (default false). Enable the last setting only after operations confirms manual Shopify locations have no unobserved external warehouse integration. A manual location alone does not prove warehouse acceptance is observable. Back up the encrypted directory and retain its encryption key. Run **one Node worker per directory**; multiple workers or hosts require a transactional shared store and distributed locks before deployment. Ledger files contain customer requests and addresses: restrict access and apply the merchant's retention policy.

Scopes for the configured workflow: `read_orders`, `write_orders`, `read_customers`, `read_returns`, `write_returns`, `read_products`, `read_inventory`, `read_locations`, `read_fulfillments`, `read_merchant_managed_fulfillment_orders`, `read_third_party_fulfillment_orders`, `read_assigned_fulfillment_orders`. Older-order Admin access needs separate `read_all_orders` approval. Merchant staff must also hold the permissions required by each operation. Protected customer data access, Customer Account configuration, online token exchange, permanent storage, and actual shop permissions must be verified in deployment.

Webhook endpoint: `/api/shopify/webhooks/account-orders`. Verify raw bytes using `shopify.adminClientSecret`, enforce the configured shop, durably deduplicate topic + event ID, and re-read Shopify rather than applying payload status or amounts. Supported topics: `orders/updated`, `orders/cancelled`, `orders/paid`, `refunds/create`, `returns/approve`, `returns/decline`, `returns/close`, `returns/update`, `fulfillments/create`, `fulfillments/update`. Out-of-order delivery cannot regress a completed state. Never log raw bodies, authorization headers or shipping addresses.

Local behavior tests cover eligibility, ownership, paid/authorized review, partial refunds, native return/exchange lifecycle, changed-region address reconciliation, receipt declarations, encrypted restart persistence, duplicate/racing requests, unknown results and webhook signatures/deduplication. All 14 GraphQL documents passed both bundled skill validation (2026-04 schema) and the Shopify connector's schema validator; operations were checked against current 2026-07 documentation. No live customer, warehouse or payment mutations were used for local verification. Test-shop acceptance remains required before production.

References: [Customer self-serve returns](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/build-self-serve-returns), [orderCancel](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/orderCancel), [refundCreate](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/refundCreate), [Return processing](https://shopify.dev/docs/apps/build/orders-fulfillment/returns-apps/migrate-to-return-processing), [webhook verification](https://shopify.dev/docs/apps/build/webhooks/subscribe/https).
