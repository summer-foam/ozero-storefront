# 购物车收藏与修改规格

购物车的 **Save for later** 复用现有 Wishlist，收藏确认成功后移除当前购物车条目；**Edit** 在购物车内打开规格弹窗，预选当前颜色、尺码，保留数量并同步 Shopify 返回的价格。

## 顾客行为

- 游客直接保存到当前浏览器的 Wishlist；已登录顾客保存到已有账号收藏。无需先登录才能使用游客收藏。
- 收藏沿用商品级语义，只保存 Product ID，不保存尺码、颜色或购买数量。同一商品重复保存不会取消收藏。
- 收藏失败时不删除购物车条目。收藏成功但移除失败时保留收藏和原条目，显示提示；刷新购物车后可重试。
- 移动按购物车 line ID 定位，只移除点击的条目。移走最后一件商品后仍显示 **View Wishlist** 入口，链接到当前语言的 `/account/favorites`。
- 编辑弹窗复用颜色、尺码选择器；有额外规格导致颜色和尺码无法唯一确定 SKU 时，显示完整规格名称列表。
- 未改变规格、缺货或已知库存不足时禁用确认。取消或关闭弹窗不会写入购物车。
- 确认时保留该条目的数量，通过 Shopify 原条目更新接口替换 variant。目标 SKU 已在购物车中时，以 Shopify 返回的合并结果为准。
- 显示的价格、图片、优惠及总额在成功后全部采用服务端返回购物车。更新失败时保留原条目和弹窗；**Try again / 再試行** 先恢复服务端购物车，再重新读取规格。
- 如果 Shopify 因库存变化调整了数量，采用其实际返回结果，但不会提示普通更新成功；弹窗明确提示数量已调整，要求重新检查。数量比较包含购物车中已有的同规格条目，避免合并后漏算。
- 保存或规格更新期间阻止重复操作和发起结账。切换市场、关闭弹窗或清空购物车后，过时的查询／写入结果不会重新覆盖新的购物车。

Mock 模式可使用目录 fixture 编辑规格；Wishlist 仍沿用既有 Shopify Product ID 限制，mock 商品的收藏按钮禁用。真实账号收藏的配置和同步行为见 [Wishlist 文档](shopify-wishlist.md)。

## 实现位置与接口

| 层 | 文件与职责 |
|---|---|
| 页面 | `app/pages/cart.vue`：绑定保存、编辑动作，显示错误和 Wishlist 入口 |
| UI | `components/cart/CartVariantEditor.vue`：规格预选、价格展示、确认／取消／重试；组件不调用 API |
| 页面状态 | `composables/useCartItemActions.ts`：协调 Wishlist、购物车写入、加载状态与异步结果失效 |
| Wishlist | `stores/wishlist.ts`：`setSaved` 返回确认结果，保留原有游客及账号存储流程 |
| 购物车 | `stores/cart.ts`：`updateVariant`、`removeLine` 加入现有写入队列，等待远端确认后替换本地状态 |
| 商品查询 | `useProductDetail.fetchById` → `getShopifyProductById` → catalog 服务 → adapter → `ProductDetail` |

`GET /api/shopify/catalog?operation=product&productId=gid://shopify/Product/…&country=US&language=EN` 支持按商品 ID 读取编辑选项。ID 必须为 Product GID，不能同时提供 handle；原 PDP 的 handle 查询保持兼容。ID 查询按游标读取完整规格列表，重复游标或超出分页保护范围时返回错误，不展示截断列表。适配后的 `ProductVariant.title` 用于区分额外规格。

`POST /api/shopify/cart` 的 `update` 操作接受可选 `variantId`，映射为 `CartLineUpdateInput.merchandiseId`。未提供时保持原来的数量更新语义。Cart ID 和 line ID 中的 Shopify 参数完整保留。

相关官方接口：[CartLineUpdateInput](https://shopify.dev/docs/api/storefront/2026-07/input-objects/CartLineUpdateInput)、[product 查询](https://shopify.dev/docs/api/storefront/2026-07/queries/product)。

## 自动化验证

本次运行结果：

- 完整 `pnpm test`：175 个文件、957 项测试通过，包含复查补充的失败提示不隐藏购物车、空购物车无结账入口、库存数量调整提示回归。
- `pnpm typecheck` 与修改范围 ESLint 通过。
- `node scripts/i18n-check.mjs` 仍报告既有 `commerce.search.resultCount` 英日复数插值计数差异；新增购物车文案未报告问题。
- `pnpm build:dev` 通过。
- Chromium：1440px 桌面、390px 手机、390px 日语手机通过；覆盖预选、缺货禁用、更新失败及重试、数量／价格、刷新恢复、取消、收藏后移除失败及重试、Wishlist 跳转，无浏览器脚本错误。
- 实际配置的 Shopify Storefront API：独立测试购物车完成按商品 ID 读取、规格替换保留数量、替换到已有 SKU 后数量合并、服务端恢复；测试结束清空了该测试购物车。未创建订单或修改顾客收藏。

浏览器脚本使用临时浏览器存储与拦截的 API 响应，和真实 Shopify 接口验证分开运行。真实账号收藏失败路径有单元测试覆盖；真实邮箱登录和跨设备账号同步仍按 Wishlist 文档验收。

```powershell
pnpm test
pnpm typecheck
pnpm build:dev

# 新终端启动本机构建预览，避免使用已登录的浏览器购物车。
$env:NITRO_PORT = '3099'
$env:NITRO_HOST = '127.0.0.1'
node --env-file=.env.development .output/server/index.mjs

# 需安装 Python Playwright 和 Chromium；不写入真实购物车。
python scripts/shopify-cart-actions-smoke.py --base-url http://127.0.0.1:3099

# 显式启用后创建自己的 Shopify 测试购物车，并在 finally 中清空。
# 需要配置有效的 Storefront API 和至少两个可售规格的商品。
node scripts/shopify-cart-variant-smoke.mjs --live
```

浏览器截图保存在 gitignored 的 `test-results/cart-actions/`。真实接口脚本可通过 `CART_SMOKE_BASE_URL` 指定预览地址；不会输出 cart secret、访问令牌或 checkout URL。

Shopify 技能内置校验器使用 2026-04 schema，完整购物车查询中的既有 2026-07 `discountApplications` 字段会被旧 schema 拒绝；该字段已核对 [2026-07 官方 Cart 文档](https://shopify.dev/docs/api/storefront/2026-07/objects/Cart)，并通过上面的真实接口验证。新增的商品查询与规格更新核心 mutation 均通过内置 schema 校验；商品查询只有既有 `ProductOption.values` 的弃用提示。
