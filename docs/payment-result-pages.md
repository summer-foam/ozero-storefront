> **已退役（2026-09-10）**：本文保留为历史记录。本站 `/checkout` 过渡页和模拟交易接口已移除/停用；当前行为以 [Shopify 结账与支付边界](shopify-checkout-payment.md) 及 [验收清单](shopify-checkout-payment-testing.md) 为准。不得按本文恢复模拟成功响应或直接 Stripe/PayPal 支付流程。

# Payment Result Pages

Status: Phase 1 page experience implemented against local payment-status contracts.

## Scope

The storefront has two payment result routes:

- `/payment/success`
- `/payment/failed`

These pages improve the shopper-facing result experience without connecting the local `server/api/payment/status` route to live Stripe or PayPal endpoints. Live gateway completion, auth token injection, webhook handling, and production payment reconciliation remain follow-up integration work.

## Success Page

`/payment/success` accepts common gateway and checkout query aliases:

| Field | Accepted query names |
|---|---|
| Order number | `order`, `orderNumber`, `orderNum` |
| Provider | `provider` (`stripe` default, `paypal` supported) |
| Payment ID | `paymentId`, `payment_intent`, `paypalId`, `token` |
| Email | `email` |
| Mock flag | `mock=true` or `mock=1` |

On mount, the page:

1. Loads order detail when an order number is available through `getOrderDetail()`.
2. Calls `getPaymentStatus()` immediately.
3. Polls every 2 seconds, up to 5 attempts.
4. Stops early when the status becomes success or failed.

Status mapping is centralized in `utils/payment-result.ts`:

- Success: `succeeded`, `completed`, `paid`, `payment_received`
- Pending: `processing`, `requires_capture`, `created`, `approved`, `pending`
- Failed: `failed`, `canceled`, `cancelled`, `requires_payment_method`, `declined`
- Anything else: `unknown`

The page does not redirect on uncertainty. It keeps the order number and customer actions visible even when payment status or order detail loading is delayed.

## Failed Page

`/payment/failed` reads failure context from:

```text
reason, error, error_code, message, redirect_status, status
```

The page maps known gateway-style values to safe customer-facing explanations:

- Declined payment method
- Insufficient funds
- Authentication not completed
- Cancelled payment
- Payment still processing
- Generic unconfirmed payment

Raw gateway text is not shown directly. This avoids exposing provider internals or confusing technical messages.

## Data Layer

Order detail data uses:

```text
services/api/order.ts
  -> getOrderDetail()
  -> services/adapters/order.adapter.ts
  -> types/order.ts
```

In mock mode, `getOrderDetail()` uses `services/mocks/order-detail.fixture.json` and overrides the fixture order number/email from the page query. In non-mock mode, it calls Tarbo `GET /api/order/GetOrderDetailDataSource` through `createApiClient()`.

`NUXT_PUBLIC_USE_MOCK=false` now turns off the public mock flag. Checkout result redirects only include `mock=true` when the created order draft is actually marked mock. The local checkout/payment server contracts still exist for Phase 1, but they no longer force `mock: true` when the runtime mock flag is false.

Payment status still uses the existing local wrapper:

```text
services/api/payment.ts -> GET /api/payment/status
```

That server route remains local-contract-backed for Phase 1; live Stripe/PayPal status routing is still a follow-up task.

## Verification

Relevant test coverage:

- `test/unit/adapters/order.adapter.test.ts`
- `test/unit/utils/payment-result.test.ts`
- `test/unit/api/checkout-payment.test.ts`
- `test/unit/pages/payment-result-pages.test.ts`

Recommended checks:

```bash
pnpm test
pnpm typecheck
pnpm build:dev
```
