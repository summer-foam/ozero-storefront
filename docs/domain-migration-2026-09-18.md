# 正式域名迁移现场记录（2026-09-18）

目标为 `ozero.cc` → `https://ozero.com`，沿用 DigitalOcean `138.197.105.78`、Docker 和 1Panel/OpenResty。本文区分已验证结果与后续事项，不保存任何密钥或邮件正文。

商城、Plunk 域名及 Shopify 应用版本已完成切换；三个商城别名已跳转到正式域名。SES 转生产已获批（**GRANTED**），用户确认真实验收邮件进入 iCloud 收件箱；商城账户事务邮件与联系表单通知已切到 Plunk。完整浏览器登录、Turnstile 和结账隐私同意仍需人工验收。

## 回滚基线

- 服务器备份：`/srv/ozero/backups/20260918T060951Z-domain-cutover/`，目录权限 `0700`。
- 包含 Plunk 私有环境、Compose、邮件站点、商城新旧站点与代理配置、商城私有环境、当前及上一版发布记录。
- 商城发布前再次保存 `pre-storefront-current.json` 和 `pre-storefront.env`，避免把任务期间已完成的上一轮发布覆盖掉。
- 发布前版本：`de73adb5ed10b403447cf7348f42efa75592b7b4-35312925133-1`，站点 URL 为 `https://ozero.cc`。
- 本机临时目录保留 WAF 原始规则与 GitHub 原变量快照；不要把服务器环境文件或私钥复制进仓库。

## Plunk 与 SES：已完成

| 项目 | 结果 |
| --- | --- |
| Dashboard | `https://mail.ozero.com` |
| API | `https://mail-api.ozero.com` |
| Landing | `https://mail-www.ozero.com` |
| Wiki | `https://mail-docs.ozero.com` |
| 运行配置 | 四个 `*_DOMAIN` 已切到 `.com`；`USE_HTTPS=true` |
| 上传地址 | Compose 由 `API_DOMAIN` 派生 `.com` 的 `S3_PUBLIC_URL` |
| 旧入口 | `mail.ozero.cc`、`mail-api.ozero.cc` 保留，代理 Host 指向对应 `.com` 应用入口 |
| 容器 | 仅重建 Plunk 应用容器；数据库、Redis、MinIO、ntfy 保持原数据与配置 |
| DNS | 补充 landing/wiki 两个代理 A 记录；SES DKIM、MAIL FROM 仍为 DNS only |
| 证书 | 使用现有 `ozero.com`、`*.ozero.com` Origin CA 证书，严格验证六个源站入口均返回 200 |
| 浏览器资源 | Dashboard 18 个脚本引用中发现新 API 域名，未发现旧 `mail-api.ozero.cc` 引用 |
| SES identity | `ozero.com` verified；DKIM SUCCESS；`notify.ozero.com` MAIL FROM SUCCESS |
| SES 区域 | `ap-southeast-2`；未创建跨区域资源 |
| SES 状态 | SendingEnabled=true，ProductionAccessEnabled=true；获批后 50,000 封/24 小时，14 封/秒 |
| SNS | 正式订阅 `...:plunk-ses-events:f8cc00e1-2831-4bd1-91f7-50bf278da7ca` 已确认；旧 `.cc` 订阅已移除 |

用户明确授权后，仅向 AWS 官方模拟器测试。第一次三封验证成功后，移除旧 SNS 订阅，再独立复测新链路：

| 模拟器 | Plunk 邮件 ID | 新链路结果（UTC） |
| --- | --- | --- |
| success | `79754e8b-fd13-4fbb-a955-9e7dcf4e5282` | DELIVERED，06:32:24 |
| bounce | `96a1cd94-eba1-4b6d-be2b-fa611d632ef5` | BOUNCED，06:32:25 |
| complaint | `d7b5b5f7-643b-484b-9e5a-0ea91430f247` | complainedAt=06:32:30；后续 delivery 没有清除投诉记录 |

模拟器验收完成后，用户提供了其控制的 iCloud 邮箱，用于唯一一封真实验收邮件及联系表单通知。真实邮件投递通过后才准备商城 provider 切换。

### 真实投递与商城 provider 切换

