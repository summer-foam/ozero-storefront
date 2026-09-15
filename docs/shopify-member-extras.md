# Shopify 会员浏览记录与我的评价

2026-09-14：补齐 `/account/history`（浏览记录）及 `/account/reviews`（我的评价）。用户明确将“我的优惠券”排除在本次范围之外。

## 浏览记录

- 仅记录登录会员成功加载的 Shopify 商品详情页；不收集游客记录，也不在登录时将共享浏览器里的历史归入账号。
- Shopify Customer 的私有 app-owned JSON 字段 `browsing_history` 保存最近 50 件不同商品的 Product GID 和服务端毫秒时间戳。重复浏览更新排序，超过 50 件自动保留最新记录。
- 通过 Admin API `metafieldsSet` 和 `compareDigest` 进行并发保护，冲突后重新读取并合并，最多尝试三次；读取失败或存储结构损坏时不覆盖原数据。
- 会员页使用当前市场/语言的 Storefront 商品信息；下架、删除或当前市场不可见商品保留可移除的占位。支持单条删除、确认后清空、每次展开 12 件和窗口重新聚焦刷新。
- 商品页记录失败不会阻塞购买，展示轻量提示及手动重试。账号切换或路由变化后，过期的异步结果不会写入当前页面状态。

定义位于 `shopify/newsletter/shopify.app.toml` 的 `[customer.metafields.app.browsing_history]`，类型 `json`，Admin `merchant_read`，Storefront 和 Customer Account 均为 `none`；由同一应用的服务端 Admin 客户端读取/写入。部署时应先发布包含该定义的应用配置，再上线代码。现有 `read_customers,write_customers` 权限足够，无需增加折扣权限。

## 我的评价

- 列表通过 Judge.me 私有 API 按**当前 Shopify Customer Account 返回的邮箱**查询。服务端校验客户 ID 与会话一致，并再次过滤不属于该邮箱或缺少评价者邮箱的上游记录；客户 ID、邮箱和令牌不接受浏览器输入，也不包含在列表响应中。
- 每页 20 条，状态仅根据 Judge.me 明确字段显示“已发布 / 未发布 / 状态未知”。未发布不等于“审核中”，不推测审核过程；评价文本作为纯文本展示。
- 用户从本人订单选择购买商品，填写 1–5 星、最多 120 字符的标题和最多 5000 字符的正文。提交前重新读取完整订单，核实订单归属、未取消、支付状态为 `PAID` 或 `PARTIALLY_REFUNDED`，以及选择的订单行确有 Shopify 商品。
- 每个客户/订单/订单行的提交先持久化占用记录；已接收、待确认或结果不确定的订单行不再出现在可评价商品中。未实现图片、编辑、删除或邀请邮件。
- 购买资格检查不会设置 Judge.me 的 verified-buyer 标签；公开展示及验证标签仍由 Judge.me 规则管理。

Judge.me HTTP 200 后页面显示“已接收”，不宣称已公开发布。网络超时、5xx 或发送后持久化结果失败，返回 HTTP 202、`outcome: unknown`；保留原记录并禁止再次发送。浏览器丢失响应时保留同一 `requestId` 和内容，重试查询/提交由服务端幂等处理。明确的业务拒绝返回 422，供用户修改选择；409 仅用于账户会话绑定改变。

## 接口与分层

| 路由 | 用途 |
| --- | --- |
| `GET /api/shopify/account/history?country=US&language=EN` | 最近浏览的商品及时间 |
| `POST /api/shopify/account/history` | `{ action: 'visit'\|'remove', productId }` 或 `{ action: 'clear' }` |
| `GET /api/shopify/account/reviews?page=1` | 本人评价及发布状态 |
| `GET /api/shopify/account/reviews/eligible?orderId=...` | 所选订单可评价商品 |
| `POST /api/shopify/account/reviews` | `{ orderId, lineItemId, rating, title, body, requestId }` |

接口复用 `requireBoundCustomerSession`；写入要求本站 Origin，限制请求体大小，拒绝额外身份字段。会员数据均 `private, no-store`，页面 `noindex,nofollow`。页面调用 composable → `services/api` → Nuxt 服务端路由；第三方字段通过 adapter 转换成 `types/browsing-history.ts`、`types/customer-review.ts`，组件只消费稳定类型。

