# Invisible Turnstile 接入

> 最新状态（2026-09-18）：相关代码已推送为 `29e8457`；线上登录页已确认对应 Site key 与 provider 生效。管理员纠正 Dashboard Widget Mode 为 Invisible 后，原代码已无验证码占位或可见面板。下方“配置预置”部分为此前历史记录；真实业务接口放行与重放验收仍待完成。

## 范围与现有实现

复用管理员已创建的 Invisible widget，公开 Site key 为 `0x4AAAAAAE6FzLKp2DTgHLdB`。管理员已确认 Dashboard 模式为 Invisible、允许域名为 `ozero.com` 和 `ozero.cc`；尚未通过 Cloudflare 管理 API 核验 widget 元数据。

| 入口 | 现有接口 | Siteverify action |
|---|---|---|
| 登录与注册发起 | `POST /api/shopify/auth/login` | `login` |
| 页脚订阅与 Newsletter 弹窗 | `POST /api/shopify/newsletter` | `newsletter` |

两个入口已使用 `TurnstileChallenge.client.vue` 的 Invisible 模式：显式渲染，提交时调用 `execute()` 获取 token，通过现有业务接口发送。登录由 `useShopifyLogin` 编排，订阅由 `useNewsletterSubscription` 编排；失败时不继续业务请求，重试会重新验证。登录后的 Shopify 托管认证和订阅业务逻辑不变。

服务端复用 `server/utils/security/turnstile.ts`，校验成功结果、精确 action 和部署 hostname。无效、过期、重放及 action/hostname 不匹配拒绝为 403；缺少配置或提供方故障不放行，返回 503。实际登录或订阅业务只在验证通过后执行。

不改联系表单和游客查单的 Managed widget，不向购物车、结账、OAuth 回调、webhooks 或其他业务入口新增验证。无感模式由 Cloudflare widget 配置决定，不能靠隐藏 Managed 控件实现。

## 配置及生效方式

### 控制台 `refresh-timeout` 警告