- 仅发送一封真实测试邮件，发件人 `OZERO <notify@ozero.com>`，收件人为用户指定的 iCloud 邮箱；不在仓库记录完整收件地址。
- Plunk ID：`db0b356c-9468-4eaf-9405-5b5ec6490351`；`sentAt=2026-09-18T07:10:18.468Z`，`deliveredAt=2026-09-18T07:10:23.037Z`，无 bounce/complaint。
- 出现 OPENED 事件，但这可能来自邮件隐私预加载；随后用户明确确认实际收到且位于 iCloud 收件箱，真实收件箱验收通过。
- 固定幂等键 `ozero-com-real-acceptance-20260918-icloud` 与服务器 `real-mail-acceptance.json` 防止执行重试误发第二封。
- 已备份 `pre-plunk-storefront.env` 和 `pre-plunk-current.json`；共享私有环境设置 account provider 为 `plunk`，From 为 `OZERO <notify@ozero.com>`，API 为 `https://mail-api.ozero.com`，密钥从服务器 Plunk secret 文件读取。
- `NUXT_CONTACT_EMAIL_TO` 设为同一用户指定邮箱；Contact 其余空值按既有逻辑继承 Account provider、From、API 和密钥。Restock 及营销自动化不因本次配置切换而开启。
- 发布通过现有 GitHub Actions 流水线进行，沿用运行环境快照及自动回滚检查。
- 切换工作流 [35318287022](https://github.com/summer-foam/ozero-storefront/actions/runs/35318287022) 的质量检查、镜像构建、启动/SSR 验证与部署全部 success。
- 当前版本 `de73adb5ed10b403447cf7348f42efa75592b7b4-35318287022-1`，镜像 `ghcr.io/summer-foam/ozero-storefront@sha256:a7c2a9e33b6fd58cb1785eb9bfceb7427fd97a533b93fe141ad301fa708285af`。
- 07:20:40 UTC 核验实际运行配置：Account 与 Contact provider 均为 `plunk`，发件人和新 API 正确，密钥与服务器保存值一致，指定联系通知收件人匹配；私钥未出现在公开环境配置或首页 HTML。
- 公网商城健康接口返回新 release，邮件 API 健康接口返回 200，源站首页正常。只发送上述一封真实测试邮件，没有额外提交联系表单或触发账户验证码。现场证据保存在服务器 `post-plunk-verification.json`。

### SES 转生产申请

- 用户确认初期合计每天不足 500 封，包含事务和营销邮件；仅主动订阅名单，不使用购买或抓取名单，营销邮件提供退订并停止向已退订用户营销发送。
- 已通过 `sesv2 put-account-details` 在 `ap-southeast-2` 提交，类型 `MARKETING`，用途说明同时列出用户请求的事务邮件；网站为 `https://ozero.com`，联系语言 EN。
- 2026-09-18 07:01 UTC 前复核：`ReviewDetails.Status=PENDING`，`ProductionAccessEnabled=false`，限额仍为 200/24h、1/s。500 封是申请中说明的预估量，不是已获批额度。
- 2026-09-18 07:05 UTC 前再次复核：`ReviewDetails.Status=GRANTED`、`ProductionAccessEnabled=true`，AWS case `178971487700371`；实际配额为 50,000/24h、14/s。实际初期发送计划仍为用户指定的每天 500 封以内。
- 申请如实说明：域名/DKIM/MAIL FROM 已验证、SNS 与官方模拟器验收通过、Plunk 禁止公开注册、SES 已启用 BOUNCE 和 COMPLAINT 抑制；申请提交时商城仍保留 Resend。
- 退订和 Shopify→Plunk 营销名单同步尚未做真实发送验收，不应从“域名迁移完成”推断营销自动化已上线。事务邮件的真实收件箱验收和 provider 切换已完成；营销上线还需单独验证退订和名单同步。
- 受保护备份目录保留 `storefront-plunk-candidate.env`；真实投递通过后另行更新共享发布环境及联系表单通知收件地址，密钥仅留在服务器。
- 依据：[AWS 转生产流程](https://docs.aws.amazon.com/ses/latest/dg/request-production-access.html)、[CLI 参数](https://docs.aws.amazon.com/cli/latest/reference/sesv2/put-account-details.html)。申请正文保存在本机忽略目录 `tmp/ses-production-request.json`。

## Cloudflare

- 源站证书校验后将 `.com` 的 SSL 模式从 Full 改为 Full (strict)。
- 发现既有自定义规则会质询海外国家、缺少中文语言头的浏览器和机房请求。经用户确认，仅调整必要范围。
- 保留原扫描器 block、ASN challenge、旧浏览器 JS challenge 等规则；没有全站关闭 WAF。
- 准确的 Plunk `/health`、`/webhooks/sns`、`/v1/`、OPTIONS，以及商城健康检查和列明的 Webhook 路径可跳过自定义浏览器质询、Security Level 与 Browser Integrity Check。例外仍排除现有扫描器特征，保留托管 WAF 与限流。
- 只对六个已知 `.com` 网页主机取消国家和“必须包含中文语言头”两个触发条件。机房 ASN 和其他剩余条件仍可能要求浏览器验证。
- 公网复核：Python 客户端访问邮件及商城健康接口返回 200；`sqlmap` User-Agent 访问同一邮件健康接口返回 403。
- 整组替换并停用质询规则的最初方案被自动审批拒绝，未执行；最终采用上述两条规则的局部更新。
- `www.ozero.com` 的源站 301 曾被机房 ASN 质询先拦截，因此增加精确主机的 Single Redirect，仅匹配 GET/HEAD 且排除 `/api/`，保留路径和查询参数；公网已验证 301，API/POST 不重定向。规则集 `7b9c7b33cccc44f2bb18b214b5ea5b24`，规则 `219e0c32df384e5480eadf063d46956c`。参考 [Cloudflare Single Redirect API](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/create-api/)。
- 两个现有 Turnstile widget 均移除 `ozero.cc`，保留 `ozero.com`，没有旋转密钥；managed widget 原有 localhost/127.0.0.1 开发允许项保持不变。线上服务器仅接受 `ozero.com` hostname。

## 商城与 Shopify：已发布

- `.com` 站点补齐共享 `/_nuxt/` 资源和 `latest.json` 不缓存代理，未复制 `.cc` 的全站 noindex。
- 已发布环境：`NUXT_PUBLIC_SITE_URL=https://ozero.com`、`NUXT_TURNSTILE_HOSTNAMES=ozero.com`。
- 实际测试购物车返回 `shop.ozero.com`，测试商品已清空。将隐私配置的商城域设为 `ozero.com`，结账域设为 `shop.ozero.com`，并将该结账主机加入准确 allowlist。
- GitHub `droplet` 环境 `SITE_URL` 已改为 `https://ozero.com`。
- 06:30:25 UTC 开始拒绝旧主机的新 OAuth initiation；保留旧 callback。06:42:32 UTC 复核超过 12 分钟，旧域名 auth/webhook 请求计数为零。
- 用户确认 Shopify Headless 已新增正式 callback、JavaScript origin、固定 logout URL，保留旧条目。
- Shopify CLI 4.8.0 配置校验通过；拉取远端配置后确认 App URL 和应用 redirect 从 `www.ozero.com` 改为 apex，其余 scopes、数据定义、Webhook 主题不变。
- Shopify 版本 `ozero-com-20260918` 已激活：[后台版本](https://dev.shopify.com/dashboard/233898346/apps/420942938113/versions/1133844103169)。CLI `versions list` 显示 active；再次 `config pull` 确认 App URL 和应用 redirect 均为 `https://ozero.com/shopify/account-requests`，订单/库存 Webhook 保持相对路径并使用新 App URL。
- 上一 Shopify 版本 `ozero-restock-20260914`（1127604879361）保留为 inactive，可用于协调回滚。
- 新订单 Webhook 已通过公网受控测试：合成不存在的订单 ID 返回 200，重复返回 duplicate=true，错误签名返回 401；不修改实际订单。
- 既有 Restock 功能仍关闭，不能把库存 Webhook 的业务处理标记为已启用或已验收。

### 发布后验收

- 首次域名切换版本：`de73adb5ed10b403447cf7348f42efa75592b7b4-35316084716-1`；当前 Plunk 切换版本见上文。
- 镜像：`ghcr.io/summer-foam/ozero-storefront@sha256:10cf0eefdf71e77a8ce0a4b7fd6b96a07d9060f645a2a30b7e92ce901037bf29`。
- 源站严格 TLS 验证：首页、`/ja`、`/ko`、`/product/aerofit-lightweight-running-gloves`、搜索、隐私页、商家嵌入页、三个抽样静态文件均为 200。抽样 HTML 无 `.cc` 引用，canonical 使用 `.com`。
- 英文首页允许索引；`robots.txt` 不再全站 Disallow。日/韩 `noindex, follow` 为既有市场配置，保留不变；对应 sitemap 为空。英文 sitemap 为正式域名。
- 公网 `/api/health` 返回新 release；邮件 `/health` 返回 200。商城及 Plunk 容器 healthy。
- 新环境创建临时购物车、准备 checkout 均成功，USD，checkout 主机为 `shop.ozero.com`；已移除测试商品，没有下单或支付。
- 英/日/韩访客退出与固定退出回跳均通过；旧 `.cc` Origin 的变更请求返回 403。此项不等于真实登录用户的全流程浏览器验收。
- 新版本公网合成订单 Webhook：首次 200，重复 200 且 duplicate=true，错误 HMAC 401。测试 ID 不对应实际订单。

### 旧商城退役与别名跳转

- 用户确认已移除 Headless 的旧 `.cc` callback、JavaScript origin、logout 登记，保留 `.com`。
- 06:30:25 UTC 开始停止旧 OAuth；07:00 UTC 前再次查日志，之后没有旧 login/callback 或订单/库存 Webhook 请求。
- `ozero.cc`、`www.ozero.cc`、`www.ozero.com` 精确主机 GET/HEAD 返回 301 到 `https://ozero.com$request_uri`，保持路径和 query；源站 `/api/` 及非 GET/HEAD 返回 404。公网 www 的 API/POST 也可能由保留的 WAF 返回 403，但没有 Location，不会重定向投递。
- 三个别名已做源站 GET/HEAD/POST/callback 检查和公网跳转检查；没有 `*.ozero.cc` 通配规则。旧邮件 Dashboard/API 仍返回 200。
- 跳转前配置另存 `pre-redirect-ozero.com.conf`、`pre-redirect-ozero.cc.conf`，应用时间见服务器备份中的 `redirect-applied-at.txt`。

## 检查结果与待完成项

- `pnpm test:deploy`：14 项 Node + 23 项 Python，通过。
- 全量单元测试：265 个文件、1746 项，通过。
- 本机 `.env.development` 的 localhost 不满足生产构建域名门禁；仅对验证进程设置正式 URL。
- 标准 `pnpm build:dev` 遇到现有 `.output` 原生模块文件被占用。未终止用户进程；通过 Nuxt Kit 使用同一开发环境和独立 build/output 目录完成完整构建。
- 正式镜像发布工作流：[35316084716](https://github.com/summer-foam/ozero-storefront/actions/runs/35316084716)，质量检查、构建、镜像启动/SSR 验证、生产部署全部 success。
- 浏览器控制连续超时，因此未宣称真实账号登录、Turnstile 交互、Shopify Admin 内嵌页面交互或跨结账隐私同意已通过浏览器端验收。源站、API、配置和公网 Webhook 检查已完成。
- SES 已获批；`get-account-plan-state` 返回 Missing data，不能由此推断项目属于免费或付费计划。

## 恢复步骤

Plunk：恢复备份中的 `plunk.env` 和 `plunk-mail.conf`，校验 Compose 与 `nginx -t`，只重建应用容器并重载 OpenResty。需要恢复旧事件回传时，在原 SNS topic 重新订阅 `https://mail-api.ozero.cc/webhooks/sns` 并确认，不删除数据库或 SES identity。

商城：按 [DigitalOcean 发布手册](digitalocean-deployment.md) 回滚不可变镜像及运行快照，恢复共享环境、GitHub `SITE_URL`、新旧代理配置以及 Shopify 相应旧版本。旧 OAuth 暂停规则也在原站点备份中；不能只回滚镜像而遗漏它。

若回滚到 `.cc`，先重新登记旧 Headless callback/origin/logout，再恢复旧域名服务和 Turnstile 允许域名。停用本次新增的 www Single Redirect 后再恢复需要 www 服务的旧 Shopify 版本。不能只恢复源站而遗漏 Cloudflare 边缘跳转。

仅回滚邮件 provider 时，优先恢复 `pre-plunk-storefront.env`，并按发布手册恢复 `pre-plunk-current.json` 对应的 `.com` 镜像及运行快照；无需撤销域名或 Shopify 版本切换。保留 Resend 凭据用于恢复，但当前旧 Resend sender 为测试域，不应把它当作无限制的正式客户发送通道。

后续正式迁移和旧域名退役仍遵循 [域名切换运行手册](domain-cutover-runbook.md)。