前端沿用现有 `AccountLayout`，补充英语、日语和韩语消息；当前启用市场仍为英语/美国、日语/日本。本次没有启用新市场。

## 配置、持久化和边界

沿用现有 Shopify 登录及 Admin/Storefront 配置，以及：

- `NUXT_JUDGEME_SHOP_DOMAIN`：Judge.me 后台登记域名，空值回退至 Shopify 域名。
- `NUXT_JUDGEME_API_TOKEN`：私有 API Token，仅服务端可用。
- `NUXT_CUSTOMER_SESSION_DIR` 与 `NUXT_CUSTOMER_SESSION_SECRET`：评价防重复账本放在 `<sessionDir>/account-reviews`，使用该密钥派生加密/HMAC 密钥，文件名及内容不保存明文身份和评论正文。

账本目录必须持久化，并由部署实例共享同一份文件系统状态；本项目既有会话部署约束为同一目录单 Node worker。不要将各实例部署到独立临时磁盘，也不要随意清空账本或轮换密钥，否则防重复信息会丢失。进程在发送前后崩溃留下的 pending 记录按未知结果处理；需要人工先核对 Judge.me，才能决定是否解除该笔占用。本功能没有自动解锁/重发未知结果。

跨设备浏览历史依赖 Shopify 数据持久化；跨设备评价防重还依赖上述服务端持久化账本。更换会员邮箱后，评价列表查询当前邮箱；不会自动合并旧邮箱评价。旧 Tarbo 浏览记录/评价未迁移。

## 验证

- 开发前基线：211 个测试文件、1212 项测试通过。
- 开发后全量单测：221 个测试文件、1255 项测试通过。覆盖记录排序、50 件限制、删除、并发合并、账号隔离、第三方错误、评价购买资格、状态映射、持久化防重、结果不确定及客户端重试。
- 最终代码的 `pnpm build:dev` 构建通过，生成完整客户端及 Nitro 服务端产物。
- Shopify GraphQL 两项历史读写操作经官方 schema 验证通过；`shopify app config validate --path shopify/newsletter --json` 返回 `valid: true`。
- Judge.me 真实只读验证：用不存在的测试邮箱分别通过私有令牌请求头和查询参数认证，均返回 HTTP 200；未创建真实评价或修改客户。
- Playwright 验证通过：历史列表/下架占位/删除/清空/错误重试；本人评价状态、订单商品选择、刷新保留未提交文字、单次提交确认；390px 手机宽度无横向溢出、日文页面及退出登录状态。截图已逐张检查。
- 独立代码审查的两项问题已修复并复审通过：业务冲突与会话 409 区分、刷新时保留评价草稿。新增文件及改动的导航/PDP ESLint、`git diff --check` 通过。
- `pnpm typecheck` 仍有两项诊断：`components/help/SizeChart.vue` 的弹窗 close 按钮 `aria-label` 类型、`composables/useMerchantRequests.ts` 的 `$fetch<T>` 泛型返回类型。这两个文件未在本次功能中修改，新增会员代码无类型诊断。
- 全仓 `node scripts/i18n-check.mjs` 的剩余诊断位于既有 `commerce.json`：英/日 checkoutKit idle 空文案、日语 search.resultCount 插值数量；新 account 消息三种语言键一致。

复验命令：

```bash
pnpm test --maxWorkers=4
pnpm build:dev
python scripts/member-extras-browser-check.py --base http://127.0.0.1:4181
```

浏览器脚本使用拦截的会员 API 数据，验证交互而非真实 OAuth/Shopify 写入；其写入不会发送到后端。截图保存在 gitignored `test-results/member-extras/`。真实跨设备登录与客户写入仍需在发布上述配置后的 HTTPS 环境验收。

## 官方参考

- [Shopify metafieldsSet 与 compare-and-swap](https://shopify.dev/docs/api/admin-graphql/latest/mutations/metafieldsSet)
- [Shopify 自定义数据定义](https://shopify.dev/docs/apps/build/custom-data)
- [Judge.me API 使用及创建评价限制](https://judge.me/help/en/articles/8409180-using-judge-me-api)
- [Judge.me REST API 文档](https://judge.me/api/docs)
