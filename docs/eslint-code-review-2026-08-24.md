# ESLint 与代码审查报告（2026-08-24）

## 范围与结论

本次检查覆盖 Nuxt 页面、组件、composable、Pinia store、`services/api`、adapter、Nuxt server route 与单元测试。检查方式包括：

- `pnpm lint`
- `pnpm typecheck`
- `pnpm test`
- CodeGraph 调用链检查
- 对认证、购物车、结账、支付与游客订单链路进行人工代码审查

初始 ESLint 结果为 **79 项（67 errors、12 warnings）**，没有 parser error 或无法解析的 TypeScript/Vue 语法错误。已直接修复确认不会改变业务结果的项目；业务逻辑、支付状态、金额口径和授权问题均未修改，等待确认。

## 已安全修复

- 为联系表单、结账联系信息、配送地址、配送方式和评论筛选控件补齐显式标签关联。
- 将联系表单的 `catch (error: any)` 收窄为 `unknown`，保留原运行时分支。
- 删除 `useAuth` 中两个未使用的类型导入。
- 合并 Newsletter 弹窗两个等价的无参数 emit 类型签名。
- 将三个 server route 的请求体从 `Record<string, any>` 改为 `Record<string, unknown>`。
- 清理认证测试中的显式 `any` 与动态 `delete` lint 错误。

## 等待确认的 Bug

### BUG-01（Critical）：非 mock 环境仍伪造支付成功

证据：

- `server/api/checkout/create.post.ts` 和 `server/api/payment/express.post.ts` 始终调用 `buildMock*Response`；`useMock` 只改变响应中的 `mock` 标记。
- `server/utils/checkout-payment-contracts.ts:65` 无条件返回 `status: 'succeeded'`。
- `server/api/payment/status.get.ts` 不校验支付 ID、订单号或支付网关结果。

影响：当 `NUXT_PUBLIC_USE_MOCK=false` 时，页面仍可能把本地伪造结果显示为真实安全支付成功，未付款订单也可能呈现为已确认。

建议方向：非 mock 时必须调用真实服务端支付/订单接口；未接通时应 fail closed（返回 501/503 或明确的 pending），不能返回成功。

### BUG-02（Critical）：折扣被重复扣减

证据：

- `stores/cart.ts:24` 的 subtotal 已按销售价 `price * quantity` 计算。
- `utils/cart.ts` 又把 `(originalPrice - price) * quantity` 计入 discount。
- `composables/useCart.ts:32` 与 `composables/useCheckout.ts:105` 再从销售价 subtotal 中扣除该 discount。

例子：原价 50、售价 40、优惠券 4、运费 6.99；正确总额应为 42.99，当前测试固化的结果是 32.99。

影响：购物车、结账与快捷支付金额可能被低估。

建议方向：明确 subtotal 口径。若 subtotal 使用销售价，则 total 只应再扣优惠券；若需要展示商品折扣，应以原价 subtotal 为基准。

### BUG-03（Critical）：服务端信任浏览器提交的金额与购物车内容

证据：

- `stores/cart.ts` 直接接受未校验的 localStorage 购物车对象。
- `composables/useCheckout.ts:214`、`:254` 把客户端计算的 amount/total 直接提交。
- 本地 checkout/payment server route 直接 `Number(body.total/body.amount)` 后写入响应，没有按 SKU 从可信价格源重算。

影响：用户可修改 localStorage 或请求体中的价格、数量、币种和总额；一旦这些 route 接入真实支付而仍沿用该信任边界，会形成直接金额篡改漏洞。

建议方向：服务端只接受 SKU、数量、优惠码和配送选择；价格、库存、折扣、税费与总额必须由服务端重算并校验币种。

### BUG-04（High）：优惠券进入结账后丢失

证据：

- `composables/useCart.ts:22` 把 `appliedCoupon` 保存在页面级 composable ref 中。
- `composables/useCheckout.ts:105` 固定以优惠券金额 `0` 计算折扣。
- 页面导航后不会复用购物车页的 `useCart()` 实例。

影响：购物车显示优惠券已应用，但结账/支付金额不包含优惠券，可能导致实际收取金额高于用户预期。

建议方向：把已验证优惠券状态放入结账状态/store，并在下单时由服务端重新验证。

### BUG-05（High）：快捷支付绕过购物车价格/库存对账

证据：`app/pages/cart.vue:183-184` 直接调用 `useCheckout().startExpressCheckout()`；标准 checkout 会先执行 `useCart().reconcile()`，快捷支付没有。

影响：快捷支付可能使用过期价格、下架 SKU 或超库存数量。

建议方向：所有支付入口共享同一个服务端 checkout-session 创建流程，并在创建会话前强制对账。

### BUG-06（High）：游客订单详情页暴露状态变更操作，缺少前端授权边界

证据：

- `/orders/[orderNumber]` 将 email 设为可选，并以 `context: 'standalone'` 加载订单。
- 独立订单页和游客查询页都暴露 `confirmReceipt`。
- `composables/useOrderDetail.ts:112` 确认收货只提交订单号。

影响：如果后端端点没有严格验证登录用户或“订单号 + 邮箱/安全码”的所有权，知道订单号的人可能读取订单信息或确认他人收货。即便后端会拒绝，前端也错误地向未授权上下文提供敏感操作。

