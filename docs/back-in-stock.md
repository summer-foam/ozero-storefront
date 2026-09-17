# 会员到货提醒

> 域名、webhook 地址及旧站退役操作已由 [apex 域名切换运行手册](domain-cutover-runbook.md)取代。本文中的 `www` 或旧域名内容保留为历史发布记录，不是当前切换指令；新地址必须先测试，旧 webhook 必须排空后再移除。

2026-09-16：到货提醒已增加 Plunk + SES 发送和认证回调适配；库存、订阅和通知记录仍保存在 Shopify，Nuxt 单进程处理事件和恢复任务。Shopify 配置 `ozero-restock-20260914` 保持 active。功能开关及实际发送仍关闭；必须先发布包含 Plunk 路由的新店铺镜像、创建事件 workflows 并验收回调，才能启用。

## 用户行为

- 仅登录会员可以订阅。浏览器不能指定会员 ID 或收件邮箱；接口从已验证会话确定身份。
- 选择完整颜色、尺码后，真实 Shopify 缺货变体显示到货提醒入口。未登录先登录并保留商品、变体；返回后仍需确认，不自动订阅。
- 每个会员、每个变体同时一条有效订阅；有效期 90 天，每个订阅批次通知一次。再次缺货可重新订阅。重复点击不产生第二条订阅。
- 在商品页和 `/account/restock`（日文 `/ja/account/restock`）查看、取消。取消尚未提交的邮件；已经提交给邮件服务商的邮件无法撤回。
- 不调用营销订阅 API、不添加 Newsletter 欢迎标签。未订阅营销邮件的会员可以单独订阅商品到货提醒。
- 第一次实际发送时使用账户最新邮箱。开始尝试发送后固定发件人、收件人、内容和幂等键；若账户邮箱变化，停止结果不明的自动重试，避免继续向旧地址发送。
- 邮件为英日文，包含商品、规格、图片、原站点商品链接和管理入口。链接通过 `variant` 查询参数保留 Shopify 变体 GID。提醒不预留商品库存。
- 仓库现有韩文资源保持兼容，不启用新的市场。实际接受的市场来自 `config/storefront-markets.ts`（en/US、ja/JP）。

## 分层与数据

前端使用 `types/restock.ts`，通过 composable 和 `services/api/restock.ts` 请求 Nuxt 会员接口。组件不直接请求 Shopify。Shopify 记录转换集中在 `services/adapters/restock.adapter.ts`。

应用配置 `shopify/newsletter/shopify.app.toml` 定义 `$app:restock_record`，店面访问为 `none`。服务端先按定义 upsert，再按稳定 handle 读取或按索引字段分页查询。JSON payload 与独立索引字段必须一致，不一致时停止处理，不把损坏数据当作正常订阅。

记录标识字段使用 `record_id`，映射到业务模型的 `id`。Shopify 的 `id` 是系统保留字段，不能作为自定义字段；2026-09-14 首次远端创建版本时发现并修复，未产生旧字段的已发布定义或业务数据。

| kind | 数据 |
| --- | --- |
| subscription | 会员/商品/变体/库存项 ID、语言、市场、创建/到期时间、订阅批次、业务状态 |
| delivery | 订阅批次、固定邮件内容与收件地址、首次尝试时间、幂等键、下一次重试时间、服务商邮件 ID、投递结果 |
| event | 签名验证后的库存或邮件事件标识、关联对象、处理状态、到期处理时间；不保存完整 webhook 原文 |

记录全部位于 Shopify，没有本地订阅数据库。读取 API 只返回当前会员的公开订阅模型，不返回邮件 payload、其他会员、邮件发送密钥。Shopify Metaobjects 不是应用执行环境；Nuxt 进程仍负责验证、判断、调度和调用所选邮件服务商。

状态为 `waiting`、`queued`、`notified`、`cancelled`、`expired`、`unavailable`、`failed`、`uncertain`。发送记录进一步区分服务商已接受、已投递、退信和投诉。`notified` 表示服务商已接受发送；`delivered` 只代表收件服务器接受，不代表已读或一定进入收件箱。

## 请求与触发

