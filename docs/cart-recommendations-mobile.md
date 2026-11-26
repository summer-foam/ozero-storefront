# Cart 移动端结账与推荐商品布局

Cart 页在手机宽度下优先展示结账信息，并将优惠码收进 Summary；**Recommended additions** 使用横向滑动卡片轨道。桌面端保持商品与结账双栏布局，推荐商品仍为四列网格。

## 内容顺序

- 手机端依次展示购物车商品、配送信息与 Summary/Checkout、Recommended additions、Saved Items，用户无需先越过推荐商品即可结账。
- 桌面端保持购物车商品与推荐商品位于左栏，Summary 位于右侧并随页面滚动保持可见。
- 优惠码位于 Summary 的金额明细与预计总额之间，默认显示为 **Add a promo code** 折叠入口；展开后输入框与 Apply 按钮单行排列，并使用适合触控的高度。
- 已应用或不可用的优惠码持续显示并可移除；错误会自动展开输入区，成功应用后输入区自动收起。

## 布局规则

- 小于 `lg`：轨道使用原生横向滚动和 `scroll-snap`，隐藏可见滚动条；手机卡片宽度为 `72vw`，让下一张卡片露出一部分，`sm` 起固定为 `18rem`。
- `lg` 及以上：轨道恢复四列 Grid，不产生横向溢出。
- Cart 主内容列设置 `min-w-0`，避免 Grid 子项的默认最小内容宽度被横向卡片撑开，确保滚动发生在推荐轨道内部。
- 每张推荐商品卡与对应的骨架卡使用纵向 Flex 列布局（`flex min-w-0 flex-col gap-3`），并将底部 `+ Add` 按钮（及骨架按钮）设置 `mt-auto`；标题保持完整展示且价格紧跟标题下方，不同标题行数下同行所有卡片按钮仍对齐在同一底线。收藏页（`app/pages/account/favorites.vue`）底部 Remove 按钮同步沿用同一布局规则。
- 推荐数据加载中的四张骨架卡使用同一套响应式尺寸，避免内容加载完成时布局跳变。

实现沿用首页 `NewArrivalsSection` 的横向列表规则，商品数据、分析列表标识和点击行为均未改变。

## 验证

浏览器回归脚本使用隔离的浏览器存储并拦截 `/api/**`，不会访问 Shopify 或修改真实购物车：

```bash
python scripts/cart-recommendations-browser-check.py --base-url http://127.0.0.1:3109
```

脚本覆盖：

- 390 × 844：Checkout 位于推荐商品之前；优惠码默认收起、可展开且输入区不超出视口；四张不同标题长度的商品卡横向溢出、72vw 卡宽、下一张露出、`scroll-snap`、实际滚动及四个 `+ Add` 按钮底线对齐。
- 1440 × 1000：四列 Grid、无横向溢出、四个 `+ Add` 按钮底线对齐。

2026-09-16 本地验证：390px/1440px 浏览器回归通过；完整 Vitest 为 245 个测试文件、1,448 个测试通过；Nuxt typecheck、i18n 检查及 `pnpm build:dev` 通过。
2026-11-26 按钮对齐回归验证：新增 `CartRecommendations` 单元测试并通过；390px/1440px Playwright 浏览器回归（含长短标题混排与按钮坐标对齐断言）、ESLint 与 `pnpm typecheck` 通过。
