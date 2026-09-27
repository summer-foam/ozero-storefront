# Newsletter 优惠停用与移动端缩放

2026-09-27 已在代码中关闭 Newsletter 弹窗及 15% 欢迎优惠；站点行为需部署此版本后生效。页脚邮件订阅保留，继续将用户的明确同意写入 Shopify；部署后，订阅接口在优惠关闭期间不添加 `ozero-newsletter-welcome-v1` 标签，因此不会由该标签触发优惠欢迎邮件。

## 站点开关

`config/newsletter-offer.ts` 的 `NEWSLETTER_PROMOTION_ENABLED = false` 是优惠开关。关闭时，全局 `LazyNewsletterPopup` 不渲染，`useNewsletterPopup` 不安排延时任务、不订阅隐私状态、不监听退出意图，手动调用也不会打开弹窗。Newsletter 订阅仍可通过页脚完成。历史优惠文案和组件保留，便于将来恢复。

移动端触屏设备在 `app/assets/css/main.css` 使用 `touch-action: manipulation`，阻止浏览器双击放大，同时允许页面滚动和双指捏合缩放。未使用 `user-scalable=no` 或 `maximum-scale=1`。

## Shopify 状态

在 `gv1j1n-cf.myshopify.com` 已停用以下两个折扣码，并通过独立查询确认状态均为 `EXPIRED`：

| 折扣码 | Shopify DiscountCodeNode | 用途 |
| --- | --- | --- |
| `WELCOME15` | `gid://shopify/DiscountCodeNode/1232794648711` | Newsletter 首单优惠 |
| `OZEROTEST15` | `gid://shopify/DiscountCodeNode/1233600577671` | 15% 测试优惠 |

Shopify Flow 和 Messaging 中的“通过折扣电子邮件欢迎新订阅者”自动化在本次检查时均显示未激活。仓库中的 `shopify/newsletter/welcome-email.html` 是历史模板，仍含 `WELCOME15`，不得在折扣停用期间启用或发送。弃单挽回自动化不在本次范围。

## 恢复

1. 在 Shopify 中重新激活希望使用的折扣码，并核对使用资格、有效期及结账应用结果。测试码需单独决定是否恢复。
2. 核对欢迎邮件内容及 Flow / Messaging 工作流，确保邮件中的优惠码与有效规则一致，再启用自动化。
3. 将 `NEWSLETTER_PROMOTION_ENABLED` 改为 `true`，重新构建并部署 Nuxt 站点。该开关同时恢复弹窗触发和订阅后的欢迎标签写入。
4. 用受控邮箱确认弹窗、页脚订阅、欢迎邮件与结账优惠；避免向真实客户发送测试邮件。

## 验证

- `pnpm test test/unit/composables/useNewsletterPopup.test.ts test/unit/server/shopify-newsletter.test.ts`
- `pnpm build:dev`
- 移动端实机检查：连续双击页面不放大，双指捏合仍可缩放，页面仍可滚动。
- Shopify Admin GraphQL 按折扣码回读 `status`，确认两个码为 `EXPIRED`。

`scripts/shopify-cart-discounts-smoke.mjs` 不再默认使用 `WELCOME15`。只有准备好有效测试码并显式设置 `CART_SMOKE_DISCOUNT_CODE` 后才运行该脚本。

本次已通过 Newsletter 定向测试（2 个文件、37 项）、`pnpm typecheck` 和 `pnpm build:dev`。本地 `.env.development` 的站点 URL 不符合生产构建白名单，因此构建时仅对该命令进程临时设置 `NUXT_PUBLIC_SITE_URL=https://ozero.com`，未修改环境文件。移动端双击与双指手势仍需在实际手机浏览器中确认。
