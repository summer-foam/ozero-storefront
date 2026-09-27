# Shopify Newsletter 订阅与欢迎邮件

> 2026-09-27：`WELCOME15` 和 `OZEROTEST15` 在 Shopify 中均已停用，状态为 `EXPIRED`。Newsletter 弹窗和欢迎标签写入已在代码中关闭、待部署生效；页脚订阅仍可使用。以下部分记录原有接入和规则；当前状态见 [Newsletter 优惠停用](newsletter-promotion-disabled.md)。

## 当前接入

Newsletter 弹窗通过 `useNewsletterSubscription → services/api/newsletter → POST /api/shopify/newsletter` 提交 JSON `{ email, consent: true }`。服务端使用 Shopify Admin GraphQL 2026-07；不再调用 Tarbo `/Home/Subscribe`。

用户明确点击订阅后，服务端以邮箱精确查找客户，新建或更新为 `SUBSCRIBED / SINGLE_OPT_IN`，记录同意时间。已有订阅不重复更新时间；曾退订的客户在本次明确提交后重新订阅。

确认营销状态已写入后，单独调用 `tagsAdd` 添加 `ozero-newsletter-welcome-v1`，保留其他标签。该标签供 Shopify Flow 触发欢迎邮件。标签已存在时不重新添加；重新订阅也不重发欢迎邮件。标签写入失败返回错误，用户重试可补齐步骤。并发创建同一邮箱失败时会重新精确查找客户。

接口成功只表示订阅和欢迎触发标签已保存，**不表示邮件已经投递**。邮件发送由 Shopify Flow / Messaging 完成，应单独查看流程运行记录和收件结果。

## 店铺资源（2026-09-09）

