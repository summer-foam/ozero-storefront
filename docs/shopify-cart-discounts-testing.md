# Shopify 购物车优惠码验证

## 自动测试

覆盖：划线价不重复扣减、实际商品/运费分摊、市场币种、缺失/零元总额、有效/无效优惠码、保留其他码、移除失败、恢复状态、数量重算、重复提交、结账等待、清空后迟到响应、市场切换和 UI 可访问反馈。

常规命令：`pnpm test`、`pnpm typecheck`、`pnpm i18n:check`、`pnpm build:dev`，以及对修改文件的 ESLint。

此 Windows 会话中 `pnpm exec vitest` 无法解析已安装的 vitest，使用等价入口 `node node_modules/vitest/vitest.mjs run --maxWorkers=4`。沙箱限制 esbuild 读取父目录，测试/构建经自动审批后在本机运行。

## 实际 Storefront 联调

运行：`node scripts/shopify-cart-discounts-smoke.mjs --live`。

脚本读取 `.env.development`，可用 `CART_SMOKE_ENV_FILE` 指定其他环境文件。运行前必须设置有效的 `CART_SMOKE_DISCOUNT_CODE`；`WELCOME15` 和 `OZEROTEST15` 已于 2026-09-27 停用，不能再作为测试码。`CART_SMOKE_COUNTRY` 默认为 US。脚本创建独立购物车，最后清空；不读取浏览器购物车，不创建优惠规则，不提交支付。

2026-09-10 实测：

| 场景 | 结果 |
| --- | --- |
| US 商品一件 | USD 25.66，WELCOME15 实际优惠 3.84，总额 21.82 |
| US 商品两件 | USD 51.32，实际优惠 7.69，总额 43.63 |
| JP 商品一件 | 实际返回 USD 29.00，优惠 4.35，总额 24.65 |
| JP 商品两件 | 实际返回 USD 58.00，优惠 8.70，总额 49.30 |
| 随机无效码 | 没有被报告为已应用 |
| 重新查询 | 优惠码状态和总额保持一致 |
| 移除全部优惠码 | 返回空码列表 |
| checkoutUrl | 存在新的 HTTPS 地址；未提交结账或支付 |
| 清理 | 两个独立测试购物车均已清空 |

JP 返回 USD 是当前商店配置的实际响应；JPY 金额/显示通过构造的单元测试覆盖。免邮码、限定客户资格、多个可组合有效码没有使用商家真实规则逐一实测，使用自动化响应场景覆盖，不宣称已实测这些配置。

Shopify 技能自带 validator 固定 `2026-04` schema，无法识别 `2026-07` 的 `discountApplications` 类型。已核对官方 2026-07 文档，并通过目标 Storefront API 实际执行共享查询与优惠码 mutation，确认新增字段被接受；未为迎合旧 schema 降级字段。

## 检查记录

- 最终全量 Vitest：173 个文件、935 个用例通过（含最终市场恢复和优惠码列表边界回归）。
- Nuxt typecheck：通过。
- 修改文件 ESLint：通过。
- 最终 `build:dev` 等价命令：通过，Nuxt 输出 Build complete，退出码 0。使用本机 Windows 环境构建。
- i18n 全局检查：已有 `commerce.search.resultCount` 英文三处 `{count}` / 日文一处 `{count}` 不匹配；该字段不在本次差异中。新增优惠码词条英日参数一致。
- `git diff --check`：通过。

## 浏览器实测记录

2026-09-10 在非 Mock 的本地开发站点和 Shopify Hosted Checkout 验证：

- 从空购物车加入一件实际商品，WELCOME15 成功：小计 USD 25.66，优惠 3.84，总额 21.82。
- 添加无效码时，WELCOME15 与优惠金额保留，无效码和错误反馈可见；刷新后两码状态及金额恢复。
- 可单独移除无效码；未知运费显示结账时计算；成功跳转 Shopify 结账。
- **结账优惠尚未通过真实规则验收**：Hosted Checkout 移除 WELCOME15，并显示商品 25.66 + 运费 1.49 = 27.15；在 Shopify 原生优惠框手动输入同一码，也提示“您目前无法使用 WELCOME15 折扣码”。返回购物车重新应用时 Storefront 仍可能报告适用，因此两端存在当前条件下的适用性差异。
- 代码使用 Shopify 返回的完整 checkoutUrl，未剥离参数；仅凭上述结果不能断定是客户资格、销售渠道或其他商店限制，需要结合该码规则核对。未修改商家优惠规则，也未将这次购物车成功标记为结账优惠成功。
- Shopify 页面同时提示商店当前无法接受付款；没有提交订单或支付。
- 本次浏览器测试添加的优惠码和商品已移除，购物车恢复为空。

