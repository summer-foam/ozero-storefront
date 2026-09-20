# 企业邮箱与营销邮件部署记录

部署日期：2026-09-18。服务器为 `138.197.105.78`，2 vCPU / 4 GB，Ubuntu 24.04、Docker Compose 与现有 1Panel/OpenResty 共存。企业邮箱采用 Mailu 2024.06.58（镜像固定 digest），网页收信采用 Roundcube，垃圾邮件过滤采用 Rspamd。

## 使用入口

| 用途 | 地址 |
| --- | --- |
| 企业网页邮箱 | https://mail.ozero.com/webmail/ |
| 邮箱管理 | https://mail.ozero.com/admin/ |
| Plunk 营销后台 | https://marketmail.ozero.com |
| Plunk API | https://marketmail-api.ozero.com |
| 邮件客户端服务器 | `mx.ozero.com` |
| IMAP 收信 | 993，SSL/TLS |
| SMTP 发信 | 465，SSL/TLS；或 587，STARTTLS，必须认证 |

已创建 `admin@ozero.com`（全局管理员）、`support@ozero.com`，每个邮箱 2 GiB 配额。用户名使用完整邮箱地址。`postmaster@ozero.com` 与 `abuse@ozero.com` 转入管理员邮箱，没有 catch-all。随机密码保存在服务器 `/srv/mailu/secrets/initial-credentials.json`，仅 root 可读；另已交付到本地项目 `.ssh/mailu-initial-credentials.json`，Git 忽略且文件 ACL 仅允许当前用户与 SYSTEM。不要将此文件或真实环境变量提交 Git。验收时已完成首次改密，文件中为最终有效的随机密码。交付后可在个人设置中更换密码。

单封邮件限制 25 MB（包含 MIME 编码），用户发信限制 100 封/日。营销邮件继续使用 Plunk。为适配 4 GB 共用服务器，未启用 ClamAV 病毒扫描、宏扫描、全文索引、附件索引、POP3、CalDAV/CardDAV；因此附件不提供病毒扫描。

## 网络、域名及 SES

- Mailu 位于 `/srv/mailu`，独立 Compose 项目 `mailu`。应用、数据、队列和 Redis 与 Plunk 隔离，网络为 `192.168.203.0/24`、内部网页邮箱网络 `192.168.204.0/24`。
- 仅 Mailu 前端公开 IPv4 的 25、465、587、993；内部 HTTPS 绑定 `127.0.0.1:18081`。OpenResty 使用验证证书的 HTTPS 连接到该端口。公网未开放 Mailu 管理容器、Redis、数据库或 POP3。
- `mail`、`marketmail`、`marketmail-api` 保留 Cloudflare 代理；`mx` 是 DNS only A 记录，指向服务器。根域 MX 为优先级 10 的 `mx.ozero.com`。
- 根域 SPF 为 `v=spf1 include:amazonses.com -all`。Mailu DKIM 使用 `dkim._domainkey`；原有 SES 三个 DKIM CNAME、`notify.ozero.com` 的 MAIL FROM MX/SPF 保留。DMARC 仍为 `p=none`，没有直接收紧已有域名策略。
- 发信中继使用悉尼 `ap-southeast-2` 的 SES，`[email-smtp.ap-southeast-2.amazonaws.com]:2587`，STARTTLS 并验证证书。常见 SES SMTP 端口在该 DO 主机出站不可用，因此使用已实测可用的 2587。
- 专用 SMTP 服务身份为 `ozero-mailu-smtp`，无控制台用途，仅允许 `ses:SendRawEmail` 至 `ozero.com` identity 且 From 为 `*@ozero.com`。SMTP 凭证在 `secrets/mailu.env`，权限 0600；不共用 Plunk 的 AWS 密钥。

### Plunk 与 SNS 迁移

Plunk 的 `DASHBOARD_DOMAIN`、`API_DOMAIN` 已更新，保留既有数据，实际私有环境 `DISABLE_SIGNUPS=true`，未开放公开注册。独立站 `NUXT_ACCOUNT_EMAIL_PLUNK_API_URL` 的共享配置与当前发布快照已改成新 API，并使用原镜像重新创建、通过健康检查。没有重新发布商城应用代码。

旧 `mail-api.ozero.com` 继续提供兼容代理，不对 HTTPS API POST 做重定向，旧邮件中的链接和资源仍可访问。旧 `.cc` 兼容入口保留，向上游发送新 `marketmail` Host。`mail.ozero.com` 完全交给企业邮箱。landing/wiki 未在本次修改。

现场确认 Cloudflare **Bot Fight Mode** 对 AWS SNS 发出挑战，普通 WAF skip 无法解决。因此专用回调入口为 `https://marketmail-events.ozero.com/webhooks/sns`：DNS only、公开可信 TLS、仅此路径允许 POST，其他应用路径返回 404，Plunk 验证 SNS 签名。没有关闭整个区域的 Bot Fight Mode。

SNS 主题仍为 `plunk-ses-events`，新订阅已确认，旧 `mail-api` 订阅已取消。尝试过的 `marketmail-api` 订阅处于 PendingConfirmation，不参与事件投递；AWS 拒绝直接删除未确认订阅，等待其自动清理，不要再次请求确认。当前有效订阅后缀为 `496e11a9-61aa-49ca-a047-1d47eadda6db`。

Cloudflare 自定义规则仅扩展了新 API 对应的既有例外、邮箱 ACME 路径，以及 `mail` / `marketmail-api` 的正常 XMLHttpRequest 兼容；其他扫描器拦截和挑战条件保留。

## 证书与定时备份

