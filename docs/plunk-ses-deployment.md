# Plunk + Amazon SES 部署与运维

状态日期：2026-09-16。Plunk 管理平台和 SES 中继已在 VPS `138.197.105.78` 上线，管理入口为 `https://mail.ozero.cc`，API 为 `https://mail-api.ozero.cc`。当前 SES 位于 `ap-southeast-2`（悉尼）沙箱；只允许已验证地址和 Amazon 邮箱模拟器，尚不可向普通客户群发。

## 当前状态

| 项目 | 状态 |
| --- | --- |
| Plunk | 0.13.x `next` 镜像，固定 digest `sha256:82784a77…ec7a` |
| PostgreSQL / Redis / MinIO / ntfy | 五个容器均有健康检查，镜像固定 digest |
| 项目 | `OZERO-DTC`，一个管理员，公开注册已关闭 |
| 发送域名 | `ozero.cc`，Plunk 与 SES 均为 verified |
| 自定义 MAIL FROM | `notify.ozero.cc`，SES 为 Success |
| 跟踪 | `plunk-tracking`：send/delivery/open/click/bounce/complaint |
| 无跟踪 | `plunk-no-tracking`：send/delivery/bounce/complaint |
| SES → Plunk | SNS `plunk-ses-events` → `/webhooks/sns`，订阅已确认 |
| 网络 | 仅 `127.0.0.1:18080`、`127.0.0.1:19000` 发布；SMTP 465/587 未发布 |
| TLS | Cloudflare 代理 + 现有 `*.ozero.cc` Origin CA 证书，HSTS 已启用 |
| 备份 | systemd 每日执行，保留 14 天；首次可恢复性检查已通过 |
| 店铺切换 | 适配代码已完成但尚未发布；线上店铺仍使用 Resend，见“店铺迁移” |

## 组件与路径

```text
Cloudflare
  mail.ozero.cc      ─┐
  mail-api.ozero.cc  ─┴─ OpenResty ── 127.0.0.1:18080 ── Plunk
                                                    ├── PostgreSQL
                                                    ├── Redis
                                                    ├── MinIO
                                                    └── ntfy
Plunk ── Amazon SES ap-southeast-2 ── SNS ── /webhooks/sns
```

- Compose：`/srv/plunk/compose/docker-compose.yml`
- 私有环境：`/srv/plunk/secrets/plunk.env`（`0600`）
- 店铺项目密钥：`/srv/plunk/secrets/storefront-plunk.key`（`0600`）
- 数据：`/srv/plunk/data/`
- 备份：`/srv/backups/plunk/`
- OpenResty：`/opt/1panel/www/conf.d/plunk-mail.conf`
- Cloudflare IP include：`/opt/1panel/www/sites/plunk-mail/cloudflare-real-ip.conf`
- 仓库部署源：`deploy/plunk/`

密钥不得写入仓库、工单、日志或聊天。轮换 Plunk 项目密钥后，需要同步更新店铺私有环境；轮换 SES IAM access key 后，只更新 `plunk.env` 并重建 Plunk 容器。

## DNS 记录用途

Cloudflare 中两类记录必须区别处理：

- `mail.ozero.cc`、`mail-api.ozero.cc`：A 记录指向 VPS，开启 Cloudflare 代理。现有 Origin CA 证书只能通过 Cloudflare 客户端链路验证。
- SES DKIM：三个 `_domainkey` CNAME，必须 DNS only。
- `notify.ozero.cc` 自定义 MAIL FROM：MX 指向悉尼区 SES feedback SMTP，SPF TXT 授权 SES，必须 DNS only。
- DMARC：保留域级策略和报表地址；切换正式域名前先观察报表再收紧策略。

Plunk 复用了已存在的 SES `ozero.cc` identity，返回的 DKIM token 与 SES identity 一致，没有创建第二套冲突记录。

## 日常操作

```bash
cd /srv/plunk/compose
docker compose --env-file ../secrets/plunk.env ps
docker compose --env-file ../secrets/plunk.env logs --since 30m plunk
docker compose --env-file ../secrets/plunk.env up -d
docker compose --env-file ../secrets/plunk.env stop
```

只重建应用容器：

```bash
cd /srv/plunk/compose
docker compose --env-file ../secrets/plunk.env up -d --no-deps --force-recreate plunk
```

健康检查：

```bash
curl -fsS https://mail-api.ozero.cc/health
curl -fsS -o /dev/null -w '%{http_code}\n' https://mail.ozero.cc/
docker stats --no-stream plunk plunk-postgres plunk-redis plunk-minio plunk-ntfy
```

不要公开 18080、19000、465、587；不要将 MinIO 控制台或 PostgreSQL/Redis 端口映射到公网。

## 备份与恢复

`plunk-backup.timer` 每日 UTC 03:17 后随机延迟最多 10 分钟运行。每份备份包含 PostgreSQL custom-format dump、Plunk/MinIO 数据归档和相对路径 SHA-256 清单；超过 14 天的、且名称严格匹配 UTC 时间戳的备份目录会被删除。

```bash
systemctl status plunk-backup.timer
systemctl start plunk-backup.service
systemctl list-timers plunk-backup.timer
cd /srv/backups/plunk/<UTC_TIMESTAMP>
sha256sum -c SHA256SUMS
docker exec -i plunk-postgres pg_restore --list < postgres.dump >/dev/null
tar -tzf application-data.tar.gz >/dev/null
```