`refresh-timeout` 只适用于 Managed 模式的交互挑战超时。Invisible 模式收到该参数时，Cloudflare 会记录 `setting refresh-timeout has no effect on an invisible/non-interactive widget and will be ignored`；这表示参数被忽略，本身不代表验证失败。参见 [Cloudflare 控件参数说明](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/#complete-configuration-reference)。

共享组件仅在 `mode="managed"` 时传入 `'refresh-timeout': 'never'`，Invisible 模式省略该字段。`refresh-expired`、提交时执行与 token 生命周期逻辑保持原有行为。发布后检查登录或订阅入口的控制台不再出现上述警告，并确认验证和提交正常；联系表单与游客查单继续使用 Managed 模式。

2026-09-18 本地验证：4 个相关测试文件、67 项测试及修改文件的 ESLint 检查通过。标准 `pnpm build:dev` 在清理旧 `.output` 时遇到原生模块文件占用；使用相同 `.env.development`、进程级 `NUXT_PUBLIC_SITE_URL=https://ozero.com` 和独立 build/output 目录完成完整 Nuxt 构建。该参数修正尚未发布，线上控制台复验待发布后执行。

### 环境配置

Secret 仅由管理员在服务器 `/srv/ozero/shared/storefront.env` 填写；不得发送到聊天、提交到 Git 或写进 `NUXT_PUBLIC_*`。

以下配置已按管理员要求预置在当前 `ozero.cc` 的服务器共享文件中，但**当前不可变发布快照仍未启用 Invisible**。下一次发布必须包含隐私披露；不要发布不含披露的旧代码：

```dotenv
NUXT_PUBLIC_TURNSTILE_INVISIBLE_SITE_KEY=0x4AAAAAAE6FzLKp2DTgHLdB
NUXT_TURNSTILE_INVISIBLE_SECRET=<服务器中已有的对应Secret>
NUXT_LOGIN_CAPTCHA_PROVIDER=turnstile
NUXT_NEWSLETTER_CAPTCHA_PROVIDER=turnstile
NUXT_TURNSTILE_HOSTNAMES=ozero.cc
```

保留 `NUXT_TURNSTILE_MANAGED_SECRET` 及 Managed Site key 原值。两组 Secret 使用不同变量，不会冲突；同一文件中每个变量仅定义一次。登录与订阅共用 Invisible 密钥，以 action 区分请求。

启动器自动同步两个 `NUXT_PUBLIC_*_CAPTCHA_PROVIDER`，不要添加冲突的前后端开关。共享 hostname 配置仍只包含当前部署的精确域名；将来迁移到 `ozero.com` 时再按 [域名切换运行手册](domain-cutover-runbook.md) 同步调整，不能直接把 widget 双域名许可当作双域部署已完成。

现有部署从共享配置生成不可变发布快照。满足上线前置条件后，通过现有发布流程创建新 release；只修改共享文件或重启当前容器不会更新当前快照。回滚单个入口时将相应 provider 改为 `none` 并发布新版本，不改 Managed 入口及其他安全措施。

## 隐私披露：发布前必须确认

[Cloudflare Invisible 模式说明](https://developers.cloudflare.com/turnstile/concepts/widget/#invisible-mode) 要求站点隐私政策引用 [Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/)。项目 [Cloudflare 安全运行手册](cloudflare-turnstile-waf-runbook.md) 也将披露列为启用前置条件。

2026-09-18 检查 `https://ozero.cc/policies/privacy` 的实际正文，未发现 Cloudflare Turnstile 披露或该附录链接。HTML 中的公开 runtime config 和资源引用不能算作面向访客的隐私披露。**在管理员确认并发布披露前，不开启 Invisible provider。**

以下英文段落已获管理员批准追加，但尚未发布；不替代对整份隐私政策的法律审查：

> We use Cloudflare Turnstile to protect our sign-in, registration and newsletter forms from automated abuse. Turnstile processes technical signals, including IP address and browser information, to distinguish human visitors from bots and improve bot detection. For details about Cloudflare's processing, see the [Cloudflare Turnstile Privacy Addendum](https://www.cloudflare.com/turnstile-privacy-policy/).

经确认后仅在现有隐私政策中追加相应段落，保留其他条款；验证访客可见的正文和链接后再启用配置。

## 验收要求

1. 确认隐私披露已上线、前后端 provider 一致、Site key 正确、Secret 不进入公开配置。
2. 各接口验证缺失和伪造 token 均被拒绝，且不触发登录事务或订阅变更。
3. 用真实 widget 获取新 token，经过实际受保护接口确认一次放行，再重放同一 token，确认 403；模拟测试和无效 token 的基础密钥探测不能代替这一步。
4. Newsletter 的成功请求会创建或更新订阅并可能触发欢迎邮件，必须使用管理员明确批准的测试邮箱；不得用客户邮箱或虚构第三方邮箱发起真实订阅。登录只验证登录发起接口，无需完成 Shopify 账户登录。
5. 检查登录/注册、页脚订阅、订阅弹窗失败后可重新提交，且 Managed 入口及其他购物流程不受影响。

## 2026-09-18 检查记录

- 当前部署域名为 `https://ozero.cc`，release 为 `122f1e502a67325095439f86606ff8c95714e96d-35297803544-1`。
- 只读检查确认共享配置中两组 Secret 均存在、值不同，无重复的 Turnstile/provider 变量；未输出或下载任何密钥。
- 服务器内用无效测试 token 探测 Invisible Secret，得到预期的 token 无效结果，基础凭据探测通过；这不证明 Site key/Secret 已通过真实挑战配对验证。
- Invisible Site key 和两个私有 provider 在共享配置中尚未定义，默认关闭。Managed 的联系和游客查单 provider 均保持 `turnstile`，hostname 保持 `ozero.cc`。
- 本次仅补齐本地公开 Site key 模板和文档，未修改服务器配置、发布版本或发起真实订阅。
- 10 个相关测试文件、132 项测试复跑全部通过，覆盖 Invisible 控件、登录和订阅编排、服务端校验与已有 Managed 回归。首次运行的 3 项失败为本地 HTTP 测试的 `fetch failed / bad port`；测试使用随机监听端口，原样复跑未复现，未修改业务或测试代码来绕过失败。外部服务使用模拟响应，不等同于生产验收。
- 管理员已批准追加披露。确认服务器域名 `ozero-store.myshopify.com` 与连接器域名 `gv1j1n-cf.myshopify.com` 对应相同店铺 ID `gid://shopify/Shop/76464029831`；隐私政策 ID 为 `gid://shopify/ShopPolicy/45300973703`。
- Shopify 保存中文源文及英、日、韩已发布译文；后续更新需要同步追加披露到各语言版本，并保留原有内容和模板占位符。原文与译文备份位于本地 Git 忽略的 `.data/turnstile-privacy-before-20260918.json`。
- 已校验 `shopPolicyUpdate` 操作，但连接器执行时返回 `Access denied`，缺少 `write_legal_policies`。GraphQL 返回 `shopPolicyUpdate: null`，未修改政策。CLI 有该店铺的既有会话，但列表不提供权限范围，尚未申请额外权限。
- 管理员已批准并完成 Shopify CLI 授权，政策与翻译写入权限已生效。CLI 重新读取后确认源文及三种译文与备份一致；使用保留原模板占位符的追加操作时，Shopify 返回“必须关闭 Privacy Policy 的自动管理才能进行更改”，未写入政策。
- 管理员已选择保留自动管理、在 Nuxt 隐私页追加独立披露。`app/pages/policies/privacy.vue` 通过 `PolicyPage` 的 `supplement` 插槽呈现英、日、韩说明与附录链接；不会改写 Shopify HTML、更新时间或其他政策页。即使 Shopify 内容加载失败或为空，站点说明仍可见。没有关闭自动管理、改动 Shopify 原文/译文或启用 Invisible。
- 本地新增披露缺失回归先失败，再实现通过；相关 12 个测试文件、137 项测试通过，只读代码审查无阻塞问题。该代码仍待发布；发布后需验证实际正文和链接，再开启两个 provider。真实 token 放行与重放验收仍待完成，不能宣称端到端接入已全部完成。
- 最终多语言标题调整后，隐私页 5 项测试、全量 263 文件 / 1733 项测试、`pnpm i18n:check`、本次文件的 ESLint 和 `NUXT_PUBLIC_SITE_URL=https://ozero.cc pnpm build:dev` 均通过。构建仍有依赖弃用、sourcemap 和大 chunk 警告，无构建错误；本地 Windows 产物不用于 Linux 生产部署。生产提交、推送与配置启用仍未执行。

### 后续配置预置（尚未发布）

- 管理员要求先保留本地改动、完成配置后再推送。本轮没有提交、推送、触发部署或重启服务。
- 已向 `/srv/ozero/shared/storefront.env` 仅追加公开 Invisible Site key、`NUXT_LOGIN_CAPTCHA_PROVIDER=turnstile`、`NUXT_NEWSLETTER_CAPTCHA_PROVIDER=turnstile`。追加前检查无重复项、无冲突的 public provider，Invisible Secret 已存在，hostname 仍为 `ozero.cc`。
- 写入后逐字节核验所有既有配置保持不变（包括两个 Secret 和 Managed 设置）；文件权限保持 `0640`。`/srv/ozero/current.json` 及当前 release 的 `runtime.env` 均未变化，因此线上 Invisible 仍未生效。
- 下一次新 release 会读取这些预置值，必须与本地隐私披露代码一起发布；此时还需进行真实 token 放行、重放拒绝和业务入口验收。若决定继续部署旧代码，应先移除本轮新增的三项配置，避免提前启用。

### 登录页占位与可见面板排查

- 浏览器确认线上 key 为 `0x4AAAAAAE6FzLKp2DTgHLdB`，`loginCaptchaProvider=turnstile`，不存在 Managed/Invisible key 串用。模式纠正前控件高度为 71px，输入框至按钮间距为 119px。
- 管理员确认之前 Dashboard 模式设错，已改为 Invisible。新隔离浏览器重新加载后，原代码控件及子容器高度均为 0，输入框至按钮间距恢复为正常的 24px；直接调用该 widget 的 `execute()` 后测量仍相同。
- `mode="invisible"` 是本项目组件参数，仅用于选择 `execution: 'execute'`。真正是否可见由 Cloudflare Dashboard 的 Widget Mode 决定。`execution` 控制执行时机，不能将可见 widget 转成 Invisible；参见 [官方控件配置](https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/widget-configurations/)。
- 曾试验让包装层 `display: contents`，纠正前只能减少 24px，无法解决 Cloudflare 自身的 71px。模式纠正后原代码已正常，故撤回本轮样式及对应试验测试，未保留任何生产代码修改，也未推送新修复。
- 本次仅验证显示问题：没有提交邮箱、调用登录业务接口或发起订阅。未取得可确认的真实 token 成功结果，不能将视觉验收表述为完整登录验证通过。若旧标签仍显示面板，重新加载页面获取新的 widget 配置。