邮件及专用回调使用 Let's Encrypt SAN 证书：`mx.ozero.com`、`mail.ozero.com`、`marketmail-events.ozero.com`。本次签发证书到期日为 2026-12-17。网页入口经 Cloudflare 到 OpenResty 仍使用原 Origin CA 证书。

Certbot 状态在 `/srv/mailu/letsencrypt`，HTTP 验证目录在 `/opt/1panel/www/sites/mailu/acme`。`mailu-cert-renew.timer` 每日 00:00、12:00 UTC 检查，最多随机延后 1 小时，支持遗漏补跑；镜像已固定 digest。`sync_cert.py` 验证有效期、三个主机名、公钥配对和证书链，再同步到 Mailu 与 OpenResty 两个证书目录。所有运行中的 nginx 先检查再重载，失败回滚两边。

`mailu-backup.timer` 在上海时间约 03:30 执行，最多随机延后 10 分钟，保留最近 7 个已验证的归档。为保证邮件、数据库和队列一致，**备份会短暂停止整个 Mailu 项目，期间网页邮箱暂不可用，远端发件服务器通常稍后重试**；Plunk 和商城不停止。归档包含 `compose`、`secrets`、`data`、`certs`、`letsencrypt`，并包含 compose 中保存的 Mailu OpenResty 配置副本。验证完整 gzip 内容、相对链接安全、文件完整性，隔离恢复两个 SQLite 数据库执行 integrity_check。

备份与证书续期共用锁以避免并发修改；停止服务前记录服务名单，异常退出时通过 finally 和 systemd ExecStopPost 恢复。2026-09-18 的完整备份 `mailu-20260918T094029Z.tar.gz` 已验证成功，两个数据库完整性检查通过，服务恢复健康；本次维护约两分钟。最初的验证曾误判合法的多级证书链接，已修复并增加循环、越界、悬空及合法链接回归用例。

备份位于 `/srv/mailu/backups`，含邮件和凭证，仅 root 可读。这是**本机备份**，尚未配置异地副本，不能防护整机或磁盘丢失；本次验证不等同于在另一台服务器进行完整灾难恢复演练。完整恢复步骤见 [部署资产说明](../deploy/mailu/README.md)。

常用检查（root）：

```sh
docker compose -f /srv/mailu/compose/compose.yaml ps
docker compose -f /srv/mailu/compose/compose.yaml exec -T smtp postqueue -p
systemctl list-timers mailu-backup.timer mailu-cert-renew.timer
journalctl -u mailu-backup.service -u mailu-cert-renew.service --since today
python3 /srv/mailu/compose/backup.py --verify /srv/mailu/backups/mailu-TIMESTAMP.tar.gz
```

不要输出完整 `docker compose config` 或容器环境到日志，因为其中含凭证；语法检查使用 `config --quiet`。新增账户优先使用管理界面。升级前先备份，复核上游 release notes，再更新固定镜像 digest；不要自动追踪 latest。

## 验收与资源

- 所有 8 个 Mailu 服务健康；同时检查 Plunk 和独立站健康。
- 两个账户 IMAPS 登录、SMTP 465/587 TLS 与认证通过；公开网页入口登录、首次改密、Roundcube 页面和管理员页面通过。
- Roundcube 登录后的收件箱 AJAX 实测 HTTP 200、有效 JSON，已排除已有 Cloudflare XMLHttpRequest 规则的误拦截。
- 未认证的第三方中继返回 `554 Relay access denied`；不存在的本域邮箱返回 `550 User unknown`。
- Mailu → SES → AWS success 模拟器返回投递成功。SES → 公网 MX → support 收件箱成功，SPF、DKIM、DMARC 均 pass。没有给外部真人邮箱发送本次测试信；不据此声称已验证各大邮箱的收件箱分类。
- Let's Encrypt 三主机名续期 dry-run 成功；Linux 上 5 项证书同步/回滚测试通过。
- 新 Plunk API 使用独立站现有凭证实测 `/v1/send` HTTP 200，邮件最终进入 support 收件箱，SES 事件通过新 SNS 入口返回 HTTP 200。Rspamd 保留默认灰名单：疑似垃圾邮件可能先返回临时拒收，要求发件服务器至少五分钟后重试；本次营销测试信经重试成功收取。
- 空闲时 Mailu 合计约 720 MiB；当时整机可用内存约 1.8 GiB。容器内存上限合计 1984 MiB，这不是预留容量。应关注 OOM、swap、邮件队列、磁盘和备份增长，真实负载增加后再调整规格。

## 回滚资料

迁移前配置备份：`/srv/ozero/backups/20260918T085926Z-mailu-marketmail/`，权限 0700，包含 Plunk env/compose、原代理、商城共享配置、发布选择器及本次修改前的 runtime.env。先对照 manifest，不要全目录覆盖当前线上状态。

Plunk 回滚需恢复其原域名 env 与代理、更新商城 API 配置并重新创建原镜像、恢复 SNS 订阅。由于 `mail.ozero.com` 已用于邮箱，回滚 Plunk 后台前必须协调该虚拟主机，禁止两个 server_name 并存。企业邮箱回滚停止 Mailu 时应先规划 MX 切换，保留数据和备份，不能直接删除卷。DNS/WAF 的变更记录以本文及 Cloudflare 审计日志为准，原规则快照保存在本次操作工作区临时备份。

当前 DNS 与两条变更后规则快照在 `/srv/mailu/compose/mailu-cloudflare-final-state.json`，原规则快照在同目录 `mailu-waf-backup.json`；快照不代表其他未修改规则的完整导出。

参考：[Mailu 配置](https://mailu.io/2024.06/configuration.html)、[官方管理命令](https://mailu.io/2024.06/cli.html)。
