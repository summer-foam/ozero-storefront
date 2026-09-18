# Managed Turnstile 接入

## 范围与现有实现

本次仅启用联系表单和游客查单，复用管理员在 Cloudflare Dashboard 创建的 Managed widget：

- Site key：`0x4AAAAAAE6FNrTIMiouc43Y`（公开值，可以提交仓库）。
- Widget 域名：`ozero.com`、`ozero.cc`，由管理员确认；尚未通过 Cloudflare API 核验。
- 模式：Managed，显示验证控件，是否需要勾选由 Cloudflare 判断。

| 入口 | 页面 | 接口 | Siteverify action |
|---|---|---|---|
| 联系表单 | `/contact` | `POST /api/contact` | `contact` |
| 游客查单 | `/orders/track` | `POST /api/shopify/orders/track` | `guest_order_lookup` |

这两个入口已有 `ManagedTurnstileChallenge.client.vue`、token 提交、失效清理和重试逻辑。`server/utils/security/turnstile.ts` 负责调用 Cloudflare Siteverify，要求成功结果、正确 action 及精确 hostname；缺失配置或提供方故障返回 503，无效、过期、重复、错误 action/hostname 的 token 返回 403。业务逻辑只在验证通过后继续。

本次不调整登录和 newsletter 的 Invisible 配置，不增加受保护入口。

### 验证码重试交互

联系表单和游客查单共用组件不再显示额外的“重试”按钮，用户在验证码控件内完成重新验证。原有失败、过期和超时后的控件重置，以及提交后的重新挂载保持不变；旧 token 会清空，取得新 token 前仍禁止提交。若验证码脚本完全加载失败、控件未出现，需要刷新页面恢复。

此按钮调整已在本地代码中实现，需发布新版本后才在线上生效；不改变下方已有部署的验收状态。

## 服务器配置

在现有 `/srv/ozero/shared/storefront.env` 中更新相应变量，保留其他业务配置。Secret 必须来自上述 Site key 对应的同一个 widget，由管理员在服务器填写，不放入聊天、Git 或公开环境变量。

```dotenv
NUXT_PUBLIC_TURNSTILE_MANAGED_SITE_KEY=0x4AAAAAAE6FNrTIMiouc43Y
NUXT_TURNSTILE_MANAGED_SECRET=<在服务器填写对应的真实Secret>
NUXT_TURNSTILE_HOSTNAMES=ozero.cc
NUXT_CONTACT_CAPTCHA_PROVIDER=turnstile
NUXT_GUEST_ORDER_CAPTCHA_PROVIDER=turnstile
```

以上是**凭据就绪后的目标配置**，不要将 Secret 占位符作为真实配置发布。Secret 配置及部署前检查完成前，两个 provider 保持 `none`。

每个 Nuxt 部署只接受自己的 hostname：

| 实际部署的 `NUXT_PUBLIC_SITE_URL` | `NUXT_TURNSTILE_HOSTNAMES` |
|---|---|
| `https://ozero.cc` | `ozero.cc` |
| `https://ozero.com` | `ozero.com` |

Widget 可同时允许两个域名，但单个服务器配置不应直接填写 `ozero.com,ozero.cc`。旧域名若只负责重定向，无需为该重定向单独启用验证。域名迁移须同时遵循 [域名切换运行手册](domain-cutover-runbook.md)。不向生产 widget 添加 localhost，也不将真实生产 key 写入本地测试配置。

启动器自动同步对应的 `NUXT_PUBLIC_*_CAPTCHA_PROVIDER`；不要手动添加冲突值。Secret 只进入服务端 runtime config，Site key 才对浏览器公开。

## 发布与验收

部署会将 `shared/storefront.env` 保存到新发布目录的 `runtime.env`。仅修改共享文件、重启当前容器，或重跑已经激活的相同 release ID，均不会更新当前发布快照。通过现有发布流程生成并激活新版本，保留旧版本快照用于回滚；不要覆盖当前快照来绕过发布机制。

按以下顺序验证：

1. 检查 Secret 已配置、Site key 匹配、hostname 与部署域名一致，且两个 provider 的前后端值一致。
2. 使用真实 widget 在目标域名验证 `/contact` 和 `/orders/track` 的加载、成功、过期及重试状态；清除 token 后不能提交。
3. 在隔离联调或经授权的测试数据上，以新 token 验证受保护接口通过；再使用相同 token 请求，确认 403 且业务处理不再发生。不要用真实客户联系信息发送未经授权的邮件。
4. 验证缺失 token、错误 action、错误 hostname 被拒绝，以及提供方不可用时不会跳过验证。
5. 确认首页、商品页、购物车及结账原有流程正常。