真实浏览器未逐项执行离线重试和市场切换；相应路径由自动化测试覆盖。

## 后续 Admin 规则核对

2026-09-10，用户要求在 Shopify 后台增加 WELCOME15 后，通过 Admin API 只读核对，确认同名码已存在且为 ACTIVE，整单 15%，无结束日期，每位客户限用一次。客户范围为 `OZERO Newsletter - first order` 分组，规则为 `number_of_orders = 0 AND customer_tags CONTAINS 'ozero-newsletter-welcome-v1'`。

因此修改前该码不是所有客户通用；之前原生结账拒绝的现象有对应的资格限制需要核对。此查询未读取测试客户的分组成员状态，不能据此声称已证明具体拒绝原因。

用户随后明确要求“改为所有客户可用，仍限每人一次”。已更新现有 WELCOME15 的 `context.all = ALL` 和 `appliesOncePerCustomer = true`，未重复创建。Admin mutation 无 userErrors，独立重新查询确认 `DiscountBuyerSelectionAll`、ACTIVE、整单 15%、每位客户限用一次、无结束日期。此处验证了后台规则保存，尚未重新执行修改后的 Hosted Checkout 浏览器验收。

## 2026-09-15：恢复订阅首单限制

按用户要求，将现有 WELCOME15 恢复为仅 `OZERO Newsletter - first order` 分组可用，分组条件保持 `number_of_orders = 0 AND customer_tags CONTAINS 'ozero-newsletter-welcome-v1'`。此前「所有客户可用」的记录仅代表 2026-09-10 的历史配置。

Admin mutation 返回 `userErrors: []`，随后独立回读确认 `DiscountCustomerSegments` 仅包含原分组 `gid://shopify/Segment/515145859207`；ACTIVE、整单 15%、每客户一次、无最低金额、无到期日、不叠加均保留。此次未重新进行 Hosted Checkout 浏览器验收，历史匿名购物车折扣成功记录不代表当前规则下的结账资格。

## 测试优惠码 OZEROTEST15（2026-09-15）

已在 `gv1j1n-cf.myshopify.com` 创建测试码 `OZEROTEST15`，资源 ID 为 `gid://shopify/DiscountCodeNode/1233600577671`。

| 设置 | 值 |
| --- | --- |
| 优惠 | 全商品 15%，无最低金额 |
| 客户范围 | 所有客户，无需 Newsletter 订阅 |
| 使用次数 | 全店总计 10 次，同一客户可重复使用 |
| 有效期 | 2026-09-15 03:23:33 UTC 起，无固定到期日 |
| 叠加 | 不与商品、订单或运费折扣叠加 |

创建 mutation 返回 `userErrors: []`；独立 Admin 查询确认 ACTIVE、`DiscountBuyerSelectionAll`、`AllDiscountItems`、`percentage: 0.15`、`usageLimit: 10`、`appliesOncePerCustomer: false`、`endsAt: null`，查询时使用次数为 0。此处验证后台规则保存，尚未用新码进行真实购物车 / Hosted Checkout 浏览器验收。

运行现有 smoke 脚本时，将 `CART_SMOKE_DISCOUNT_CODE` 设置为 `OZEROTEST15`；脚本未指定时仍默认 `WELCOME15`，其订阅首单限制不适合匿名客户的通用折扣测试。

## 页面手动验收步骤

1. 开启非 Mock 开发服务，添加真实商品并进入购物车。
2. 应用 OZEROTEST15，核对请求、已有码、折扣和 Shopify 总额；验收订阅首单资格时再使用 WELCOME15。
3. 输入无效码，确认已有成功码及失败反馈均可见。
4. 改数量并刷新，确认状态和总额重新同步。
5. 移除指定码，确认其他码不被意外删除；无运费报价时显示结账时计算。
6. 模拟离线后移除，确认错误可见、恢复网络后 Refresh cart 能恢复。
7. 点击结账，确认转往新鲜服务端验证的 Shopify 地址；停留在结账，不提交订单。
