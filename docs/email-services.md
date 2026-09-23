# 邮件职责与收敛方案

**已上线（2026-09-21）**：提交 `a9f9dc6`，发布 [35559915727](https://github.com/summer-foam/ozero-storefront/actions/runs/35559915727) 全阶段成功。生产 Contact 已显式使用 Resend / `notify@updates.ozero.com`，账户邮箱入口已改为 Shopify 原生 Profile。Plunk 保留回滚，Mailu/SES 保留，到货提醒关闭。

2026-09-21：保持 Shopify Basic，降低低邮件量阶段的成本和维护负担。

| 场景 | 负责服务 | 说明 |
|---|---|---|
| 登录 / 注册验证码 | Shopify Customer Accounts | Shopify 托管认证 |
| 账户邮箱换绑 | Shopify 原生 Profile | 账户设置在新标签页打开；Shopify 验证新邮箱 |
| 订单 / 发货 / 退款通知 | Shopify 原生通知 | 保留现有通知配置 |
| Newsletter / WELCOME15 / 营销 | Shopify Flow + Messaging | 保留欢迎标签，不给历史订阅者补发 |
| Contact 联系表单 | Resend | 独立配置，From 为 OZERO <notify@updates.ozero.com>；保留现有收件人、Reply-To、附件和幂等键 |
| 到货提醒 | 暂不启用 | 两个开关继续 false；以后单独验收 Resend 路径 |
| 人工收发企业邮件 | Mailu + 现有 SES 中继 | 不改变 MX、SES 身份、DKIM 或共享资源 |
| Plunk | 过渡期保留 | 验收并审计历史依赖后才可停机 |

## 账户行为

账户设置不再收集新邮箱与两侧验证码。`GET /api/shopify/auth/profile?locale=en|ja|ko` 要求本地有效登录；未登录时返回对应语言的登录页。服务端从配置的 myshopify.com 域名查询官方 Customer Account API discovery，仅将严格匹配的 https://shopify.com/<shop-id>/account/customer/api/<version>/graphql 转换为原生 Profile 地址。配置、发现异常返回安全的 503，不接受客户端提供的重定向目标。

Shopify 页面完成邮箱变更后，用户返回商城。账户页已有的 focus 检查会重新请求 session；服务端对每次有登录态的请求核对 Shopify 当前客户 ID / 邮箱，发现变化就删除当前旧会话并要求重新登录。其他浏览器会话在下次请求时分别失效。短暂 Shopify 故障保留已轮换的 refresh token 并返回错误，不当作正常匿名状态。

旧 POST /api/shopify/account/email/start 和 /verify 保留来源和会话绑定检查，然后返回 410；不会读取验证码请求体、发信或更新客户。旧前端应刷新。历史 account-email journal、revocation 和 epoch 数据继续保留，不清理共享 .data。旧业务实现暂作回滚兼容，不再由公开换绑接口调用。

## 发布与回滚

1. 验证 Resend 域名、生产密钥及显式 Contact 配置；保留现有收件人。修改 shared/storefront.env 前保存权限受限的备份。
2. 运行测试、i18n 检查和 build:dev，完成独立审查。
3. 使用现有 GitHub Actions shopify-headless 发布流程；按镜像摘要与环境快照发布，不在容器内手工替换源码。
4. 检查公开站点、匿名账户入口和旧 API；仅向授权邮箱发一封迁移测试，核对附件与 Reply-To，区分 API accepted / delivered / 人工确认收件。
5. 用受控客户完成原生换绑、重新登录、旧会话拒绝；后台核查 Flow 本次新增标签条件、SUBSCRIBED 条件及唯一欢迎流程。验证取消订阅与重复提交不重发。
6. 所有替代链路完成后，备份 Plunk 数据库/对象/配置，确认队列为空、无活动 workflows/回调依赖，并评估历史跟踪/退订/资源链接。确认后再停止 Plunk 专属容器，先保留卷、备份和兼容入口；不删除 Mailu 共用 SES/DNS。

应用回滚使用现有发布脚本恢复旧镜像及其环境快照。Contact 可恢复原来的 Plunk 配置，因此 Plunk 在验收期间保持运行。不要删除历史撤销记录，也不要将旧备份覆盖到现有账户状态。

## 验证记录

- 已只读确认生产店铺为 ozero-store.myshopify.com；官方发现接口对应 shop ID 76464029831。代码不硬编码店铺 ID。
- 已只读确认服务器现有 Resend 密钥能查询 updates.ozero.com，状态 verified。
- 初始线上 Contact 通过 accountEmail 回落到 Plunk；现有收件人为已配置的 iCloud 邮箱，迁移保持不变。两个到货提醒开关均为 false。
- 本地定向测试 31 项通过；全量 278 个测试文件 / 1,891 项通过；i18n 完整一致。
- build:dev 已通过（仅构建进程指定 NUXT_PUBLIC_SITE_URL=https://ozero.com，保留原开发环境文件）；完整 TypeScript 检查通过。独立审查无阻断问题；补充 401/502/邮箱标准化会话测试后，相关 23 项通过。
- Shopify 后台浏览器读取两次超时，未能核验 Flow；没有修改或重新启用流程。
- 发布、实投、原生换绑与 Flow 后台核查的结果在实际完成后补录；以上配置目标不等于已上线或已收件。

## 官方参考

- [Shopify 客户账户与邮箱编辑](https://help.shopify.com/en/manual/customers/customer-accounts)
- [账户 Profile 链接](https://shopify.dev/docs/storefronts/themes/sign-in)
- [Shopify Flow](https://help.shopify.com/en/manual/shopify-flow)
- [Contact 实现与限制](contact-email.md)
- [Newsletter 标签和优惠码规则](shopify-newsletter.md)
- [Plunk 历史运维与兼容入口](plunk-ses-deployment.md)
- [Mailu 运维](mailu-deployment.md)

### 发布准备

2026-09-21 已向用户明确批准的现有 iCloud 地址发送唯一一封 Resend 迁移测试（含 PNG 附件及 Reply-To），API 返回非空回执。暂不等同实际收件。生产 shared/storefront.env 已备份到 /srv/ozero/backups/email-consolidation-20260921-storefront.env，并显式配置 Contact Resend、notify@updates.ozero.com 和现有私钥。收件地址未改；设置在下次正常发布时生效。Plunk 继续运行，Mailu/SES 未变。

### 实投和退役审计补充

Resend 记录已更新为 delivered（iCloud 服务器接收），From、To 和 Reply-To 回读正确；初次查询 404 随后消失。用户尚未确认收件箱及附件，但明确要求先上线、有问题再修。本次没有再次发送测试邮件。

Plunk 只读统计：12 封历史邮件均为 TRANSACTIONAL（7 DELIVERED、2 OPENED、3 BOUNCED），没有待发送状态；workflows 与 workflow_executions 均为空。备份服务最近执行成功，2026-09-21 存在当日备份目录。仅检查到备份存在及任务成功，未执行恢复演练。历史链接仍有兼容代理依赖，原生真实换绑与营销后台核查仍未完成，因此本次保留所有 Plunk 容器和数据作为回滚通道；不据此宣称 Plunk 已退役。

代码提交 9f96ae9 已通过正常 Git 推送到 shopify-headless，触发现有 CI/CD。两次普通推送连接超时后，使用实时解析的 GitHub IPv4 完成正常 TLS 推送。曾尝试官方 Git Data API 备用通道，但因提交哈希不匹配，保护检查未更新分支；最终发布仍是原始本地提交。

首次 CI 的 1,894 项测试中，未改动的 useRestock 首次 Nuxt 挂载测试超过默认 5 秒；其余 1,893 项通过，部署自动停止。未放宽断言或改动到货提醒业务；正在针对性复测并重跑失败阶段。

同一个 CI 挂载超时在原样重跑中复现。定位到 Nuxt mountSuspended 会先 router.replace 到真实商品页，造成此 composable 单元测试加载完整 PDP。测试主体无需当前路由，商品路径/variant 都作为方法参数传入，因此测试助手改用 route 空字符串跳过无关导航，保留全部行为断言和独立 return-intent 测试。独立复核确认没有实质覆盖损失，运行时代码没有因此修改。

修正提交 a9f9dc6 的 [CI 35559915727](https://github.com/summer-foam/ozero-storefront/actions/runs/35559915727) 已通过完整质量检查，进入生产镜像构建。到货提醒测试隔离后本地 20 项通过，首次挂载约 888ms。

### 上线回读结果

- 运行版本：a9f9dc6d8b1b0a0bfb36d38c11a803af36c8d4d9-35559915727-1。
- 镜像摘要：sha256:96bb504a06f7350eba803818bdca760ffb5f8b8d73e8e6af50d85f15f10c987f。
- 容器 running / healthy，重启次数 0；正式站公网和源站首页均 200。
- 实际挂载环境快照确认 Contact provider=resend、From=OZERO <notify@updates.ozero.com>、原收件人保持不变，独立 Contact key 非空。
- 英/日/韩匿名 Profile 入口均 302 到对应语言登录页，保留账户设置返回路径，响应 private/no-store；公网日语入口也已验证。
- 匿名 session 返回空用户和空 sessionKey；restock/config 返回 enabled=false，两个生产开关仍为 false。
- CI 全量 278 文件 / 1,894 测试通过；镜像构建、无外网启动检查及部署成功。

仍待人工/后台验收：受控客户真实换绑、各浏览器旧会话失效与新邮箱登录；Shopify Flow/Messaging 欢迎和退订链路（浏览器连接超时，未修改流程）；iCloud 收件箱及附件可见性。唯一实投是授权的 Resend provider 层测试，未再提交一份真实 Contact 表单以免额外发信。上述待验收项不阻止用户已明确授权的先上线，但继续阻止 Plunk 停机/删除。

### Contact 收件地址切换与验收（2026-09-23）

用户报告客服邮箱未收到联系表单。只读排查确认 2026-09-23 09:17:49（Asia/Shanghai）的最新 `[Contact]` 邮件已由 Resend 标记为 `delivered`，但生产 `NUXT_CONTACT_EMAIL_TO` 仍指向迁移期保留的 iCloud 地址，而 Mailu 客服邮箱为 `support@ozero.com`。因此表单、Turnstile 和 Resend 发送链路正常，故障点是固定收件路由与实际客服邮箱不一致。

经用户确认，生产唯一收件人已替换为 `support@ozero.com`，Resend provider、`OZERO <notify@updates.ozero.com>` 发件人、API key、Reply-To、附件、幂等键和 Turnstile 配置保持不变，不抄送旧 iCloud 地址。修改前备份保存于 `/srv/ozero/backups/contact-recipient-20260923T022900Z/storefront.env`；归一化哈希确认除 `NUXT_CONTACT_EMAIL_TO` 外其余环境配置未变，原共享文件权限仍为 `0640 ozero-deploy:ozero`，备份为 `0600 root:root`。

不可变发布 [35810941119](https://github.com/summer-foam/ozero-storefront/actions/runs/35810941119) 的质量检查、生产镜像构建、隔离启动/SSR 验证和部署均通过。运行版本为 `a8b8592b26a5709ce47fe2697141bad29c33201d-35810941119-1`，镜像摘要为 `sha256:f0974d8e60eabc7c76d1f4335c75e554e48912790cc78d81d235d7e1d8f28934`；容器健康、源站 `/api/health` 返回该 release，实际运行快照中的收件域为 `ozero.com`。

用户随后授权并手动提交唯一主题 `Contact routing acceptance 20260923`。Resend 邮件 ID 为 `01a0cc32-8aab-70c7-ad69-a92187348db1`，Message-ID 为 `<010001a0cc328c29-0a8efa5d-5360-4e5f-81f8-2f8b9e8a0d49-000000@email.amazonses.com>`。Mailu/Rspamd 首次灰名单在 10:57 和 11:01 返回临时 `4.7.1 Try again later`；Resend 保持 `sent` 并复用同一 Message-ID 重试。11:09:21 Mailu LMTP 明确记录邮件存入 `support@ozero.com` 的 `INBOX`，随后 Resend `last_event` 更新为 `delivered`。本次端到端验收通过；首次发件人灰名单造成约 12 分钟延迟，但没有丢信、退信或重复提交。
