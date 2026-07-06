# Guest Order Lookup

The guest order lookup page lets shoppers track an OZERO order without signing in. It is mock-first while the live Tarbo guest/no-token contract is still pending verification.

## Route

| Route | Audience | Notes |
|---|---|---|
| `/orders/track` | Guest shoppers | Collects order number + checkout email and renders the order detail inline. |

The page sets `robots: noindex,nofollow` because order details are customer-specific.

## Data flow

```text
app/pages/orders/track.vue
  ↓
composables/useOrderDetail.ts
  ↓
services/api/order.ts
  ↓
services/adapters/order.adapter.ts
  ↓
types/order.ts
  ↓
components/order/*
```

The page owns form state and validation. `useOrderDetail()` owns loading, retry, order actions and error state. Components receive stable `OrderDetail` props and do not read backend fields directly.

## Lookup fields

- `orderNumber` — required.
- `email` — required in the guest UI to reduce order-detail exposure by order number alone.

Direct links may prefill and auto-load when both values are present:

```text
/orders/track?orderNumber=MOCK-PENDING&email=shopper@example.com
/orders/track?order=MOCK-PENDING&email=shopper@example.com
```

After a manual lookup, the page only writes `orderNumber` back to the URL. The submitted email is intentionally not persisted to browser history.

## Mock behavior

When `NUXT_PUBLIC_USE_MOCK=true`, `getOrderDetail()` returns local fixtures from `services/mocks/order-detail.ts` through the same adapter used by live data.

Useful mock order numbers:

| Order number | Status | Expected actions |
|---|---|---|
| `MOCK-PENDING` | Pending payment | Continue payment |
| `MOCK-SHIPPED` | Awaiting receipt | Confirm receipt, after-sales entry |
| `MOCK-COMPLETE` | Completed | After-sales entry |
| `MOCK-26062401` | Completed | After-sales entry |

## Live backend contract

Intended endpoint:

```text
GET /order/GetOrderDetailDataSource?orderNum={orderNumber}&email={email}
```

`docs/api-schemas/order.md` documents this endpoint as live-verified with an authenticated member token. Guest/no-token access with order number + email is not yet confirmed.

TODO: Verify Tarbo guest/no-token behavior before treating `/orders/track` as production-live. Confirm whether email is required, whether `Authorization` can be omitted, and how missing/mismatched orders are returned.

## Verification

Automated checks:

```bash
pnpm test
pnpm build:dev
```

Manual mock checks:

```text
/orders/track
/orders/track?orderNumber=MOCK-PENDING&email=shopper@example.com
/orders/track?orderNumber=MOCK-SHIPPED&email=shopper@example.com
/orders/track?orderNumber=MOCK-COMPLETE&email=shopper@example.com
```

Confirm that:

- Empty order number and invalid/missing email show validation messages.
- Valid mock lookup renders order detail inline without navigating away.
- Manual successful lookup updates the URL with only `orderNumber`.
- Retry reuses the last submitted order number and email.
- Continue payment, confirm receipt and after-sales actions match the existing order detail behavior.
