# PDP Shopify 加购可靠性

## 行为

- PDP 提交时立即进入 loading；桌面购买面板和移动端底部按钮共享状态，提交完成前禁用，连续点击不重复提交。
- `cartStore.addItem()` 返回 `Promise<CartAddResult>`，结果为 `{ success: true }` 或 `{ success: false }`。Shopify 请求失败、空 Cart、缺少 Cart ID 均返回失败。
- 同一 Pinia 实例内，以 variant ID、数量、market country 识别相同的待处理加购并合并；不同加购依次执行，在执行时读取最新 `cartId`。成功后再次点击属于新的加购。
- 初次从 localStorage 恢复购物车时，加购会等待恢复结束，避免恢复响应覆盖加购结果。
- 只有成功返回 Cart 后才回写 ID、商品行、价格、税额与 checkout URL，并打开抽屉；不自动跳转。
- 失败不清空已有购物车。PDP 保留规格、数量，恢复按钮，在按钮附近持续显示英/日/韩本地化提示。再次点击会清除旧提示并重新进入 loading。
- 不自动重试 mutation。网络中断可能发生在 Shopify 已处理请求之后，因此提示用户先检查购物袋，再决定是否重新提交；本次不提供跨标签页或服务端幂等保证。

## 库存

Shopify 未提供库存时，`CartItem.maxQuantity` 保持缺省，不再把 10 件伪装成库存。非 mock PDP 的数量选择器使用项目 `/api/shopify/cart` 现有的单次 250 件限制作为 UI 保护上限；250 不是可售库存承诺。

已知库存按其实际值限制，且单次提交不超过 250；明确为零的库存不可提交。小数、非有限值和超范围数量会被规范化。mock 模式仍只更新本地购物车，并保留未知库存时原有的 10 件限制。

## 代码入口

- `stores/cart.ts`：异步结果、实例内去重和串行加购、等待购物车恢复。
- `composables/useProductPurchase.ts`：提交锁、失败状态、库存与数量保护。
- `components/product/ProductPurchaseAction.vue`：共享按钮、loading、`aria-busy`、错误 `role="alert"` 及关联描述。
- `components/product/ProductPurchasePanel.vue`、`app/pages/product/[slug].vue`：桌面/移动端使用同一操作组件。
- `i18n/locales/{en,ja,ko}/commerce.json`：新增加载和失败提示。

## 验证

核心回归测试先复现了重复创建、错误被吞和库存误限，再验证修复。当前相关测试共 22 项：store 10 项、购买 composable 11 项、桌面/移动共用反馈 1 项。

```bash
pnpm test test/unit/stores/cart.test.ts test/unit/composables/useProductPurchase.test.ts test/unit/components/product/ProductPurchasePanel.test.ts
pnpm test
pnpm build:dev
pnpm i18n:check
```

2026-09-08 验证记录：

- 全量测试：513 通过、32 失败（122 个文件）。本次相关用例通过；失败位于未修改的 Tarbo mock、翻译/组件等测试。Tarbo mock 没有提供生产 client 使用的 `useNuxtApp`；多个组件测试输出 `copy.*` key，导致文案/选择器断言失败。
- 修改的 TS/Vue 文件及测试定向 ESLint：通过。
- `pnpm i18n:check`：被未修改的 `app/pages/checkout.vue` 静态标题 `Checkout could not be prepared` 阻挡；本次新增的翻译未报告缺失。
- `pnpm build:dev`：通过，客户端、SSR 与 Nitro 服务端均完成。输出包含现有 localhost 站点配置、chunk 大小及依赖弃用警告。

单元测试使用受控网络响应。范围不含购物车数量更新/删除操作的并发协调。

## 完整 Shopify ID 校验修正

真实 Shopify Cart ID 带有 `?key=...`；实际返回的 CartLine ID 带有 `?cart=...`。原来共用的纯 GID 正则拒绝这两种格式，导致创建成功后再次加购、恢复、修改和删除被本地接口以 400 拒绝。

`server/utils/shopify/cart.ts` 现在单独校验 Cart / CartLine 的资源类型和参数格式，原样保留完整 ID，不截断、解码或剥离查询参数；不再对不透明购物车 token 假定固定字符集或 500 字符长度。ProductVariant ID 仍沿用原校验。官方说明见 [Shopify Cart ID](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage#cart-id)。

新增服务端回归覆盖完整 ID 在 get/add/update/remove/discount/buyerIdentity/deliveryAddress 中的传递、长 token、错误资源、空参数和控制字符。

可显式执行真实接口测试：

```bash
node scripts/shopify-cart-smoke.mjs --live
```

该脚本通过本地 Nuxt API 选择可售变体，创建独立测试 Cart，再验证同一 Cart 加购数量 1→2、恢复读取、数量更新为 1，最后删除该测试 Cart 的商品行。不访问浏览器现有购物车，不下单，不输出密钥或 checkout URL。可用 `CART_SMOKE_BASE_URL` 指定测试服务地址。

2026-09-08 真实接口验证：上述完整链路通过。排查期间前两次测试的清理请求仍返回 400，留下两个独立测试 Cart（各 2 件），均未下单；最后一轮测试商品已清理。

本轮最终验证：Cart 服务端、Shopify service、Pinia store、PDP composable 和操作组件共 5 个测试文件、50 项测试全部通过；`pnpm build:dev`、修改文件的定向 ESLint 和 `git diff --check` 通过。测试与构建需顺序运行，避免争用 Nuxt 生成文件。上文全量测试的既有失败未在本轮扩展修复。

实施计划见 [2026-09-08-pdp-cart-reliability.md](superpowers/plans/2026-09-08-pdp-cart-reliability.md)。
