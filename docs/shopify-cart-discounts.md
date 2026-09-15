# Shopify 购物车优惠码

## 调用链

`app/pages/cart.vue → useCart → cart store → updateShopifyCartDiscounts → POST /api/shopify/cart → cartDiscountCodesUpdate → mapShopifyCart → store → components`

使用现有 Storefront 私有令牌和默认 API 版本 `2026-07`，不需要 Admin Discount API 或新增凭据。优惠规则由 Shopify 管理。本次没有创建/修改任何商家优惠规则。

公共购物车字段片段用于查询、增删商品、更新数量、更新买家国家和优惠码。新增 `discountCodes`、`discountApplications` 与商品行 `cost` 字段。原始 Shopify 字段只在服务层和 adapter 中使用。

## 页面行为

- 单个输入框，一次提交一个码；保留其他已有码，大小写不敏感地避免重复添加。
- 服务端不再静默截断第 10 个之后的码。保留完整列表，超过 Shopify 的 250 项输入上限时明确拒绝整次请求。
- 每个码显示当前适用状态，并允许单独移除；最后一个码移除时发送空列表。
- API 成功并不代表码适用：必须检查返回码的 `applicable`。
- 不适用的码保留在 Shopify 返回列表中。提示不推测过期、最低金额或客户资格等原因。
- 自动折扣由 Shopify 计算，移除优惠码不会主动删除自动折扣。
- 重新进入、刷新、修改商品和市场同步都会恢复/刷新远端码状态；恢复不会弹出新的应用成功通知。
- 输入、应用和移除在更新中禁用；失败消息与已有码可以同时显示。
- 应用/移除失败保留最近已确认状态，页面提供 Refresh cart。重新查询并准备当前市场后再允许结账。

## 金额口径

| 前端字段 | 来源/含义 |
| --- | --- |
| `Cart.subtotal` | Shopify `cost.subtotalAmount`，保留原 API 语义 |
| `Cart.itemsSubtotal` | 商品行 `cost.subtotalAmount` 汇总，商品折扣前金额 |
| `CartItem.price` | 行 `cost.amountPerQuantity`，使用购物车市场上下文 |
| `CartItem.originalPrice` | 行 `compareAtAmountPerQuantity`，仅用于划线对比 |
| `CartItem.lineSubtotal` / `lineTotal` | 商品行折扣前/实际金额 |
| `Cart.discounts` | `discountApplications` 的实际分摊额，区分 code/automatic/custom 和 items/shipping |
| `Cart.discountTotal` | 作用于商品的实际分摊额合计；不再与商品行分摊重复相加 |
| `Cart.shippingDiscountTotal` | 作用于运费的分摊额，单独保存 |
| `Cart.total` | Shopify `cost.totalAmount`，保留原始权威金额供结账校验及既有调用方使用 |

Store 的 `subtotal` 使用 `itemsSubtotal`，无远端小计时回退到商品售价汇总。抽屉和完整购物车口径一致。

原价 $50、售价 $40 的商品，其无优惠码小计为 $40。再应用 Shopify 返回的 $4 折扣，总额为 $36（假设无其他费用）。原价与售价之间的 $10 不再扣减。Mock 分支也修复此算法，并随数量更新优惠金额。

不使用“小计减总额”倒推折扣，不将运费优惠从商品金额再减一次，不在前端重新计算 Shopify 百分比。缺失总额保持未知，明确返回的零元有效。显示币种取 Shopify 实际返回值；JP 请求不意味着商店必然返回 JPY。

运费尚未报价时显示“结账时计算”。仅凭免邮优惠码适用不能确认当前实际运费为零。预计总额、税费与优惠在 Shopify 结账再次确认。

购物车现增加独立 `displayTotal`：从商品小计减实际商品优惠，再加预计运费，明确不含税；运费未知时仅显示优惠后商品金额。不会在 `Cart.total` 上直接累加固定运费，也不会覆盖 `useCart().grandTotal` 或向 Shopify 提交本地估算。配置及动态报价见 [购物车运费](cart-shipping.md)。

## 同步和结账

- Store 内独立队列串行处理购物车写入和显式重新读取，避免跨 SSR 用户共享状态。
- 清空或替换购物车会使旧操作失效。普通第一次创建购物车允许后续已排队的加购继续使用新 ID。
- 优惠码写入前准备当前买家国家；最新响应整体更新商品、币种、金额和优惠。
- 结账等待已提交操作完成，并阻止新的商品/优惠码写入。准备当前市场后再次等待读写队列，再取得服务端验证的最新 checkoutUrl。
- 结账期间任意市场变化（包括切走再切回）均使本次导航失效；解锁后重新同步最终市场。
- 只持久化原有购物车标识及缓存商品，不另存一份可冒充远端事实的折扣状态。

## 排查

1. 确认 `NUXT_PUBLIC_USE_MOCK=false`，Storefront API 为支持新增字段的 `2026-07`。
2. 在浏览器 Network 检查 `/api/shopify/cart` 是否发出 `operation: discount`，参数是否包含完整保留列表。
3. 检查规范化响应 `discountCodes[].applicable`、`discounts` 和 `total`，不要仅以 HTTP 200 判断优惠生效。
4. 遇到同步失败使用 Refresh cart；再检查优惠商品范围、市场、最低消费和客户资格。
5. 不在日志/截图/文档中记录私有令牌或含 `?key=` 的完整购物车 ID。

官方文档：[cartDiscountCodesUpdate](https://shopify.dev/docs/api/storefront/latest/mutations/cartDiscountCodesUpdate)、[CartLineCost](https://shopify.dev/docs/api/storefront/latest/objects/CartLineCost)、[BaseCartDiscountApplication](https://shopify.dev/docs/api/storefront/latest/interfaces/BaseCartDiscountApplication)。

验收结果见 [购物车优惠码测试](shopify-cart-discounts-testing.md)。