本地测试使用 Cloudflare 测试 key 或模拟 Siteverify 响应，不等同于生产真实 token 验收。测试 key 不得放入生产配置。参考 [Cloudflare 服务端验证](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) 与 [测试说明](https://developers.cloudflare.com/turnstile/troubleshooting/testing/)。

回滚某个入口时，将对应的 `NUXT_CONTACT_CAPTCHA_PROVIDER` 或 `NUXT_GUEST_ORDER_CAPTCHA_PROVIDER` 改回 `none`，再发布新版本；现有限流和请求校验继续保留。其他线上防护按 [Cloudflare 安全运行手册](cloudflare-turnstile-waf-runbook.md) 处理。

## 2026-09-18 检查记录

- 只读检查服务器确认：当前发布域名为 `https://ozero.cc`，release 为 `122f1e502a67325095439f86606ff8c95714e96d-35202781909-1`。
- 检查时共享配置和当前快照的两个 Managed provider 均为 `none`，未定义 Managed Site key、Secret 或 hostname。
- 管理员已在服务器填写 Secret。服务器内向 Cloudflare Siteverify 提交无效测试 token，返回预期的 token 无效结果，基础凭据检查通过；Secret 未输出或下载。该探测不代替真实 widget 配对验证。
- 已将共享配置的 Managed Site key、`NUXT_TURNSTILE_HOSTNAMES=ozero.cc` 和两个 provider 配置为目标值；原配置备份位于 `/srv/ozero/backups/20260918T020241Z-turnstile-managed/`，目录仅 root 可访问。
- 发布前发现现有请求限流器所需的 `NUXT_SECURITY_RATE_LIMIT_KEY` 未配置，已在服务器生成独立的 32 字节随机密钥并保存；生成前配置备份位于 `/srv/ozero/backups/20260918T020533Z-turnstile-rate-limit/`。可信 IP 头配置未变更。
- 现有提交 `122f1e502a67325095439f86606ff8c95714e96d` 的 [发布流程 35297803544](https://github.com/summer-foam/ozero-storefront/actions/runs/35297803544) 全部成功：全量测试、Linux 镜像构建、启动及 SSR 检查、部署均通过。
- 当前版本为 `122f1e502a67325095439f86606ff8c95714e96d-35297803544-1`，镜像摘要为 `sha256:0e0e817c50bb6203ca801c81f6d272ed07e2b29aa3a12444aa91ff7c1e4de88f`；previous 保留 `122f1e502a67325095439f86606ff8c95714e96d-35202781909-1`。
- 发布快照确认 Secret 和限流密钥已配置，Managed Site key 与 hostname 正确，两个 Managed provider 为 `turnstile`。页面公开配置中的登录和 newsletter provider 仍为 `none`。
- 浏览器检查 `https://ozero.com/contact` 时，其 canonical 仍为 `https://ozero.cc/contact`。当前为 `ozero.cc` 部署；不能将 widget 的双域名许可等同于两个域名的业务接口均已完成迁移。
- 本地 11 个相关测试文件、131 项测试通过，覆盖控件生命周期、两个表单、Siteverify、接口校验和 provider 同步。涉及 Cloudflare/邮件/Shopify 的测试使用模拟响应。
- `pnpm build:dev` 通过；执行时仅在命令环境中将 `NUXT_PUBLIC_SITE_URL` 设为 `https://ozero.cc`，满足现有生产域名校验，未修改本地环境文件。Windows 构建仅用于验证，服务器仍使用 CI 构建的 Linux 镜像。
- 正式页面 `/contact`、`/orders/track` 均已显示 Managed 控件；无 token 时提交按钮禁用。两个实际接口分别测试缺失 token 和伪造 token，四次均返回 403 与 `private, no-store`；联系表单分别返回 `captchaRequired`、`captchaFailed`，未发送邮件。
- 发布后 `/api/health` 返回新版本及 `status: ok`；首页、联系页、游客查单页、男装列表、购物车页均返回 HTTP 200 HTML。
- 自动化浏览器挑战返回 `600010`。[Cloudflare 错误码说明](https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/error-codes/) 将 `600*` 归为挑战失败/机器人行为检测。获得用户对普通 Chrome 的访问授权后，`https://ozero.cc/orders/track` 已实际显示 `Verification complete.` 与 Cloudflare 的“成功！”，提交按钮可用。
- 普通 Chrome 的真实前端挑战已通过；继续进行虚构查单信息的接口验收时，浏览器曾报告另一个扩展弹窗打开而暂停自动化。用户关闭弹窗并确认继续后，仍可枚举保留的查单标签页，但表单输入及标签页接管操作持续超时，未能确认提交请求。尚未记录真实 token 的服务端通过与重放结果；需恢复浏览器连接后补验。
- **状态：`ozero.cc` 已部署启用，拒绝路径和普通 Chrome 的真实前端挑战已验证；真实 token 的接口放行与重放测试仍待完成，不能据此宣称端到端验收全部完成。** `ozero.com` 的后端域名切换不在本次变更内。
