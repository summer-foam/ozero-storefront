# 游客付款后直接查看订单

日期：2026-09-20。

## 顾客流程

1. 顾客在 Shopify Checkout Kit 窗口完成结账，商城接收官方 SDK 的完成事件并返回本站感谢页。
2. 点击 **View order** 进入 OZERO 的 /orders/track（含日文、韩文路由），无需重新填写订单信息。
3. 完成回执包含订单 ID 和结账邮箱时，页面自动调用现有游客查单接口。启用 Managed Turnstile 时，会等待新的验证 token；需要交互时展示控件，不跳过验证。
4. 服务端核对订单 ID、订单上的邮箱和最近 60 天范围后，展示本站只读订单详情。显示真实财务状态，不把客户端完成事件当作付款证明。
5. 本标签页内刷新、离开后返回或前进后退会恢复已验证的订单快照。**Refresh order status** 重新获取最新状态；**Find another order** 清除会话并显示手动查询表单。
6. 正常关闭商城标签页后，在新标签页重新打开需要输入订单号和结账邮箱。关闭 Shopify 支付弹窗不会清除商城标签页的会话。

## 数据及权限边界

- services/shopify/checkout-kit.ts 仅从成功完成回执提取订单标签、规范化 Shopify Order GID 和结账邮箱。SDK 的来源/窗口校验保持开启。
- 回执标签可能是 Shopify confirmation number，不能当作真实订单号。自动查询优先使用订单 ID；手动查询仍使用订单号。
- POST /api/shopify/orders/track 增加可选 orderId。传入 ID 时通过 order(id: ...) 获取身份，并在详情的每一页重新校验 ID、邮箱及日期；ID 或客户端完成标记本身不能授权查询。
- 原有 Origin、JSON 大小、IP/email/global 限流、Turnstile、统一错误及 private, no-store 响应保留。凭据只进入 POST body，不进入 URL。
- utils/guest-order-session.ts 使用 sessionStorage 的 ozero:guest-order-tab:v1 保存最小回执和已验证的只读详情快照。不写 localStorage、Cookie、SDK 完整事件、验证码 token 或 Shopify 特权状态页链接。
- 已保存的详情只用于客户端恢复显示，不是服务端授权凭据。不同订单 URL 不会使用本次订单的身份或结果。并发/卸载后的旧请求不能恢复已清除的结果。
- composables/useGuestOrderPage.ts 负责页面查询和恢复；组件只接收 props、发出事件。

## 限制与异常

- 初次查单和主动更新仍可能要求 Turnstile 交互；不会自动循环重试耗尽限额。失败显示重试和手动查询入口。
- 恢复的是上次成功读取的快照。物流或付款状态的后续变化需点击更新按钮获取。
- SDK 缺少邮箱/有效订单 ID、直接访问且无当前标签页回执、或走未提供 SDK 回调的普通托管结账时，保留手动查询。不会猜测邮箱或扩大接口权限。
- 浏览器禁止 sessionStorage 时，本次未刷新的 Nuxt 内存仍可用于查询；无法保证刷新恢复。
- sessionStorage 是浏览器的标签页会话语义：“恢复已关闭标签页”、恢复浏览器会话或复制标签页，可能连同会话数据恢复/复制。这不等同于普通关闭后新开页面。浏览器关闭通知不是可靠的服务端撤销机制。
- 修改尚未部署，不把单元/组件测试当作真实新订单付款验收。

## 验证

回归覆盖 SDK 回执最小化、订单 ID/邮箱/日期不匹配拒绝、验证码不可绕过、临时存储隔离、刷新恢复、不同订单隔离、主动刷新、返回手动查单和站内感谢页链接。

新增 GraphQL 身份查询已通过 Shopify 官方 schema 校验。

- Nuxt typecheck、改动文件 ESLint、三语言 i18n 校验通过。
- 同页修改订单参数/浏览器返回的竞态先以页面测试复现，再修复并通过回归。
- 开发构建通过。原始 pnpm build:dev 被现有生产域名校验挡住；仅在命令环境设置 NUXT_PUBLIC_SITE_URL=https://ozero.cc 后成功，未修改环境文件。构建仍有依赖 sourcemap、chunk size 和 Node exports 的非阻塞警告。
- 首轮完整测试 269 文件、1847 项通过；随后新增导航及数字 ID 回归通过。最终复核中 contact-route.test.ts 的 shared client-IP header 用例一次发生 fetch: bad port（该测试使用系统分配的临时端口）；未修改联系表单代码，单独复跑该文件 20 项全部通过。最终完整重跑 **269 个文件、1849 项测试全部通过**。
- 没有提交真实付款、修改 Shopify 远端设置、提交代码或部署正式站点。

参考：[Shopify Order 查询](https://shopify.dev/docs/api/admin-graphql/2026-07/queries/order)、[Checkout Kit Web](https://shopify.dev/docs/storefronts/mobile/checkout-kit/web)。