| 路径 | 用途 |
| --- | --- |
| `GET /api/shopify/restock/config` | 返回 `{enabled}`，不公开私有配置 |
| `GET /api/shopify/restock` | 当前会员的订阅列表 |
| `POST /api/shopify/restock` | `{variantId,locale,country}` → `{subscription}` |
| `POST /api/shopify/restock/cancel` | `{id}` → `{ok:true}` |
| `POST /api/shopify/webhooks/restock` | Shopify 库存和商品/客户生命周期事件 |
| `POST /api/webhooks/restock-plunk` | Plunk 发送/投递/退信/投诉回调（共享 Bearer 密钥） |
| `POST /api/webhooks/restock-resend` | 保留的 Resend 签名回执，用于受控回滚 |

会员列表与写接口均要求有效会话和 `X-Ozero-Session`，写接口还要求同源 Origin。请求 JSON 最大 4096 bytes；同一会员 15 分钟内最多 30 次有效格式写请求。服务端检查真实变体和市场，并防止跨会员访问。响应不缓存。

库存 webhook 校验原始字节 HMAC、店铺、topic、事件 ID；只在 Shopify 保存待处理记录成功后返回成功。重复事件不重置处理时间。大整数 Shopify ID 按文本保留。

处理 Shopify topics：`inventory_levels/update`、`products/update`、`products/delete`、`customers/delete`。库存事件只触发重新查询，不直接把事件中的仓库数量当作本站可售库存。Storefront 在对应市场必须能读取变体且允许购买，库存追踪启用、在线可售数量大于零才发送；缺货预售不算补货。商品不可见、被删除或库存追踪关闭时结束该订阅；客户删除事件取消其待办。

Resend 使用 Svix v1 原始正文签名、时间戳窗口和事件 ID 去重。发送附带 `restock_delivery` 标签关联本次发送；已有 Resend ID 也可匹配。乱序回执不会把退信等终态改回已接受。

Plunk 回调使用至少 24 字符的共享 Bearer 密钥，限制 256 KB，只接受 `sourceType=TRANSACTIONAL` 以及 `email.sent`、`email.delivery`、`email.bounce`、`email.complaint`。Plunk 邮件 ID 直接关联 Shopify delivery 记录；永久退信和投诉为终态，临时退信只记录为非终态事件。相同邮件、类型、时间和 bounce 类型生成相同事件 ID，因此重复回调不会重复改变状态。

## 查询频率与单进程约束

- 正常补货由 webhook 唤醒。同一库存项的连续事件合并到首个事件起约 30 秒的窗口，持续更新不会无限推迟处理。
- 定期核对默认 **7200 秒（两小时）**，只列出 waiting/queued 订阅，只查询涉及的规格。同规格、市场、语言的查询共享约 30 秒，长批次会刷新库存。
- 空订阅列表不会查询商品库存。定期轻量查询订阅是否有待处理记录仍存在，不宣称零 API 调用。
- 已知失败按各自 `nextAttemptAt` 唤醒，不每分钟轮询所有待办。后台本身发生 Shopify 故障时采用一分钟恢复重试，这属于故障恢复，不是正常轮询频率。
- 启动时恢复 pending 事件、prepared/sending 邮件并做一次补查；运行期间由持久化成功后的通知更新内存调度表。
- 必须由 **一个 Node 进程**处理本功能的会员写操作、事件及任务。单台服务器上的 PM2 cluster 多 worker 也不满足要求；使用单实例 fork 模式。进程内锁不提供跨实例互斥。
- 查询按 100 条分页，每个筛选查询最多 50 页，超限明确失败而非返回部分结果。增长到单个筛选超过 5000 条时应先调整分片/分页策略，并监测后台失败日志；历史记录保留在 Shopify，当前实现不自动清理。

## 重试及故障恢复

首次调用邮件服务商前，先把固定邮件和 `sending/firstAttemptAt` 写入 Shopify。服务商返回邮件 ID 后先保存发送结果，再更新订阅状态。若后一步失败，恢复流程修复状态，不重新生成邮件。