建议方向：游客详情强制订单号 + 邮箱/安全码校验；确认收货仅允许已认证且拥有订单的用户，授权必须由服务端执行。

### BUG-07（High）：重置密码通过 GET query 发送新密码

证据：`services/api/auth.ts:64-72` 把 email、securityCode 和新 password 放入 GET 查询参数。

影响：密码可能进入浏览器历史、代理/服务器访问日志、APM、错误报告与 Referer 链路。

建议方向：通过同源 server route 使用 POST body 代理到后端；同时推动后端提供不在 URL 中传递密码的接口。

### BUG-08（Medium）：登录成功后的购物车合并失败会被显示成“登录失败”

证据：`composables/useAuth.ts:38-44` 先保存 session，再 await 游客购物车合并；合并异常会让登录 Promise reject，但认证状态已写入。

影响：用户看到登录失败，实际却已登录；重试可能产生重复请求或状态混乱。注册自动登录也存在同样问题。

建议方向：把购物车合并作为可重试的独立步骤，失败时保留登录成功并给出非阻断提示。

### BUG-09（Medium）：注销 API 失败后不会执行默认跳转

证据：`composables/useAuth.ts:63-71` 在 `finally` 中清本地 session，但 API 异常会继续抛出，`try/finally` 后的 `navigateTo` 不会运行。

影响：用户已在本地注销，却停留在账户页，并产生未处理的 Promise rejection（Dashboard 调用方没有 catch）。

建议方向：记录远端注销失败，但始终完成本地注销与登录页跳转。

### BUG-10（Medium）：推荐商品/运费请求失败会阻止购物车对账

证据：`app/pages/cart.vue:205-211` 先 `Promise.all(loadShipping, loadRecommendations)`，只有两者都成功后才执行 `cart.reconcile()`。

影响：非关键推荐服务失败会跳过关键的价格与库存校验。

建议方向：对账独立执行；推荐和运费使用 `Promise.allSettled` 或各自错误状态，不得成为对账前置条件。

### BUG-11（Medium）：`shipped` 被映射为 `delivered`

证据：`services/adapters/order.adapter.ts:44` 把 `shipped`、`in transit`、`awaiting receipt` 和 `delivered` 全部返回为 `delivered`；`:62` 因此提前开启 after-sales。

影响：运输中的订单显示为已送达，并可能提前开放售后操作。

建议方向：分别映射 `shipped` 与 `delivered`，并根据已确认的 Tarbo 状态码设置动作权限。

### BUG-12（Medium）：只有 paymentId 的支付回跳不会加载订单详情

证据：`app/pages/payment/success.vue:210-219` 的订单详情只按初始 query 中的订单号加载；状态轮询可能在 `:243` 后返回订单号，但没有 watcher 或后续加载调用。

影响：PayPal/Stripe 只返回 paymentId 时，页面能显示支付状态和订单号，却永远不加载订单明细。

建议方向：在状态结果首次提供 orderNumber 时触发一次订单详情加载，并避免重复请求。

### BUG-13（Medium）：`useAuth()` 暴露的是状态快照而不是响应式引用

证据：`composables/useAuth.ts:82-86` 直接返回 Pinia store 已解包的 `currentUser/token/isAuthenticated` 值。

影响：调用方在同一 composable 实例中完成登录/注销后，读取这些属性可能仍得到创建实例时的旧值；现有测试没有覆盖“登录前创建实例，登录后读取”的情形。

建议方向：使用 `storeToRefs(authStore)` 返回响应式引用，或只暴露 store 本身并统一调用约定。

### BUG-14（测试可靠性）：全量测试曾出现疑似跨文件状态污染

证据：

- 第一次全量 `pnpm test`：309/310 通过，`useCurrency` 默认值测试收到空字符串而不是 `USD`。
- 单独运行 `test/unit/composables/useCurrency.test.ts`：3/3 通过。
- 修改后再次全量运行：69/69 文件、310/310 用例通过。

影响：当前无法稳定复现，但同一代码状态下出现过一次套件级失败；如果再次出现，会使质量门禁间歇性失败。

建议方向：检查 Nuxt `useCookie` 状态在测试文件/环境间的缓存，给该测试创建独立 app/context，或在 beforeEach 中同时重置 Nuxt cookie state，而不只删除 `document.cookie`。

## 剩余 ESLint 项

剩余项暂不自动修改，因为需要业务/类型边界决策：

- adapter 与 API client 的 `no-explicit-any`：应统一引入 `unknown`、`isRecord/asRecord` 与可靠的 DTO/适配器边界，避免只做类型断言掩盖问题。
- `SearchModal` 的 `autofocus`：需要决定打开搜索时的焦点管理和无障碍体验，属于交互行为修改。
- 可选 prop 的 default warnings：需要逐组件确认 `undefined` 是否具有业务含义，再决定默认值。

## 验证记录

- `pnpm lint`：初始 79 项（67 errors、12 warnings）；最终 48 项（36 errors、12 warnings）。剩余项见上一节，因此 lint 退出码仍为 1。
- `pnpm typecheck`：通过。
- `pnpm test`：最终 69/69 文件、310/310 用例通过；之前出现过一次间歇性失败，见 BUG-14。
- `pnpm build:dev`：通过。沙箱内首次因 `readlink C:\\Users\\Ryo` 权限限制失败；沙箱外复跑成功。Google Fonts metadata 获取失败和依赖弃用信息均为非阻断 warning。
