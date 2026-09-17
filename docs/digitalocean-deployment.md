# 1Panel 2.3.0 容器部署指南

适用环境：**DigitalOcean NYC3 / Ubuntu 24.04 LTS / 2 vCPU、4 GB / 1Panel 2.3.0**。测试域名 `ozero.cc`，正式主域名 `ozero.com`；Cloudflare 管理 DNS、CDN 和防护，自动部署分支为 `shopify-headless`。

本文负责容器和 1Panel 部署。应用安全变量与边界见[店面安全加固](storefront-security-hardening.md)，Cloudflare WAF、Turnstile、AOP 与源站锁定见[Cloudflare 安全运行手册](cloudflare-turnstile-waf-runbook.md)，正式迁移步骤见[`ozero.cc` → `ozero.com` 域名切换运行手册](domain-cutover-runbook.md)。这些文档只描述操作，不会自动修改线上配置。

**网站和 HTTPS 交给 1Panel OpenResty，不额外安装宿主机 Nginx，也不使用原来的 `ozero.service`。** 2026-09-15 已通过 SSH 完成测试站部署与 HTTP/API 验收；实际变更、版本和业务验收边界见本文末尾的现场记录。

## 1. 最终结构

```text
浏览器 → Cloudflare → 1Panel OpenResty :443
                          ↓
                127.0.0.1:3000 → ozero-storefront 容器

推送 shopify-headless
  → GitHub Actions：测试 + build:dev
  → Docker 多阶段构建 Linux amd64 镜像
  → 在无外网的临时容器中验证启动与首页 SSR
  → 推送 GitHub Container Registry（GHCR）
  → SSH 通知服务器按镜像摘要拉取、检查、重建
  → 检查版本与首页 SSR；失败恢复旧镜像和旧环境快照
```

构建与运行使用同一 Debian / Node 基础镜像，避免 `sharp`、SQLite 等原生依赖出现平台不兼容。VPS 只拉取运行镜像，不执行项目构建，不需要在宿主机安装 Node 或 pnpm。

### 1Panel 与 CI 的分工

| 部分 | 由谁管理 |
|---|---|
| 网站、反向代理、证书 | 1Panel |
| Docker 服务、容器日志和运行状态 | 1Panel 容器页面 |
| 镜像版本、环境快照、自动回滚 | GitHub Actions + 部署脚本 |
| Shopify、邮件等私钥 | 服务器上的私密环境文件 |