- 店铺：`gv1j1n-cf.myshopify.com`。
- 专用应用：OZERO Newsletter，Client ID `04c0625f05fb96449ffc880ed3f38e56`；[开发后台](https://dev.shopify.com/dashboard/233898346/apps/420942938113)。
- 应用配置：[`shopify/newsletter/shopify.app.toml`](../shopify/newsletter/shopify.app.toml)，已发布并安装客户读写权限版本。已验证 Client credentials 换取令牌成功；本地私有环境文件已配置。
- 首单分组：`gid://shopify/Segment/515145859207`，条件为 `number_of_orders = 0 AND customer_tags CONTAINS 'ozero-newsletter-welcome-v1'`。
- 优惠码：`WELCOME15`，`gid://shopify/DiscountCodeNode/1232794648711`，已创建并验证为 ACTIVE。
- 规则：全商品首单 15% off，限上述分组，每客户一次，不与商品、订单或运费折扣叠加，无最低金额和固定到期日。结账邮箱必须与订阅邮箱一致。分组更新由 Shopify 处理，可能不是即时完成。
- 欢迎邮件 HTML 已准备。店铺管理员已确认安装 Flow 和 Messaging，并随后确认 Flow 已启用；具体工作流触发条件、邮件内容和实际投递尚待核验。
- 管理员要求使用其正在运行且已登录的 Chrome。当前会话缺少 Chrome 插件所需的连接工具，尚未读取该浏览器中的工作流配置；此前独立自动化浏览器的人机验证状态不代表管理员当前 Chrome 的登录状态。

## WELCOME15 规则恢复（2026-09-15）

已按要求将现有 `WELCOME15` 从所有客户可用恢复为仅 `OZERO Newsletter - first order` 分组可用。分组条件保持 `number_of_orders = 0 AND customer_tags CONTAINS 'ozero-newsletter-welcome-v1'`，结账使用订阅时的邮箱。

通过 Shopify CLI / Admin GraphQL 2026-07 更新现有优惠码的 `context.customerSegments`，mutation 返回 `userErrors: []`；随后独立重新查询，确认客户范围为 `DiscountCustomerSegments`，且仅包含分组 `gid://shopify/Segment/515145859207`。ACTIVE、整单 15%、每客户一次、无最低金额、无固定到期日及不叠加规则均保留。

这里恢复的是原有「欢迎标签 + 首单」规则，分组没有额外检查当前营销订阅状态。验证范围为后台配置保存与独立回读；未执行真实 Hosted Checkout 资格验收或提交订单。

## 服务端凭证

凭证全部放在 Nuxt 私有 `runtimeConfig.shopify`，不可放到 `NUXT_PUBLIC_*`。本地使用 gitignored `.env.development`；生产部署必须另行设置以下环境变量。

| 变量 | 说明 |
|---|---|
| `NUXT_SHOPIFY_STORE_DOMAIN` | 当前店铺的 myshopify.com 域名 |
| `NUXT_SHOPIFY_ADMIN_API_VERSION` | `2026-07` |
| `NUXT_SHOPIFY_ADMIN_CLIENT_ID` | 已安装的自有应用 Client ID |
| `NUXT_SHOPIFY_ADMIN_CLIENT_SECRET` | 对应应用 Client secret |
| `NUXT_SHOPIFY_ADMIN_API_TOKEN` | 可选：已有有效 offline Admin token；设置时优先使用 |

Client credentials 方式要求应用与店铺属于同一 Shopify 组织，且应用已安装并获批 `read_customers,write_customers`。服务端按有效期缓存令牌，在到期前重新获取；同一进程内并发请求共享令牌获取。旧的无过期 offline token 也可直接配置。

`shopify store auth` 授权的是 **Shopify CLI Connector App**，用于店铺配置操作，不能替代 Newsletter 应用安装，不能把 CLI online token 当作网站长期凭证。Shopify 要求的客户数据访问条件同样必须满足。

配置发布命令：

```bash
shopify app config validate --path shopify/newsletter --json
shopify app deploy --path shopify/newsletter --allow-updates
```

## 欢迎邮件流程

先在当前店铺安装 [Shopify Flow](https://apps.shopify.com/flow) 和 [Shopify Messaging](https://apps.shopify.com/shopify-messaging)，完成发件人配置，再建立流程：

1. 名称：`OZERO Newsletter — welcome with WELCOME15`。
2. Trigger：`Customer tags added`。
3. 条件：**本次新增的 Tags** 包含 `ozero-newsletter-welcome-v1`。不要只判断客户全部标签，否则其他标签变化也可能触发。
4. 条件：客户当前邮件营销状态仍为 `SUBSCRIBED`。
5. Action：Shopify Messaging 的 `Send marketing email`。
6. 主题：`Welcome to OZERO — here's 15% off your first order`。
7. 预览文字：`Your first adventure starts with 15% off. Use WELCOME15 at checkout.`。
8. 使用 [欢迎邮件模板](../shopify/newsletter/welcome-email.html)，保留 Shopify 的退订链接、商店地址和跟踪占位符；检查 `shop.url` 指向正式店铺，发件邮箱和实际营业地址正确。
9. 预览并测试邮件后启用流程。不要在流程中重新添加欢迎标签，也不要删除该标签后批量重加。

这里采用标签触发，是因为 Shopify 官方明确说明标准 `Customer subscribed to email marketing` 触发器不支持第三方表单。不要仅启用标准欢迎邮件模板就认为 Nuxt 表单已接通发信。

## 接口与运行边界

- 只接受 JSON；拒绝浏览器标记为 cross-site 的请求。
- 读取过程按字节限制请求体为 2 KiB，包括没有 Content-Length 的分块请求；无效邮箱、缺少明确同意返回 400。
- 同一标准化邮箱每 15 分钟最多 10 次尝试；限流记录仅在当前进程内存中，最多 10,000 条，过期清理。不同访客不会因为共享反向代理 IP 而一起被限制。
- 生产入口应配置跨邮箱的分布式频控与连接超时。应用内限流不能防止分布式机器人，也不信任客户端伪造的转发 IP。
- 缺凭证返回 503，Shopify 错误返回统一 502；错误不会向浏览器暴露邮箱、客户 ID、原始 GraphQL 错误或凭证。所有响应均 no-store。
- Shopify 请求不自动重试 mutation。超时、失败或流程投递错误必须分别验证，不能以弹窗本地状态证明邮件已送达。
- 已在旧 Tarbo 流程中成功订阅的浏览器可能有 `newsletter_popup_subscribed=true`；本次不自动导入旧订阅者或补发邮件。

## 验证

```bash
pnpm test
pnpm build:dev
```

重点测试：`test/unit/server/shopify-newsletter.test.ts`、`shopify-admin.test.ts`、`newsletter-guard.test.ts`，以及 API、运行配置、NewsletterPopup 组件测试。

本次验证：全量 132 个测试文件 / 627 项测试通过；`pnpm build:dev`、`pnpm typecheck`、变更文件 ESLint 通过；真实 HTTP 已验证无效邮箱、缺少同意、跨站请求、表单请求及普通/分块超大请求的 400/403/415/413 响应。私有应用获取服务端令牌、客户读取权限和 WELCOME15 ACTIVE 状态已实时验证。

已获用户授权，使用指定的受控邮箱完成真实订阅测试：确认邮箱无已有客户记录后，连续两次提交均返回 HTTP 200；Shopify 中的营销状态为 `SUBSCRIBED`，欢迎标签仅有一个。仅删除本次新建的临时客户，并再次查询确认清理成功。

Flow 配置并启用后，还需使用受控收件邮箱验证流程运行、实际收件及优惠码结账资格；再次提交不应再次触发欢迎邮件。测试真实首单折扣无需完成付款。本次真实订阅测试完成时欢迎邮件流程尚未启用，因此尚未验证邮件投递，也未验证结账折扣应用。

## 官方参考

- [更新营销同意](https://shopify.dev/docs/api/admin-graphql/latest/mutations/customerEmailMarketingConsentUpdate)
- [Client credentials 与令牌刷新](https://shopify.dev/docs/apps/build/authentication-authorization/client-credentials-grant)
- [标准订阅触发器的第三方表单限制](https://help.shopify.com/en/manual/shopify-flow/reference/triggers/customer-subscribed)
- [客户标签触发器](https://help.shopify.com/en/manual/shopify-flow/reference/triggers/customer-tags-added)
- [Messaging 自定义邮件模板](https://help.shopify.com/en/manual/promoting-marketing/create-marketing/shopify-messaging/email/create-email/custom-liquid)