不确定的发送使用相同请求与幂等键重试，间隔逐渐增至一小时。自动重试窗口保守设为首次尝试后 **23 小时**，同时覆盖 Resend 的 24 小时窗口和当前 Plunk 的 168 小时幂等配置。超过窗口标记 `uncertain`，停止自动补发。账户邮箱变化也可产生这一状态。

处理 `uncertain` 时，在 Shopify 记录中查发送标识，再核对当前服务商日志/回执。如果存在邮件 ID，重放对应回执以修复结果。无法确认原发送结果时不要删除记录或更换幂等键强行补发。当前不提供后台“一键强制重发”，避免绕过防重保护。

暂停实际发送用 `NUXT_RESTOCK_SENDING_ENABLED=false` 并重启。保留功能 enabled 可继续接收回执及管理订阅；恢复发送会按原记录继续，过期不确定结果仍会停止。清空服务器内存不丢订阅；删除 Shopify 记录或更换应用身份会破坏恢复依据，不能作为排错方式。

## 私有配置

| 环境变量 | 默认值 / 含义 |
| --- | --- |
| `NUXT_RESTOCK_ENABLED` | `false`；启用接口、入口及任务 |
| `NUXT_RESTOCK_SENDING_ENABLED` | `false`；允许真实邮件投递 |
| `NUXT_RESTOCK_SINGLE_PROCESS` | `false`；部署为单写进程后明确设为 true |
| `NUXT_RESTOCK_SENDER_VERIFIED` | `false`；完成当前 provider 的发送域名验证后设为 true，属于运维确认 |
| `NUXT_RESTOCK_RECONCILE_SECONDS` | `7200`；允许 1800–86400 秒 |
| `NUXT_RESTOCK_PROVIDER` | `resend`（兼容默认）或 `plunk` |
| `NUXT_RESTOCK_FROM` | 空；回退到 `NUXT_ACCOUNT_EMAIL_FROM` |
| `NUXT_RESTOCK_PLUNK_API_URL` | 空；回退到 `NUXT_ACCOUNT_EMAIL_PLUNK_API_URL` |
| `NUXT_RESTOCK_PLUNK_API_KEY` | 空；回退到 `NUXT_ACCOUNT_EMAIL_PLUNK_API_KEY` |
| `NUXT_RESTOCK_PLUNK_WEBHOOK_SECRET` | Plunk workflows 调用回调路由的共享 Bearer 密钥，至少 24 字符 |
| `NUXT_RESTOCK_RESEND_API_KEY` | 空；回退到 `NUXT_ACCOUNT_EMAIL_RESEND_API_KEY` |
| `NUXT_RESTOCK_RESEND_WEBHOOK_SECRET` | Resend 此 webhook 的 `whsec_...` 签名密钥 |

继续使用现有 Shopify 私有凭据、`NUXT_PUBLIC_SITE_URL`、会员会话配置。实际发送使用 HTTPS 站点和自有发件地址，禁止 `resend.dev` 测试发件人。所有密钥仅服务端可用。原账户改邮箱与 Contact 邮件调用保持原接口，提醒适配器保存服务商邮件 ID。

## 激活步骤

1. 使用 Shopify CLI 在 `shopify/newsletter` 执行 `shopify app config validate --json`。CLI 身份认证是配置验证的前置条件；GraphQL schema 验证不能代替应用配置激活。
2. 在现有 OZERO Shopify 应用中发布新增 Metaobject 定义和 webhook 配置，安装/更新 `read_metaobjects`、`write_metaobjects` 及所需商品、库存、客户权限。仍需客户邮箱数据访问资格。确认 Storefront 私有令牌能读取在线库存数量。
3. 将 Nuxt 部署在正确 HTTPS 域名并使用一个 Node 实例，配置签名密钥。Shopify 事件地址为 `/api/shopify/webhooks/restock`。
4. 在 Plunk 验证自有域名及发件地址。分别为 `email.sent`、`email.delivery`、`email.bounce`、`email.complaint` 创建 EVENT workflow，WEBHOOK 指向 `/api/webhooks/restock-plunk`，附带共享 Bearer 密钥，并传递 `event`、`emailId`、`sourceType`、事件时间及 bounce 类型。只有包含新路由的店铺镜像上线后才能启用 workflows。
5. 先设 enabled/singleProcess=true，sendingEnabled=false，在测试会员和缺货商品上检查订阅、重复提交、列表及取消，确认没有修改营销订阅。
6. 完成发件验证后设 senderVerified/sendingEnabled=true，用获授权测试会员和规格验证补货、收件、链接选项、回执及再次事件不重发。
7. 观察 `[restock]` 后台失败计数、Shopify webhook 运行记录和 Plunk/SES 回执。缺少配置、权限、域名或单进程条件时不要向消费者开放入口。