恢复会覆盖状态，只能在维护窗口执行：先保存当前 `/srv/plunk/data` 和 `plunk.env` 的独立副本，停止 Plunk/worker，确认目标备份校验通过，再恢复数据库和 `app`/`minio` 数据。数据库恢复应使用临时空数据库演练；不要直接对仍在写入的生产数据库执行 `--clean`。完成后启动全栈，检查迁移、容器健康、管理员登录、域名状态和一封模拟器邮件。

## SES 沙箱验收记录

2026-09-16 以 `notify@ozero.cc`、每秒不超过一封发送到 AWS 官方模拟器：

- success：Plunk 状态 `DELIVERED`，事件 `email.sent`、`email.delivery`。
- bounce：Plunk 状态 `BOUNCED`，事件 `email.sent`、`email.bounce`。
- complaint：写入 `complainedAt`，事件 `email.sent`、`email.complaint`；随后到达的 delivery 不会清除投诉时间。
- 联系人：模拟地址从 subscribed=true 经托管退订页和 one-click POST 变为 false，并记录 `contact.unsubscribed`。

2026-09-16 09:50 UTC 经用户明确授权，向 SES 中唯一已验证的 iCloud 测试邮箱发送了一封事务测试邮件。Plunk 邮件 ID 为 `3defc0f3-cf44-40a6-9dbb-51cce14f6adf`，SES message ID 为 `010801a0a9a062a2-6970746d-974b-46df-a18b-813f7673c506-000000`；Plunk 在 09:50:55 UTC 记录 `email.sent`，09:50:59 UTC 记录 `email.delivery` 并将状态更新为 `DELIVERED`，未记录退信或投诉。运行手册不保存完整收件地址。

真实邮箱的应用侧投递事件已通过，收件人随后确认 iCloud 收件箱实际收到该邮件。尚未向客户地址发送邮件，也未运行真实营销 campaign。

## 店铺迁移

代码支持 `provider=plunk`，将账户验证、联系表单和到货提醒映射到 `POST /v1/send`。Plunk 密钥只存在于 Nuxt 私有 runtimeConfig；请求使用 Bearer secret key、`Idempotency-Key`、10 秒超时、零自动重试和禁止重定向。交易邮件不传 `subscribed`，不会改变营销同意。

待发布镜像需要以下私有变量：

```dotenv
NUXT_ACCOUNT_EMAIL_PROVIDER=plunk
NUXT_ACCOUNT_EMAIL_FROM=OZERO <notify@ozero.cc>
NUXT_ACCOUNT_EMAIL_PLUNK_API_URL=https://mail-api.ozero.cc
NUXT_ACCOUNT_EMAIL_PLUNK_API_KEY=<server-only sk_*>

NUXT_CONTACT_EMAIL_PROVIDER=
NUXT_CONTACT_EMAIL_FROM=
NUXT_CONTACT_EMAIL_PLUNK_API_URL=
NUXT_CONTACT_EMAIL_PLUNK_API_KEY=
```

Contact 留空会复用 Account 的 Plunk 配置，只需保留现有 `NUXT_CONTACT_EMAIL_TO`。当前线上镜像仍是 `sha256:20e5e059…d0dbc53`，其环境仍为 `NUXT_ACCOUNT_EMAIL_PROVIDER=resend`；没有提交/发布新镜像前不得提前切换变量。

到货提醒仍保持三个开关为 false。发布包含 `/api/webhooks/restock-plunk` 的镜像后，再为每个 `email.sent`、`email.delivery`、`email.bounce`、`email.complaint` 建立 Plunk EVENT → WEBHOOK workflow。回调使用 `Authorization: Bearer <NUXT_RESTOCK_PLUNK_WEBHOOK_SECRET>`，正文固定包含 `event`、`emailId={{event.emailId}}`、`sourceType={{event.sourceType}}`、对应事件时间和 bounce 时的 `bounceType={{event.bounceType}}`。只有交易邮件事件会被接受；永久退信/投诉终止提醒，临时退信不置为终态。

回滚顺序：关闭到货提醒发送；将店铺 provider 恢复为 `resend` 并恢复受保护的旧变量；通过既有 release 事务回滚到上一不可变镜像；最后验证账户、Contact 和首页。不要删除 Plunk 数据或 SES identity 作为回滚手段。

## 移出沙箱与正式域名

申请 SES production access 时提供真实网站、邮件类别、预估频率、明确同意来源、退订机制以及退信/投诉自动抑制说明。获批前禁止导入或发送客户名单。获批后先设置保守发送速率和批量大小，使用种子名单验收，再逐步放量。

更换正式域名时：先在同一 SES 区域新增 identity，而不是删除 `ozero.cc`；发布 DKIM、MAIL FROM、SPF、DMARC 并等待 Success；在 Plunk 项目新增并验证正式域名；切换 From 并做小流量验收；观察一段时间后再决定是否保留测试域名。旧域名和密钥的撤销是最后一步。

## 故障检查

1. `/health`、五个容器 health、磁盘/内存/swap。
2. OpenResty 与 Cloudflare 5xx、证书、DNS proxy 模式。
3. Plunk worker 日志、Redis/PostgreSQL 可用性和邮件队列。
4. SES sending enabled、sandbox/quota、identity 与 MAIL FROM 状态。
5. SNS subscription、SES configuration-set event destination 和 `/webhooks/sns` 响应。
6. Plunk email/event 记录是否存在 `messageId`，bounce/complaint 是否同步到联系人。

不要在排错输出中打印环境文件、AWS secret、Plunk `sk_*`、JWT secret 或完整邮件正文。