CI 创建的 Compose 项目在 1Panel 中可能标记为 **Local**。这是正常的；官方文档区分 Apps、1Panel 和 Local 来源，部分编排编辑及启停操作仅对 1Panel 创建的项目开放。本文通过容器页面查看运行状态，版本更新统一由 CI 执行，不要求面板接管编排文件。[1Panel 编排说明](https://1panel.cn/docs/v2/user_manual/containers/compose/)

**不要在面板里另外创建第二套同名 Nuxt 应用，也不要启用自动追踪 `latest` 的镜像更新工具。** 项目的账户存储要求单个应用进程，发布会先停旧容器再启动新版，因此有短暂服务中断。

## 2. 在 1Panel 确认基础环境

1. **应用商店 → OpenResty**：确认已安装并运行，由它占用 80/443。
2. **容器**：确认 Docker 已运行。
3. 在 **1Panel 终端**或现有 SSH 会话执行：

```bash
docker version
docker compose version
python3 --version
uname -m
```

要求使用 Docker Compose V2，架构为 `x86_64`，Python 至少 3.10。Ubuntu 24.04 默认 Python 3.12 可用；缺少时只需 `apt-get update && apt-get install -y python3`。Compose 缺少或太旧时通过 1Panel 支持的方式更新 Docker/Compose。

如果已经按旧版文档启动了 `ozero.service` 或宿主机 Nginx，先确认它们属于本项目，再在维护窗口停止并禁用，避免抢占 3000 或 80/443。若旧服务已经产生 `.data`，先备份，再将实际数据迁移到下面的持久化目录；不要覆盖现有用户数据。若从未安装旧方案，跳过此项。

## 3. 创建部署账号和目录

以下服务器命令在 **root shell** 执行，普通管理员先运行 `sudo -i`。账号创建命令只需要执行一次。

```bash
# 10001 与镜像内应用的 UID/GID 保持一致。若已被别的业务占用，先解决冲突。
getent passwd 10001
getent group 10001
```

上面没有输出时继续：

```bash
groupadd --gid 10001 ozero
useradd --uid 10001 --gid ozero --no-create-home --shell /usr/sbin/nologin ozero
useradd --create-home --shell /bin/bash --gid ozero ozero-deploy
usermod -aG docker ozero-deploy

install -d -o ozero-deploy -g ozero -m 2750 /srv/ozero
install -d -o ozero-deploy -g ozero -m 2750 /srv/ozero/releases /srv/ozero/shared
install -d -o ozero -g ozero -m 2770 /srv/ozero/shared/.data
install -d -o ozero -g ozero -m 2775 /srv/ozero/shared/public /srv/ozero/shared/public/_nuxt
install -d -o ozero-deploy -g ozero -m 700 /home/ozero-deploy/.ssh
install -o ozero-deploy -g ozero -m 600 /dev/null /home/ozero-deploy/.ssh/authorized_keys
```

`docker` 组可以管理宿主机 Docker，权限相当于服务器管理员。这里使用专用部署账号和专用 SSH 密钥；不要复用给其他人使用的账号。本文不需要之前的 systemd sudoers 文件。

### 上传配置模板

可以通过 **1Panel → 文件**上传，也可以在本地项目根目录的 **PowerShell** 执行下面命令。把 `SERVER_IP` 改成 Droplet 公网 IPv4：

```powershell
scp deploy/docker-compose.yml root@SERVER_IP:/srv/ozero/docker-compose.yml
scp .env.production.example root@SERVER_IP:/srv/ozero/shared/storefront.env
```

非默认 SSH 端口给 `scp` 加 `-P 端口`。如果文件已存在，先备份并编辑，不要再次复制模板覆盖已经填写的密钥。

服务器设置权限：

```bash
chown ozero-deploy:ozero /srv/ozero/docker-compose.yml /srv/ozero/shared/storefront.env
chmod 640 /srv/ozero/docker-compose.yml /srv/ozero/shared/storefront.env
```

目录用途：

```text
/srv/ozero/
  docker-compose.yml         固定的单容器运行配置
  .env                       当前镜像摘要和环境快照路径，由部署脚本维护
  current.json               当前成功版本
  previous.json              上一个成功版本
  releases/<版本编号>/
    release.json             镜像摘要、域名与版本编号
    release.py               该版本对应的部署脚本
    runtime.env              私密环境快照
    compose.env              不含业务密钥的版本选择文件
  shared/
    storefront.env           下次发布要使用的环境变量
    .data/                   持久化会话、邮件状态、订单操作账本等
    public/_nuxt/            保留历次发布的哈希静态资源
```

不要在面板里随意编辑 `.env`、`current.json` 和 `previous.json`；要修改业务配置，请编辑 `shared/storefront.env`。

## 4. 填写环境变量

使用 1Panel 文件编辑器打开 `/srv/ozero/shared/storefront.env`。测试阶段至少填写：

```dotenv
NUXT_PUBLIC_SITE_URL=https://ozero.cc
NUXT_PUBLIC_USE_MOCK=false
NUXT_SHOPIFY_STORE_DOMAIN=你的商店.myshopify.com
NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN=你的私有Storefront令牌
NUXT_CUSTOMER_SESSION_SECRET=稳定的随机密钥
NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID=客户账户客户端ID
NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET=客户账户客户端密钥
NUXT_SECURITY_RATE_LIMIT_KEY=独立的稳定随机HMAC密钥
NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER=
NUXT_SHOPIFY_BUYER_IP_HEADER=
NUXT_CONTACT_CAPTCHA_PROVIDER=none
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=none
NUXT_NEWSLETTER_CAPTCHA_PROVIDER=none
NUXT_LOGIN_CAPTCHA_PROVIDER=none
```

`NUXT_SHOPIFY_STORE_DOMAIN` 是 Shopify 原始商店域名，当前项目为 `ozero-store.myshopify.com`，不能填 `ozero.cc` 或 `ozero.com`。测试发布时，服务器 `NUXT_PUBLIC_SITE_URL` 与 GitHub Environment 的 `SITE_URL` 必须同时为 `https://ozero.cc`；生产模板默认的 `https://ozero.com` 需要显式修改。

在自己的终端分别用 `openssl rand -hex 32` 生成会话密钥和独立限流 HMAC 密钥，保存后不要随发布重新生成，也不要复用同一个值。两个可信 IP 头初期必须留空；只有第 8 节的 Cloudflare-only 防火墙、AOP、OpenResty 当前网段与覆盖头、直连拒绝全部验证后才改为 `cf-connecting-ip`。Turnstile 四个 provider 默认保持 `none`，按[运行手册](cloudflare-turnstile-waf-runbook.md#turnstile-widgets)逐项启用。其余 Admin、Judge.me、邮件、联系表单与 Customer Privacy 配置按模板注释填写。应用启动前会拒绝域名不一致、mock 模式或缺少核心凭据的配置。

文件按 dotenv 格式填写；包含空格或 `#` 的值加引号。它以**只读文件**挂进容器，由 Node 解析，不作为 shell 执行，也不通过 Compose 插值解析，因此 `$` 不会被当成 Compose 变量。

启动脚本固定容器内路径：

| 变量 | 容器内路径，对应宿主机 `shared/.data` |
|---|---|
| `NUXT_CUSTOMER_SESSION_DIR` | `/app/.data/customer-sessions` |
| `NUXT_ACCOUNT_EMAIL_STORAGE_DIR` | `/app/.data/account-email` |
| `NUXT_ACCOUNT_ORDERS_DIR` | `/app/.data/account-orders` |

这些路径不需要改成宿主机路径。容器内部监听 `0.0.0.0:3000`，Docker 仅发布宿主机 **`127.0.0.1:3000`**。

到货提醒、动态运费和营销追踪继续保持现有开关；本次不会自动启用。生产追踪兼容 `ozero.com`，仍需显式配置与同意管理，`ozero.cc` 不能发送生产追踪。相关说明见 [账户邮件](shopify-account-email.md)、[订单自助服务](shopify-order-self-service.md)、[到货提醒](back-in-stock.md)、[购物车运费](cart-shipping.md)。

修改 `storefront.env` 后需**重新发布**才会生效。仅在面板点击“重启容器”，仍使用原版本挂载的环境快照。旧快照用于回滚，需和旧镜像一起保留；密钥吊销后应发布新版本，不要回滚到失效密钥。

## 5. 准备 GHCR 私有镜像拉取凭据

镜像仓库为 `ghcr.io/summer-foam/ozero-storefront`。CI 使用自动提供的 `GITHUB_TOKEN` 推送，不需要把 Shopify 密钥放到 CI。

服务器拉取私有镜像需要一个可访问此 GitHub Package 的账号及 **Personal access token (classic)，权限 `read:packages`**。若组织启用了 SSO，还需按组织要求授权；不要使用个人全权限 token。[GitHub 容器仓库认证说明](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)

在服务器切换为实际部署账号后登录一次：

```bash
sudo -iu ozero-deploy
docker login ghcr.io -u 你的GitHub用户名
```

提示密码时粘贴 token。登录信息保存在 `/home/ozero-deploy/.docker/config.json`；完成后 `exit` 返回管理员。**仅在 1Panel 镜像仓库页面填写凭据，不一定会给这个 SSH 用户配置 Docker 登录**，所以必须用 `ozero-deploy` 实测。

首次推送后，在 GitHub Packages 检查镜像可见性和访问权限；本文按私有镜像配置，无需改成公开。

## 6. SSH 和 GitHub Actions 设置

### 专用部署密钥

在本地安全位置执行，口令留空作为 CI 专用密钥，不要覆盖原有密钥：

```powershell
ssh-keygen -t ed25519 -C "ozero-github-actions" -f "$env:USERPROFILE/.ssh/ozero_actions"
```

将 `.pub` 公钥的单行内容填入服务器 `/home/ozero-deploy/.ssh/authorized_keys`，可在前面加 `restrict ` 禁止交互终端和转发。私钥只存 GitHub Secret，不要上传仓库或发送到聊天。

在 GitHub 仓库 `summer-foam/ozero-storefront` → **Settings → Environments** 创建 `droplet`，允许部署的分支设为 `shopify-headless`。若希望每次推送自动发布，不配置每次运行都必须人工审批的 reviewer。

### Secrets

| 名称 | 内容 |
|---|---|
| `DEPLOY_HOST` | Droplet 公网 IPv4，不能用经过橙云代理的 `ozero.cc` |
| `DEPLOY_SSH_KEY` | `ozero_actions` 私钥完整内容，保留换行 |
| `DEPLOY_KNOWN_HOSTS` | 已核实的服务器 SSH 主机公钥记录 |

### Variables

| 名称 | 当前值 |
|---|---|
| `SITE_URL` | `https://ozero.cc`，不加末尾斜杠 |
| `DEPLOY_PORT` | SSH 实际端口，默认 `22` |

在可信 SSH 会话或 DigitalOcean 控制台执行：

```bash
cat /etc/ssh/ssh_host_ed25519_key.pub
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

将**服务器主机公钥**组成一行保存为 `DEPLOY_KNOWN_HOSTS`：

```text
SERVER_IP ssh-ed25519 AAAA...服务器主机公钥...
```

非默认端口使用 `[SERVER_IP]:端口 ssh-ed25519 AAAA...`。这里不是部署账号公钥；CI 使用严格主机验证，不会临时信任未经核对的扫描结果。

工作流已声明 `packages: write`。如果组织策略禁止 Actions 发布 Package，需要在组织或仓库设置中允许此工作流使用相应权限。

## 7. 在 1Panel 创建网站和 HTTPS

### 7.1 测试域名网站

进入 **网站 → 创建网站 → 反向代理**：

| 项目 | 填写 |
|---|---|
| 主域名 | `ozero.cc` |
| 其他域名 | 可填 `www.ozero.cc`，后续跳转到根域名 |
| 代理地址 | `http://127.0.0.1:3000` |
| 缓存 | 初期关闭页面/代理缓存 |

如果已有 `ozero.cc` 网站，修改该网站，不要重复创建。首次 CI 发布前暂时返回 502，属于应用还未启动。

**代理地址的前提：OpenResty 使用 host 网络。** 在面板容器详情中查看网络模式，或执行：

```bash
docker ps --format '{{.Names}}\t{{.Image}}'
docker inspect -f '{{.HostConfig.NetworkMode}}' 你的OpenResty容器名称
```

1Panel 常见默认配置为 host。如果你自行改成了 bridge，OpenResty 内的 `127.0.0.1` 指向自身，不能照抄上述地址。此时可把 OpenResty 接入 Nuxt 的 `ozero_default` 网络，反代地址改为 `http://ozero-storefront:3000`；临时 `docker network connect` 在 OpenResty 重建后会丢失，正式使用要在 OpenResty 的面板编排中保留该外部网络，并避免删除此网络。默认 host 模式不需要这一步。

### 7.2 HTTPS 证书

建议通过 **1Panel → 网站/证书** 添加 Cloudflare DNS 账号，使用具有当前域名 DNS 编辑权限的 token，通过 DNS 验证申请覆盖 `ozero.cc`、`*.ozero.cc` 的证书，并启用自动续期；在网站 HTTPS 设置中选择该证书，开启 HTTPS 和强制 HTTPS 跳转。

如果已经在 Cloudflare 创建了 Origin CA 证书，也可以通过 1Panel 证书页面上传证书和私钥再绑定网站。Origin CA 供 Cloudflare 回源验证；绕过代理直连时浏览器可能不信任。

Cloudflare 设置：

- `ozero.cc` 根域名 A 记录指向 Droplet，`www` CNAME 指向根域名，两者开启橙云代理。
- SSL/TLS 使用 **Full (strict)**，不要用 Flexible。
- 检查没有指向旧服务器的 AAAA 记录。
- 你目前开启的开发模式会临时绕过边缘缓存，通常三小时后自动关闭，不会清空已有缓存。正式检查缓存前关闭它。

参考：[Cloudflare Full (strict)](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/full-strict/)、[Origin CA](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/)、[Authenticated Origin Pulls](https://developers.cloudflare.com/ssl/origin-configuration/authenticated-origin-pull/)、[开发模式](https://developers.cloudflare.com/cache/reference/development-mode/)。

### 7.3 测试站禁止索引与代理头

在 1Panel 的 **ozero.cc 网站配置文件**中，找到该站点的 HTTPS `server { ... }`，加入下面内容。若已有同名 location，请修改原位置，不要重复声明；保存前使用面板的配置校验。

```nginx
add_header X-Robots-Tag "noindex, nofollow, noarchive" always;

location = /robots.txt {
    default_type text/plain;
    return 200 "User-agent: *\nDisallow: /\n";
}
```

在面板生成的 `location /` 反向代理配置内，确认以下指令；已有同名指令时替换，不要重复添加：

```nginx
proxy_set_header Host $host;
proxy_set_header X-Forwarded-Host $host;
proxy_set_header X-Forwarded-Proto $scheme;
proxy_read_timeout 90s;
proxy_cache off;
```

**测试站响应头继承：** 若 `location /` 已含 `add_header X-Cache`、HSTS 等指令，上层 `server` 的 `add_header X-Robots-Tag` 可能不再继承。请在该 location 内也显式加入 `add_header X-Robots-Tag "noindex, nofollow, noarchive" always;`。`/_nuxt/builds/latest.json` 同样有自己的 `add_header Cache-Control`，测试站可在该 location 内追加 noindex。正式域名配置不应包含测试站的 noindex。

公网 `/robots.txt` 也需检查：Cloudflare 的 **Managed robots.txt** 会在源站内容前追加自己的规则，其中可能包含 `Allow: /`，与测试站全站禁止规则并存。测试域名应关闭该功能，再确认公网返回预期规则；仅检查源站文件不足以证明边缘响应正确。[Cloudflare 官方说明](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/)

不要为 `/api/*` 或账户、购物车、结账页面启用 Cache Everything；检查已有 Cloudflare 规则也未强制缓存这些响应。

### 7.4 让 OpenResty 提供历次构建的静态资源

此步骤必须完成：Nuxt 的静态资源清单在构建时生成，仅把旧文件放进 Nuxt 容器，仍可能返回 404。发布脚本会保留旧资源，由 OpenResty 直接读取共享目录，供尚未刷新的浏览器页面继续加载。

在 **应用商店 → 已安装 → OpenResty** 的编排/配置编辑处，为现有 OpenResty 服务的 `volumes` 增加下面一项，保留原有网络、端口和其他挂载。按面板提示重建 OpenResty；这会短暂影响它代理的所有网站，安排在首次上线前完成。不要直接修改正在运行的容器文件，配置必须能在重建后保留。

```yaml
volumes:
  # 保留原有条目，追加这一条
  - /srv/ozero/shared/public:/ozero-static:ro
```

只挂载公开资源目录，不要挂载整个 `/srv/ozero`，其中含有环境密钥和客户数据。`public` 使用上文的 2775 权限，使 OpenResty 的工作进程可以读取；私密目录仍保持原权限。

把仓库的 [`deploy/openresty-assets.conf`](../deploy/openresty-assets.conf) 内容加入该网站 HTTPS `server` 块，与 `location /` 同级。已有 `/_nuxt/` 或 latest.json 配置时替换原配置，不要重复添加。它将静态资源对应到 `/ozero-static/_nuxt/*`，文件不存在直接返回 404；其中 `/_nuxt/builds/latest.json` 单独代理当前容器且不缓存，确保失败发布与回滚不会让浏览器误判当前版本。若使用 bridge 网络，这个 exact location 的代理地址也要按第 7.1 节修改。保存后执行面板配置校验并重新加载。[Nginx 文件路径映射说明](https://nginx.org/en/docs/http/ngx_http_core_module.html#root)

首次发布后，在服务器创建一个不属于当前构建清单的临时公开文件，验证 OpenResty 确实直接读取共享目录：

```bash
STATIC_PROBE="ozero-static-check-$(date +%s).txt"
printf 'ozero-static-ok\n' > "/srv/ozero/shared/public/_nuxt/$STATIC_PROBE"
chmod 644 "/srv/ozero/shared/public/_nuxt/$STATIC_PROBE"
curl --fail --resolve ozero.cc:443:127.0.0.1 "https://ozero.cc/_nuxt/$STATIC_PROBE"
rm -- "/srv/ozero/shared/public/_nuxt/$STATIC_PROBE"
```

预期返回 `ozero-static-ok`。使用 Origin CA 时，该本机 curl 需要通过 `--cacert` 指定对应的 Cloudflare Origin CA 根证书；不应关闭证书验证。如果返回 403，检查只读挂载和公开资源目录权限；404 通常表示网站未加载静态资源配置。此检查绕过 Cloudflare 缓存，但保留域名和 TLS 验证。

## 8. 防火墙与 Shopify 地址

在 DigitalOcean Cloud Firewall 绑定此 Droplet：80/443 只允许 [Cloudflare 官方网段](https://www.cloudflare.com/ips/)（分别从[官方 IPv4](https://www.cloudflare.com/ips-v4/)和[官方 IPv6](https://www.cloudflare.com/ips-v6/)列表获取并记录更新时间）；不公开 3000；1Panel 管理端口限制到管理员来源。SSH 限制为经过审核的管理员/自动化来源并只用密钥认证；GitHub 托管 runner 出口会变化，若无法限制来源，应先采用固定出口或其他受控部署通道，不能长期把 SSH 对全网开放。不要在核对管理员和部署访问前启用拒绝规则。

1Panel 或系统防火墙之外，还要考虑 Docker 的端口转发规则；本文直接把 3000 绑定回环地址，避免依赖 UFW 是否拦截 Docker 转发。[1Panel 防火墙说明](https://1panel.cn/docs/v2/user_manual/hosts/firewall/)

Full (strict) 只验证加密与源站证书，不等于源站隔离。按[Cloudflare 安全运行手册的源站基线](cloudflare-turnstile-waf-runbook.md#required-origin-baseline)设置 HTTP/HTTPS 默认拒绝 vhost，只有精确 `server_name`/`Host` 才能进入反向代理；再启用并由 OpenResty 强制 Authenticated Origin Pulls。从官方列表生成 `set_real_ip_from` 条目，设置 `real_ip_header CF-Connecting-IP`，通过配置测试后才 reload。反向代理必须覆盖 `CF-Connecting-IP`，不能转发访客自带值。Cloudflare 全局 AOP 客户端证书由所有客户共享，只能证明请求来自 Cloudflare 网络；优先采用 zone 自定义证书，条件允许时采用边界更窄的 per-hostname 证书。用外部网络验证未知 Host、源站 IP 直连和缺少 AOP 客户端证书的请求都不能得到店铺内容，同时正常 Cloudflare 域名访问成功。

`NUXT_SHOPIFY_BUYER_IP_HEADER` 和 `NUXT_SECURITY_TRUSTED_CLIENT_IP_HEADER` 初期保持空值。只有上述 Cloudflare-only 防火墙、AOP、当前网段、覆盖头和直连拒绝全部通过后，才同时设置为 `cf-connecting-ip`。永不使用 `X-Forwarded-For` 作为应用限流或 Shopify buyer IP。

在对应 Shopify Headless / Customer Account 设置中登记：

| 项目 | 测试地址 |
|---|---|
| 店铺网站 | `https://ozero.cc` |
| 登录回调 | `https://ozero.cc/api/shopify/auth/callback` |
| 退出返回 | `https://ozero.cc/login?logged_out=1` |
| 如启用嵌入式订单审核页 | `https://ozero.cc/shopify/account-requests` |

另行登记 JavaScript origin `https://ozero.cc`。部署前必须从真实 `checkoutUrl` 重读主机；该值用于结账 URL allowlist，不等同于 Customer Privacy 的 cookie 共享边界。正式站受支持的 Customer Privacy 方案要求 Shopify 已连接、与 storefront 同一可注册根域的结账主机（例如 `checkout.ozero.com`），配置裸域名后还要在该结账主机实测同意状态。`*.myshopify.com` 与 `ozero.com` 跨根，无法共享店面同意 cookie，只能作为记录明确、经隐私/法务显式接受的不受支持例外，不能写成默认方案，也不要自行拼接 `checkout.<shop>.myshopify.com`。`NUXT_SHOPIFY_CHECKOUT_ALLOWED_HOSTS` 仅填写额外、精确、已验证的结账/账户主机，原始 `NUXT_SHOPIFY_STORE_DOMAIN` 已单独受信任。

实际启用的 Shopify webhooks 直接登记 `/api/shopify/webhooks/account-orders` 与 `/api/shopify/webhooks/restock`；邮件 provider 如启用则登记 `/api/webhooks/restock-plunk` 或 `/api/webhooks/restock-resend`。不要只靠旧域名跳转转发 webhook；如果 WAF 拦截服务端 POST，根据日志为准确路径调整规则，仍由应用验证签名。通用 challenge 必须排除 `/api/shopify/auth/account`、`/api/shopify/auth/session`、`/api/shopify/auth/logout`、`/api/shopify/auth/callback`、`/api/shopify/account/**`、webhooks、`/api/shopify/merchant/**` 和嵌入式 merchant 页面。`POST /api/shopify/auth/login` 也不套通用 challenge，但保留独立的 30/900 秒 block-only 限流规则。

## 9. 首次自动发布

完成服务器目录、环境文件、GHCR 登录、SSH 和 GitHub 配置后，将本次改动提交并推送到 `shopify-headless`。现有其他未提交业务改动由你确认后提交，不要提交本地 `.env`。

在 GitHub → Actions 查看 **Deploy OZERO to 1Panel**：

1. 部署脚本测试、项目单元测试与 `pnpm build:dev`。
2. Docker 内单独进行真实生产构建，基础镜像与运行镜像同平台。
3. 用虚构配置在隔离网络的临时容器验证启动与首页 SSR，不连接 Shopify。
4. 推送版本镜像到 GHCR，记录 `@sha256:...` 摘要。
5. SSH 上传小型版本信息与脚本；服务器拉取固定摘要的镜像。
6. 在预检容器校验真实环境，并合并静态资源；此时旧应用仍在运行。
7. 停止旧应用，重建单个 `ozero-storefront`，检查健康版本及首页 SSR。

如果部署失败后点击 **Re-run jobs**，运行编号中的 attempt 会变化，生成新的版本目录，不覆盖已有快照。手动 `workflow_dispatch` 触发要求该工作流也存在于仓库默认分支；首次直接推送目标分支即可。[GitHub 官方说明](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

在 **1Panel → 容器**查看 `ozero-storefront` 的状态、健康状态、日志、端口和挂载，预期仅映射 `127.0.0.1:3000`。

服务器可执行：

```bash
curl -fsS http://127.0.0.1:3000/api/health
docker logs --tail 100 ozero-storefront
cat /srv/ozero/current.json
curl -I https://ozero.cc
curl -fsS https://ozero.cc/robots.txt
```

验收：健康接口版本与本次发布相同；首页和真实商品页正常；测试站含 noindex；购物车、优惠码、登录/退出和 Shopify Checkout 正常。业务密钥填写完整后，再验证已启用的邮件、订单和 webhook 功能。自动健康检查不能代替这些真实业务验收。

## 10. 回滚与备份

### 自动回滚

拉取镜像或预检失败时，旧容器保持运行。切换后启动或 SSR 检查失败时，恢复上一版镜像摘要及对应环境快照，重新创建容器并验证。CI 原运行仍显示失败。

首次部署没有上一版时，移除失败项目容器，不删除持久化目录。如果提示 `recovery also failed`，检查面板容器日志、镜像是否被删除、磁盘是否已满。Compose 自身配置或外部 Cloudflare/Shopify 改动不在自动回滚范围内。

### 手动恢复上一版

在服务器管理员终端执行：

```bash
PREVIOUS_RELEASE="$(python3 -c 'import json; print(json.load(open("/srv/ozero/previous.json"))["id"])')"
sudo -u ozero-deploy python3 "/srv/ozero/releases/$PREVIOUS_RELEASE/release.py" "$PREVIOUS_RELEASE" --rollback
```

`previous.json` 只有第二次成功发布后才存在。回滚后 previous 指向刚退出的版本。不要用面板的“镜像更新”直接切换标签，它不会同步环境快照和发布记录。

发布进程被强制结束后可能留下 `/srv/ozero/.deploy-lock`。确认没有发布进程和 Actions 正在执行后，才用 `rmdir /srv/ozero/.deploy-lock` 移除空锁；不要在发布中删除锁。

### 在 1Panel 配置备份

通过 **计划任务 → 目录备份**或自己的备份流程保存 `/srv/ozero`，备份账户选择独立存储。该目录包含私钥和环境快照，备份需限制访问并加密。仅备份 Docker 镜像不能恢复客户数据。

需要一致的文件快照时，在维护窗口先停止 `ozero-storefront`，备份完成后启动同一容器；不要并行启动另一个应用实例。备份前后的示例命令是 `docker stop ozero-storefront` 与 `docker start ozero-storefront`。若使用计划任务，确保备份失败时也能恢复容器。

保留最近 3–5 个成功版本及其镜像，不要删除 `current.json` / `previous.json` 引用的镜像和目录。GHCR 清理策略也要保留这些摘要；Docker 清理后手动回滚会重新拉取镜像，因此仓库凭据需保持有效。定期检查：

```bash
docker system df
du -sh /srv/ozero/releases /srv/ozero/shared
df -h
```

共享静态资源保留更久，避免尚未关闭的浏览器页面加载旧哈希文件时出现 404。不要清理 `shared/.data`。容器日志已限制为每份 10 MB、最多 3 份。

## 11. 下周切换到 ozero.com

本节仅为摘要；执行时以[域名切换运行手册](domain-cutover-runbook.md)为准。域名同时影响构建和运行配置，**必须重新构建镜像**，不能只改 DNS 或只重启容器。

### 先准备

1. 记录当前版本并完成备份。
2. 在 1Panel 申请/导入覆盖 `ozero.com`、`*.ozero.com` 的证书。
3. 在面板创建 `ozero.com` 反向代理站点，仍指向同一 Nuxt 容器，绑定正式证书，并加入第 7.4 节的静态资源配置；不要复制测试站的全站 noindex / `Disallow: /`。
4. Cloudflare 准备正式根域名 A 记录和 `www` CNAME，开启代理和 Full (strict)。如果正式域名当前承载其他网站，记录旧 DNS，安排切换窗口。
5. Shopify 先新增正式登录回调、登出地址、网站 URL、Customer Privacy、嵌入式 app 和实际启用的 webhook 地址；保留仍在排空的旧回调/webhook 登记。所有新 webhook 必须在移除旧地址前完成签名测试与 2xx/副作用/幂等验收。

### 在维护窗口切换

1. 将 `/srv/ozero/shared/storefront.env` 中 `NUXT_PUBLIC_SITE_URL` 改为 `https://ozero.com`，同步依赖域名的已启用配置，保留会话密钥。
2. 将 GitHub `droplet` Environment 的 `SITE_URL` 改为 `https://ozero.com`。
3. 推送提交或重新运行工作流，生成并发布正式域名镜像。域名不匹配会在预检时阻止切换。
4. 正式 DNS 指向本机并先验收 apex。停止 `ozero.cc` 发起新 OAuth，但保留精确旧 callback 原样到达旧运行版本且不跳转；按应用 10 分钟 transaction TTL 加安全余量排空，并按 Host 监控旧 callback 流量。
5. 同时监控新旧 webhook；新地址稳定且旧地址重试/流量达到变更单阈值后，先移除旧 webhook 登记，再移除已排空的旧 callback 登记。
6. 只有排空证据齐全后，才把精确 `www.ozero.com` 和精确 `ozero.cc` 的 GET/HEAD 配置为保留路径与查询参数的永久跳转到 `https://ozero.com`，其他方法（包括 POST）返回 404。最终阶段前不得套用 host-wide 跳转。保留旧域名证书以完成 HTTPS 握手；禁止 `*.ozero.cc` 或整区通配跳转，`mail.ozero.cc`、`mail-api.ozero.cc`、`mail-www.ozero.cc`、`mail-docs.ozero.cc` 必须保持原用途。
7. 清除必要的 Cloudflare 旧缓存，关闭开发模式并验收。

| 检查项 | 预期 |
|---|---|
| `ozero.com` | 正式店铺正常 |
| `www.ozero.com/原路径` | 永久跳转到根域名同一路径 |
| `ozero.cc/原路径` | 仅在 callback/webhook 最终排空后永久跳转到正式域名同一路径；POST 返回 404 |
| canonical / hreflang / sitemap | 使用 `ozero.com` |
| 正式 robots | 开放可索引页面，账户等私有路径继续排除 |
| 登录、购物车、结账、已启用 webhook | 在正式域名重新验收 |

域名改变后用户需要重新登录，并重新建立浏览器本地购物车、Wishlist 与同意状态；不复制跨域 Cookie/localStorage。正式站必须确认移除测试站的全局 `X-Robots-Tag: noindex` 和 `robots.txt` 的 `Disallow: /`，同时保留账户/购物车/结账等私有路由的 noindex/no-store。Shopify webhook 应先新增和测试正式接收地址，再监控排空并移除旧地址，不能依赖跳转维持 POST 投递。完整门禁以域名切换运行手册为准。

若需回退，先恢复旧版本镜像与快照，再同步恢复面板网站/跳转、GitHub `SITE_URL`、`storefront.env`、Shopify 地址以及必要的 DNS。版本回滚不会撤销已发生的 Shopify 外部业务操作。

## 12. 验证与适用边界

```bash
pnpm test:deploy
pnpm test
pnpm build:dev
```

部署测试分为：Python 的真实临时目录事务测试（Docker 操作由测试替身代替），以及 Node 的镜像内配置解析测试。CI 还会构建真实 Linux 镜像并验证隔离容器启动及首页 SSR。

本次本地已完成：

| 验证 | 结果 |
|---|---|
| 部署与回滚测试 | Windows 与 Linux 容器均通过 4 项 Node + 9 项 Python 测试 |
| 全量项目测试 | 240 个文件、1408 项通过（`pnpm test --maxWorkers=4`） |
| Linux 生产镜像 | Node 24.18.0 / Debian bookworm / amd64 完整构建通过 |
| Windows 开发构建 | `pnpm build:dev` 通过，兼容本机原有构建流程 |
| 实际运行容器 | 无外网、虚构凭据下，预检、非 root 启动、健康版本和首页 SSR 通过 |
| 静态资源代理 | 临时 Nginx 配置校验通过；旧清单外资源可读，缺失资源 404；共享指针故意写错时，latest.json 仍跟随当前容器且不缓存 |
| 配置文件 | 工作流 YAML/Bash、Compose、修改文件 ESLint 检查通过 |

Linux 构建同时修复了现有 `unhead/server` 跟踪路径：Nitro 现在接收解析后的真实文件路径，避免在 Linux 中把包子路径当成 `/app/unhead/server`。镜像内首页 SSR 已覆盖这项回归。

**本地代码检查不代表服务器已部署。** 首次 CI 要验证镜像构建、GHCR 权限、Docker/Compose 与挂载权限；面板网络、证书、Cloudflare 和 Shopify 业务按本文现场验收。

## 13. 服务器现场记录（2026-09-15）

### 环境与发布目标

- 独立 DigitalOcean 服务器：Ubuntu 24.04.5 / x86_64 / 4 GB 内存；Docker 29.8.0、Compose 5.5.1、Python 3.12.3。
- 发布分支：`shopify-headless`；提交：`8af9fd29f8c2082e3dfa1d03f72f16fbbaf2f00f`。
- 测试域名：`https://ozero.cc`；部署目录：`/srv/ozero`；1Panel 的 `openresty` 容器采用 host 网络。
- CI：[运行 34947878659](https://github.com/summer-foam/ozero-storefront/actions/runs/34947878659)，attempt 6 全部成功，服务器发布步骤于北京时间 20:28:45 完成。
- 当前版本：`8af9fd29f8c2082e3dfa1d03f72f16fbbaf2f00f-34947878659-6`。
- 当前镜像：`ghcr.io/summer-foam/ozero-storefront@sha256:5017dda1a91c27cafbe39c3148dd88840af9b4e35deab1c7339ea31d46b6f667`。

### 排查与修复

此前三份失败发布目录已有镜像和环境快照，但没有运行中的 `ozero-storefront` 容器，也没有 `current.json`。复现镜像预检后确认：服务器 `NUXT_PUBLIC_SITE_URL=https://ozero.com` 与镜像测试域名不一致；`NUXT_SHOPIFY_STORE_DOMAIN` 误填为测试网站域名；会话密钥为空。

已将站点改为 `https://ozero.cc`、Shopify 域名改为 `ozero-store.myshopify.com`，并在服务器生成一次 64 字符随机会话密钥。其他业务凭据保留。`storefront.env` 与 Compose 文件调整为 `ozero-deploy:ozero`、权限 `640`。

变更前备份位于 `/srv/ozero/backups/20260915T121748Z-config/`，包含原环境文件、Compose、站点和反向代理配置；备份目录仅 root 可访问。旧失败发布快照保持不变。备份含敏感配置，不应下载到公开目录或提交仓库。

OpenResty 已有 `/srv/ozero/shared/public:/ozero-static:ro` 挂载。本次在 `/opt/1panel/www/sites/ozero.cc/proxy/ozero-assets.conf` 加入共享哈希资源和 latest.json 路由，并在该测试站的代理 location 显式设置 noindex；去除了重复的代理头。配置经 `nginx -t` 校验后重载。

工作区 `.ssh/` 已同时加入 `.gitignore` 和 `.dockerignore`。管理员 SSH 私钥的 Windows ACL 已收紧到文件所有者；主机指纹经用户在服务器控制台核实后保存到工作区 `.ssh/known_hosts`。

### 已取得的验证证据

| 检查 | 结果 |
|---|---|
| 本机部署脚本测试 | 4 项 Node + 9 项 Python 通过 |
| 本机项目单元测试 | 240 文件、1410 项通过 |
| 修正后真实镜像预检 | 配置校验与共享静态资源准备通过 |
| Shopify Storefront 只读查询 | HTTP 200，返回 OZERO 店铺及真实可售商品 |
| 源站 HTTPS | 使用 Cloudflare 官方 ECC Origin CA 根证书验证通过 |
| 源站 robots | HTTP 200，`Disallow: /`，并含 `X-Robots-Tag: noindex` |
| GitHub CI 完整发布 | 测试、`build:dev`、Linux 镜像构建、隔离启动/SSR、GHCR 推送和 SSH 发布全部成功 |
| 公网 HTTP/API 验收 | 25 项检查通过，覆盖实际版本、商品、页面、资源、登录发起、购物车与结账准备 |
| 页面 | 英/日首页、PLP、PDP、搜索、购物车、登录、About、Contact、FAQ、隐私页 HTTP 200；博客按现有关闭配置返回 404 |
| SEO 与缓存 | 正常页面 canonical 使用 `ozero.cc`，页面含 noindex；会话、购物车、结账返回 no-store；latest.json 不缓存 |
| 登录发起 | 返回 Shopify 授权地址，回调为 `https://ozero.cc/api/shopify/auth/callback`，事务 Cookie 含 Secure/HttpOnly；未访问授权地址或发送验证码 |
| 临时购物车 | 创建、追加、恢复、数量更新、无效优惠码与移除通过；结账准备返回受信任的 `ozero-store.myshopify.com` 地址；测试商品已清空 |
| 共享静态资源 | 新建单个不在当前 Nitro 清单中的临时公开文件，源站 HTTPS 可读取，检查后删除；不存在的资源返回 404 |
| 构建指针 | 公网、OpenResty 源站、当前容器的 latest.json 内容一致 |
| 公网 robots 复核 | 用户关闭 Cloudflare Managed robots.txt 后，精确返回 `User-agent: *` 与 `Disallow: /`，不再追加 Allow |
| 容器最终状态 | healthy、0 次重启、UID/GID 10001、只读根目录，仅映射 `127.0.0.1:3000`，版本与 `current.json` 一致 |

公网综合验收后另有 5 项最终检查通过：旧资源路径、构建指针一致性、robots、健康版本以及容器运行限制。首次成功发布尚无 `previous.json`；后续第二次成功发布才会产生可回滚的上一版。不要把此前失败发布目录当成已验证的回滚版本。

### 正式业务前仍需验收

- 联系表单收件地址和 provider 尚未配置，不能视为联系邮件已接通。
- 完整会员登录/退出、真实邮件投递、支付及实际启用的 Shopify webhook，需要在测试域名逐项验收。部署健康检查不会提交订单或付款。
- 本次完成的是 SSH、CI、容器和公网 HTTP/API 验收，没有进行浏览器渲染、移动真机或真实支付测试。
- 本次保持真实统计上报、到货提醒与发送功能关闭。正式域名切换继续按第 11 节执行。

## 官方参考

- [1Panel 网站管理](https://1panel.cn/docs/v2/user_manual/websites/websites/)
- [1Panel 创建网站](https://1panel.cn/docs/v2/user_manual/websites/website_create/)
- [1Panel 编排](https://1panel.cn/docs/v2/user_manual/containers/compose/)
- [Docker Compose 更新容器](https://docs.docker.com/reference/cli/docker/compose/up/)
- [GitHub Container Registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [Cloudflare Origin CA](https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/)