## 验证记录

本地验证涵盖订阅/发送状态机、Shopify 记录适配和筛选、规格可售性、签名、事件持久化、30 秒合并、两小时核对、登录/请求边界及前端交互。

- 最终全量测试：211 个文件、1212 项通过；到货提醒相关 ESLint 通过。
- 开发配置完整构建通过，输出位于 `.data/restock-validation/output`。常规 `.output` 清理遇到 Windows 原生模块占用，因此使用独立构建目录；未切换当前联调服务。
- 全项目类型检查仍有两处非到货提醒错误：`components/help/SizeChart.vue:14` 和 `composables/useMerchantRequests.ts:28`。全局 i18n 检查仍有 checkoutKit 空文案与日文 resultCount 复数问题，到货提醒的语言键一致性通过。
- Shopify Admin/Storefront 2026-07 schema 验证通过；后续发布阶段 CLI 应用配置校验已通过（`valid: true`，`issues: []`），详见下方发布记录。

完整验证及复查记录见 [实现计划](superpowers/plans/2026-09-14-back-in-stock.md#final-verification--2026-09-14)。

初次代码验收未执行线上操作。后续已按用户指令发布 Shopify 配置；仍未发送真实到货提醒、修改真实库存或部署本轮商城服务。Plunk/SES 测试域名已验证，但 SES 仍处于沙箱，正式投递需先发布新镜像、完成回调 workflow 验收并获批 production access。

## Shopify 配置发布记录（2026-09-14）

- 应用：OZERO；Client ID `04c0625f05fb96449ffc880ed3f38e56`。
- 版本：[ozero-restock-20260914](https://dev.shopify.com/dashboard/233898346/apps/420942938113/versions/1127604879361)；发布后通过 `shopify app versions list --config shopify.app.toml --json` 回读确认 `active`。
- 发布内容：`$app:restock_record` 定义、`read_metaobjects` / `write_metaobjects` 权限声明，以及 `inventory_levels/update`、`products/update`、`products/delete`、`customers/delete` 四类 webhook。该历史 active version 当时实际使用 `https://www.ozero.com`，未发布临时隧道配置。
- 上一条仅记录 2026-09-14 的远端历史事实，现已被 apex 方案取代：仓库目标与配置为 canonical `https://ozero.com`，`www.ozero.com` 仅用于重定向。此分支没有发布 Shopify 远端 app version；切换前仍须创建并发布新版本，再回读 active 配置并验证 callback、logout、app URL 和 webhook 目标，不能把仓库变更视为线上已生效。
- 先 `app config validate --json`，再创建 `--no-release` 版本，最后以 `app release --allow-updates` 发布。过程中修复保留字段 `id`，存储/适配 13 项回归与相关 ESLint 通过；一次网络超时重试后上传成功。
- 此记录确认应用版本发布，不代表店铺安装的实际权限、正式 webhook 接收端或真实邮件投递已验收。Nuxt 功能与发送开关保持关闭；下一步发布包含 `record_id` 和 Plunk 回调路由的商城镜像，核验安装权限与 workflows，再进行指定会员的收件验收。

## 参考

- [Shopify Metaobject 查询与筛选](https://shopify.dev/docs/api/admin-graphql/latest/queries/metaobjects)
- [Shopify webhook 与定期核对](https://shopify.dev/docs/apps/build/webhooks)
- [Storefront 变体可售性与库存](https://shopify.dev/docs/api/storefront/latest/objects/ProductVariant)
- [Plunk + Amazon SES 部署与运维](plunk-ses-deployment.md)
