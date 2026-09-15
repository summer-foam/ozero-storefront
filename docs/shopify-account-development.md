# Shopify 账户中心开发联调

2026-09-10：用户选择先做开发联调，云端尚未部署。最新授权核验时正式应用 `ozero-account-20260910` 已 active，店铺安装已授予 `read_orders`；下文早期应用版本状态为历史记录。授权证据见 [游客查单记录](guest-order-lookup.md#live-permission-check--2026-09-10)。

## 已准备

- 本地现有开发服务器3000保持原样。
- `scripts/shopify-account-dev.mjs` 从 `.env.development` 加载已有设置，再叠加 gitignored `.env.account-dev`。
- 联调使用 `.data/account-dev/builds/<build-id>/server/index.mjs` 中的独立构建，绑定 `127.0.0.1:4173`，不通过公网提供 Vite 开发服务器。成功构建由 `active-build.json` 记录；普通 `.output` 重建不会覆盖正在运行的文件。
- 会话、邮件事务、订单账本使用 `.data/account-dev/` 下的独立目录；自动取消/改地址开关强制 false。
- 临时 Shopify 配置 `shopify/newsletter/shopify.app.account-dev.toml` 已生成并忽略提交。该文件只能用于 dev preview，禁止 app deploy/release 临时地址。
- Cloudflare 官方 Windows cloudflared 2026.9.0 下载到 `.data/tools/cloudflared.exe`，SHA256 已与官方发布 asset digest 核对：`547057326266f0e1c7d50d102dbd22ff283d740c055bd61e94f10e2c606f89af`。

当前状态：**已启动（2026-09-14 17:37，Asia/Shanghai）**。临时地址为 `https://lowest-connect-frontier-integration.trycloudflare.com`，当前店铺为 `ozero-store.myshopify.com`。此前地址和进程信息仅为历史记录。Quick Tunnel 停止后临时地址将不可用，重开通常会生成新地址，届时须更新 `.env.account-dev`、临时 TOML 和 Headless 回调设置。最新运行记录见本文末尾“再次启动在线联调（2026-09-14）”。

## 当前未完成的依赖

最新构建更新（2026-09-10）：按用户再次更新联调的要求，已重新构建当前工作区并切换到同一临时 HTTPS 地址。独立产物为 `.data/account-dev/builds/ed951e73-f0f8-49b3-aeea-d8b217bebcf7`，服务 PID24288（后续操作前须重新核实）；Cloudflare 隧道未重启。构建和启动日志为 `latest-rebuild.log`、`latest-server.*.log`。本轮公网游客查单检查全部通过，购物车、账户页面及匿名权限检查记录见 `.data/account-dev/latest-runtime-smoke.json`。

公网复测通过：英日两种游客查单路由、旧 URL 邮箱清理、请求校验、真实 Shopify 凭据下的安全 HTTP404 及隐私响应头；购物车、会员订单页面、空匿名会话、匿名订单接口401和旧支付接口410均符合预期。真实订单/物流展示仍待最近60天测试订单。脱敏运行记录位于 `.data/account-dev/guest-order-runtime-smoke.json`。

1. 用户已明确同意开放上述 Cloudflare 临时地址，审批已通过，4173服务已实际启动并通过 HTTPS 初步访问检查。更新构建时应短暂停服；完整登录和账户写入仍取决于下面的 Shopify 配置。
2. Shopify CLI `app dev --store gv1j1n-cf.myshopify.com --no-update` 返回找不到组织中可用的开发店铺。需要可用 dev store 域名或在 Dev Dashboard 创建开发店铺；当前错误不能证明所有权不存在，只说明不能用于本次 CLI preview。
3. 用户已配置 `NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID`，重启4173服务后已加载，且与 Admin app ID 不同。登录发起接口返回200；用户完成登录后，本地已确认指定测试邮箱的有效客户会话，并完成 Customer Account API 基础资料、地址和订单的只读检查。若切换开发店铺，Storefront/Admin/Headless 凭据必须全部来自同一店铺，不能只改域名。
4. Resend API Key 已配置，2026-09-10 向用户指定邮箱完成真实投递测试，API 返回 200，查询状态为 `delivered`。本地 `.env.development` 使用 `OZERO <onboarding@resend.dev>` 测试发件人。目前 Resend 域名列表为空；完整邮箱更改验收仍需要验证发送域名和两个获授权的测试邮箱。投递成功不代表双验证码/Shopify 邮箱更新流程已经验收。
5. Chrome 页面控制仍不可用：此前报告 `Debugger unattached`，重新连接 Shopify 页超时。用户已自行配置 Headless 回调并完成登录；后台嵌入权限和 Resend 域名验证仍未完成。

## 启动与检查

当前隧道已获用户授权。重启同一地址时，使用两个终端：

```powershell
.\.data\tools\cloudflared.exe tunnel --url http://127.0.0.1:4173 --protocol http2 --no-autoupdate
node scripts/shopify-account-dev.mjs --build
node scripts/shopify-account-dev.mjs
```

若当前隧道仍运行，不要重复启动第一个命令。只检查配置是否齐全而不启动服务器：

```powershell
node scripts/shopify-account-dev.mjs --check
```

更新代码时，运行 `node scripts/shopify-account-dev.mjs --build` 创建独立输出；完成后在4173旧服务终端按 Ctrl+C，再运行 `node scripts/shopify-account-dev.mjs` 加载最新成功构建。构建缓存和输出均在 `.data/account-dev/`，成功后才更新构建指针，旧进程继续使用原有目录。不要并行运行两个 `--build`。保持 cloudflared 隧道进程运行可保留同一个临时地址。普通 `pnpm build:dev` 仍是项目构建质量检查，但不会更新这个联调服务。

Headless OAuth 回调必须是 `https://当前隧道域名/api/shopify/auth/callback`；退出地址为 `https://当前隧道域名/login?logged_out=1`。嵌入审核页面是 `https://当前隧道域名/shopify/account-requests`。

获得可用开发店铺后，使用临时配置执行 `shopify app dev --config account-dev --store <dev-store>.myshopify.com --no-update`，按 CLI 预览指引授权。不要运行 release/deploy。执行端到端验收前先验证域名可达、匿名账户只返回空会话、商家API无凭据401、Webhook无签名被拒绝、OAuth回调配置匹配，再用明确指定的测试客户/订单验证。

参考：[Shopify 本地网络选项](https://shopify.dev/docs/apps/build/cli-for-apps/networking-options)、[Cloudflare Quick Tunnels](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/)。

## Resend 投递联调记录（2026-09-10）

单封测试邮件主题为 `OZERO development email delivery test`，不含验证码、不修改 Shopify 客户。发送回执与幂等键保存在 gitignored `.data/account-dev/resend-smoke.json`；API Key 仅保留在 ignored 开发环境文件中。重复联调应先查询原回执，避免重复发信。`delivered` 表示收件方服务器接受邮件，不能据此确认已进入收件箱或已读。

## HTTPS 实测（2026-09-10，用户授权后）

已完成 `pnpm build:dev` 并用最新产物重启服务。Windows 下停止旧进程解决原生模块占用；沙箱 `readlink C:\Users\Ryo` 限制通过获准的正常权限构建解决。构建退出码 0。以下是重启后的实际请求结果，原始记录位于 gitignored `.data/account-dev/https-smoke.json`：

| 请求 | 结果 |
| --- | --- |
| `GET /account/orders` | 200，private/no-store |
| `GET /api/shopify/auth/session`（匿名） | 200，user/sessionKey 均 null |
| `POST /api/shopify/auth/login`（指定测试邮箱、本站 Origin） | 补齐 Client ID 并重启后返回200，生成授权URL；完整登录尚未通过 |
| `GET /api/shopify/account/profile`（匿名） | 401 |
| `POST /api/shopify/account/email/start`（匿名） | 401，未发验证码 |
| `GET /api/shopify/merchant/requests`（无商家令牌） | 401 |
| `POST /api/shopify/webhooks/account-orders`（无签名） | 401 |
| `GET /shopify/account-requests`（直接打开） | 200，private/no-store，frame-ancestors none |

以上只证明 HTTPS 可达和匿名访问边界。没有实际执行 Shopify 客户资料、邮箱、订单写入，也未完成后台嵌入预览或浏览器端验收。

## Customer Account Client ID 配置后复测（2026-09-10）

- 重启后 `POST /api/shopify/auth/login` 返回200；事务 Cookie 含 Secure/HttpOnly，OAuth 使用 S256 PKCE。
- 生成的授权地址为 Shopify `/authentication/76464029831/oauth/authorize`，回调为当前临时 HTTPS 地址的 `/api/shopify/auth/callback`，scope 为 `openid email customer-account-api:full`。
- 命令行直接访问授权页返回406，不能据此认定 Client ID 或回调白名单验证通过或失败。Chrome 登录页控制再次超时，已请用户在联调登录页用指定测试邮箱完成登录。
- 匿名会话接口仍200，账户页面200，未授权商家接口401。自动订单操作保持关闭。
- 脱敏记录在 gitignored `.data/account-dev/login-smoke.json`；未保存完整授权URL、Cookie 或验证码。当前只确认配置被读取及授权发起成功，没有宣称完成令牌交换或用户登录。

## 后台回调设置保存后（2026-09-10）

用户已告知 Callback URI(s)、Logout URI(s) 与 JavaScript Origins 设置完成。服务端复测授权发起返回200，Client ID 与当前开发配置一致，回调地址仍指向当前临时域名，PKCE/state/nonce 存在。后台保存内容尚未独立读取确认。

Chrome 标签页仍是此前的 “Something went wrong” 授权请求；页面控制报告 `Debugger unattached`，内置浏览器不可用。应从 `https://cancel-gmc-relaxation-learned.trycloudflare.com/login?redirect=/account/orders` 重新发起登录，不能将旧错误页或服务端200视为完整OAuth验收结果。待用户完成新登录或提供新错误文字后继续排查。脱敏复测记录：`.data/account-dev/login-after-settings.json`。

## 登录完成与真实客户读取（2026-09-10）

用户反馈正常跳转后，在独立开发会话目录中确认指定测试邮箱存在1个未过期客户会话，表明回调、令牌交换和身份读取已经成功。检查只输出聚合状态，没有输出会话标识、访问令牌或刷新令牌。

使用该指定测试客户的有效令牌，执行应用中现有的3条只读 Customer Account API 查询：

| 查询 | 实测结果 |
| --- | --- |
| `PROFILE_QUERY` | HTTP200，无 GraphQL 错误，客户ID与会话匹配 |
| `ADDRESSES_QUERY` | HTTP200，无 GraphQL 错误，当前0个地址 |
| `CUSTOMER_ORDERS_QUERY` | HTTP200，无 GraphQL 错误，当前0个订单 |

脱敏结果保存于 gitignored `.data/account-dev/session-check.json` 和 `.data/account-dev/customer-read-smoke.json`。这些结果证明登录和 Shopify 数据读取可用，不覆盖 Nuxt 页面交互、Admin 私有资料字段、写操作、订单详情或商家审核。当前无订单，因此不能宣称取消、改地址、退款及退换货真实订单验收通过。邮箱更改仍需验证发送域名及另一个获授权的测试邮箱。

## 个人资料按钮加载提示修复（2026-09-10）

`CustomerProfileForm` 的保存资料、发送/重发验证码、确认验证码此前都将 `busy` 直接绑定到 `loading`，导致一次提交出现多个加载动画。现在表单记录当前提交动作，只有该动作对应按钮显示加载动画；其他提交按钮保持禁用，继续使用原有 `busy` 防止并发或重复提交。邮箱验证码冷却与过期限制保持有效。

现有资料表单和账户 composable 测试通过（2个测试文件、8个测试），该组件 ESLint 通过。没有发送真实验证码或修改客户资料来验证此 UI 修复。

按钮加载提示修复已通过 `pnpm build:dev`，并重启原4173联调服务；HTTPS `/account/settings` 返回200。刷新页面可加载新构建。浏览器控制不可用，未宣称完成真实浏览器交互复测。

## 地址保存排查（2026-09-10）

用户报告新增测试地址失败。检查了前端提交、Nuxt 新增地址路由、adapter 与 Customer Account API mutation。用指定测试客户的有效会话令牌执行现有 `ADDRESS_CREATE`，提交 Alex Test / OZERO Test / 123 Example Street / Apt 4B / Los Angeles / CA / US / 90001 / +12025550123，`defaultAddress:false`。执行前读取地址列表确认没有相同测试地址；Shopify 返回HTTP200、空 userErrors，并返回新地址ID。该条测试地址已保留供用户继续测试，未重复创建或删除任何地址。

此结果证明该客户当前有地址写入权限，规范的 US/CA 数据可保存；不代表已经复现或修复用户那次前端失败。待用户提供原始错误提示与国家/州输入值，继续判断输入校验或前端请求问题。当前表单的 countryCode/provinceCode 需要代码（US/CA），不是国家和州的完整名称。脱敏执行记录位于 gitignored `.data/account-dev/address-save-diagnostic.json`。

## 国家和州／省联动下拉（2026-09-10）

原地址保存失败的原因已由用户确认：填写了州全名，而 Shopify 要求州代码。`CustomerAddressForm` 现将国家和州／省改为 Nuxt UI `USelect`：显示完整名称，提交代码；字段顺序为姓名 → 公司 → 国家／地区 → 街道地址 → 城市 → 州／省 → 邮编 → 电话。选择国家后列出对应州／省，切换国家会清空旧地区；联动不要求国家排在姓名之前。需要州／省但未选择时在本地拦截提交，没有地址用州／省的国家显示“不适用”并禁用该字段。英文与日文标签随界面语言切换。

编辑已有地址时回显原代码，父组件刷新地址不会误清空州／省。对于 Shopify 新增但本地快照尚无的已保存代码，保留其当前值作为选项，避免静默丢失。该共享表单也用于订单改地址；只调整表单，不改变订单自动处理规则。

数据采用 Shopify/worldwide 的固定版本，244个国家/地区和1,124个地址州／省，静态随应用发布，无运行时外部地区请求。来源、字段转换和许可证见 `data/address-regions/README.md`。

组件回归用例先在旧输入框上复现失败，修复后地址组件、adapter 和 service 共22项测试通过；ESLint 和 Nuxt typecheck 通过。没有通过真实客户写入来测试这一轮下拉交互。

国家/州联动下拉已通过 `pnpm build:dev`，原4173服务重启后发现共享 `.output` 被重新生成，HTTP检查暂时返回500；需要改为独立构建副本并复测。浏览器控制仍不可用，交互验证采用组件测试。

独立构建已完成并启动，英文与日文 `/account/address-book`、匿名会话接口均实测返回200，原模块缺失500已解决。当前服务从 `.data/account-dev/builds/` 运行；地区下拉修复已在原 HTTPS 联调地址提供。

随后按用户反馈将国家／地区移到姓名和公司之后。此次顺序调整通过已有4项地址表单测试和 ESLint；独立构建成功并重启4173服务，英文、日文地址页 HTTPS 请求均返回200。

下拉样式随后统一为 Nuxt UI `USelect` 的 neutral/outline 样式，使用组件自带的箭头、选中标记、浮层和焦点状态，宽度填满当前列，触控高度至少44px。移除原生 select 的手写边框样式。现有4项表单回归测试改用真实 `USelect` 验证名称显示、代码绑定、切换清空及原值回显并通过；ESLint、Nuxt typecheck 通过。组件用法参见 [Nuxt UI Select](https://ui.nuxt.com/docs/components/select)。

Nuxt UI 下拉版本独立构建成功并已重启联调服务，英文、日文地址页 HTTPS 均返回200。浏览器控制仍不可用，本轮未完成真实浏览器视觉验收。

## 邮箱验证码投递失败排查（2026-09-10）

用户在临时 HTTPS 地址点击发送验证码后收到通用错误。只读检查确认 Admin 令牌获取、现有邮箱查询均HTTP200，当前包含 read_customers/write_customers 权限；加密验证记录状态为 delivery_failed。Resend 记录显示此次原邮箱邮件已送达，当前配置仍为 onboarding@resend.dev，域名列表为空。测试发件域名只允许发送到 Resend 账户邮箱，不能完成双邮箱验证。由于原始投递错误被安全处理，未保留当时的原始 Resend 响应；没有通过重复投递复现。

邮箱更改 runtime 已增加测试发件地址预检：在生成挑战和发送任一验证码前返回安全503提示。18项邮件回归测试及 ESLint 通过。本轮没有发送新邮件、读取验证码或修改 Shopify 客户邮箱；脱敏只读结果位于 ignored `.data/account-dev/email-diagnostic.json`。完整邮箱变更验收仍需用户提供自有发送域名，完成 Resend/DNS 验证并更新 NUXT_ACCOUNT_EMAIL_FROM，再用获授权的新邮箱测试。

预检版本独立构建成功并已重启本地4173服务；尚未完成发送域名配置或真实双邮箱变更验收。

用户决定暂缓邮箱更改真实测试：已购买域名尚未完成转让。保留现有实现和发送前检查，等待域名转让完成后再配置 Resend 发送域名、DNS 和发件地址，并恢复双邮箱验证码及改后登录验收；暂停期间不继续发送测试邮件。


## 支付改造临时联调启动（2026-09-10）

原 Quick Tunnel 和4173服务已停止，本次按用户要求重新启动，当前地址为 `https://larry-alaska-seem-directories.trycloudflare.com`。本地 `.env.account-dev` 和临时 Shopify TOML 已同步新域名；未发布或启用正式 Shopify app 版本。

最新支付改造已生成独立构建并启动，mock 强制关闭，自动订单操作保持关闭。公网9项检查全部通过：英日购物车200、旧 checkout 丢弃参数后302至 cart、三个旧支付接口410/no-store、mock404、匿名会话为空、匿名订单查询401。脱敏检查记录保存在 `.data/account-dev/payment-https-smoke.json`。没有执行支付、发送邮件或修改 Shopify 客户/订单。

新域名需要在 Shopify Headless 后台同步以下配置，旧域名的白名单不能用于新地址；本次尚未修改远端白名单或验证新地址的完整登录：

- Callback URI: `https://larry-alaska-seem-directories.trycloudflare.com/api/shopify/auth/callback`
- Logout URI: `https://larry-alaska-seem-directories.trycloudflare.com/login?logged_out=1`
- JavaScript Origin: `https://larry-alaska-seem-directories.trycloudflare.com`

本次后台进程：cloudflared PID12380，联调服务 PID59780（只用于本次会话定位，后续操作前须重新核实进程）。日志在 `.data/account-dev/payment-tunnel.*.log`、`payment-server.*.log`，构建日志为 `payment-build.log`。保持两个进程运行以保留地址；电脑休眠或隧道停止会影响访问。

新域名补建完成并切换至最新产物，公网9项检查再次通过；购物车 HTML 的 canonical、多语言链接及运行时配置已确认不再含旧域名。浏览器自动打开超时，未将其计为浏览器验收通过。


## Checkout 422 域名配置修复（2026-09-10）

用户报告通用结账失败提示。独立测试购物车实测：创建200、更新市场200、最新结账准备422；直接读取同一购物车确认ID一致、商品存在、HTTPS结账主机与店铺一致。根因为 Nitro 运行时环境覆盖将店铺配置还原为带协议的地址，而新域名校验要求纯主机名。现在校验边界复用现有 Storefront 域名规范化逻辑，额外域名和实际跳转地址的严格校验保持有效。

新增2项回归先失败，修复后5个相关测试文件共39项通过；独立构建完成并在同一临时域名更新服务。2026-09-10 07:15 UTC 公网复测同一诊断购物车：`POST /api/shopify/checkout` 从422恢复200，返回相同购物车、1个商品、`gv1j1n-cf.myshopify.com`结账地址和private/no-store。脱敏记录：`.data/account-dev/checkout-domain-live.json`。未提交支付、订单或客户联系方式；用户随后重试并反馈“没问题了”，确认结账跳转恢复正常；此确认不包含付款完成或支付状态全流程验收。

## Shopify 测试付款联调（2026-09-11）

用户授权重新启动临时线上联调，并确认 Shopify 后台已开启测试支付模式。该模式由用户确认，本次未读取或修改远端支付设置。

- 测试入口：<https://removing-dom-sticky-talking.trycloudflare.com/cart>。
- 当前 `.env.development` 店铺为 `ozero-store.myshopify.com`，结账接口实际返回同一店铺的 HTTPS 链接。
- `.env.account-dev` 和临时 Shopify TOML 已更新公网域名；联调覆盖配置新增 `NUXT_SHOPIFY_BUYER_IP_HEADER=cf-connecting-ip`，服务只绑定 `127.0.0.1:4173`。
- 工作区独立构建成功，当前产物为 `.data/account-dev/builds/2a3a9488-c25d-4b93-8676-b7fcae4d8a1c`；`active-build.json` 已指向该产物。构建最初被沙箱 `readlink EPERM` 阻止，外部执行重跑成功。
- 启动时服务 PID 为19544，隧道 PID 为46364；旧服务24288、旧隧道12380已核实并停止。后续停止或重启前须重新核实 PID 和命令行。
- 6个结账相关测试文件、47项测试通过。公网11次 HTTP 检查通过，覆盖首页、英日购物车、登录页、匿名会话、订单接口401、商品查询、诊断购物车创建、结账准备及清理。结账准备返回200、匹配的购物车、1个商品和 `private, no-store`。
- 第一轮诊断脚本沿用了历史店铺域名断言；接口本身返回200。核对当前配置并修正诊断预期后完整复测通过，两轮诊断购物车都已清空。未提交订单、支付或客户联系方式；付款完成和订单状态仍由用户继续测试。

游客可从商城加购并进入 Shopify 测试结账。若测试会员登录，需先在当前店铺的 Shopify Headless 后台同步以下白名单；本次没有修改或验证远端白名单：

| 设置 | 值 |
|---|---|
| Callback URI | `https://removing-dom-sticky-talking.trycloudflare.com/api/shopify/auth/callback` |
| Logout URI | `https://removing-dom-sticky-talking.trycloudflare.com/login?logged_out=1` |
| JavaScript Origin | `https://removing-dom-sticky-talking.trycloudflare.com` |

构建日志：`.data/account-dev/payment-build-20260911.log`；回归日志：`payment-tests-20260911.log`；服务日志：`payment-server-20260911.out.log` / `.err.log`；隧道日志：`tunnel-20260911-174230.out.log` / `.err.log`。脱敏公网验证记录：`.data/account-dev/payment-smoke-20260911.json`。

保持电脑联网、不休眠，并保持服务和隧道进程运行。更新代码时沿用本文的独立构建启动方式；不重启隧道可保留当前域名。临时配置未发布为正式 Shopify 应用版本。

### 联调已关闭（2026-09-11）

按用户要求，核实命令行后关闭本次 Cloudflare 隧道 PID46364 和商城服务 PID19544。复核两个进程均已退出，`127.0.0.1:4173` 拒绝连接。保留构建、日志和配置供后续恢复使用。用户表示还有其他问题，留到周一处理；问题详情尚未提供，本次未继续排查或安排自动启动。

## 恢复联调（2026-09-13）

按用户要求恢复临时公网联调。沿用此前由用户确认的 Shopify 测试支付用途，本次未修改或重新核实远端支付模式。

- 地址：<https://let-diff-determine-pie.trycloudflare.com>。
- `.env.account-dev` 与临时 Shopify TOML 已更新为新域名；买家 IP 继续使用 `cf-connecting-ip`，服务绑定 `127.0.0.1:4173`。
- 当前工作区独立构建成功：`.data/account-dev/builds/d7189654-74dd-4f6c-991f-66dd1fe32423`，`active-build.json` 已同步。
- 启动时商城服务 PID5632、Cloudflare 隧道 PID11920。后续操作前重新核实进程身份；保持电脑联网且不休眠。
- 公网11次 HTTP 检查通过：首页、英日购物车、登录页、匿名会话、匿名订单401、商品查询、诊断购物车创建、结账准备及清理。结账返回200、同一购物车、1个商品、`ozero-store.myshopify.com` 的 HTTPS 结账链接及 `private, no-store`。
- 诊断购物车已清空，未提交订单或付款。本次验证为构建和公网联调检查，未重新运行9月11日的47项单元测试。

会员登录需在当前店铺的 Shopify Headless 后台同步新域名白名单；本次未修改或验证远端白名单：

| 设置 | 值 |
|---|---|
| Callback URI | `https://let-diff-determine-pie.trycloudflare.com/api/shopify/auth/callback` |
| Logout URI | `https://let-diff-determine-pie.trycloudflare.com/login?logged_out=1` |
| JavaScript Origin | `https://let-diff-determine-pie.trycloudflare.com` |

日志与记录均在 `.data/account-dev/`：构建 `payment-build-20260913.log`；服务 `payment-server-20260913.out.log` / `.err.log`；隧道 `tunnel-20260913-100844.out.log` / `.err.log`；脱敏验收 `payment-smoke-20260913.json`。恢复方式仍为本文的独立构建启动流程，未发布正式 Shopify 应用版本。

## 启动联调（2026-09-14）

按用户要求重新启动。启动前核实上次服务和隧道已退出，本次建立新 Quick Tunnel，更新 `.env.account-dev` 与临时 Shopify TOML 的域名，并完成当前工作区独立构建。

- 入口：<https://happened-erp-fleet-tune.trycloudflare.com>。
- 独立构建：`.data/account-dev/builds/e7dfcb9d-76e4-46d0-8e8e-d69aa0d7dbf3`，`active-build.json` 已同步。
- 启动时商城 PID38248、隧道 PID16852；后续操作前重新核实进程身份。服务绑定 `127.0.0.1:4173`，买家 IP 使用 `cf-connecting-ip`。
- 公网11次 HTTP 检查通过，覆盖页面、匿名权限、商品与购物车、结账准备及清理。结账返回200、同一购物车、1个商品、`ozero-store.myshopify.com` HTTPS 链接及 `private, no-store`。诊断购物车已清空；未提交订单或付款。本次未重新运行单元测试。
- 会员登录仍有已知配置问题：本地 `NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID` 尾部含有“未命名模板”，本次只确认问题仍存在，未修改该值。还需同步下表的新域名回调白名单；本次未修改远端配置。

| 设置 | 值 |
|---|---|
| Callback URI | `https://happened-erp-fleet-tune.trycloudflare.com/api/shopify/auth/callback` |
| Logout URI | `https://happened-erp-fleet-tune.trycloudflare.com/login?logged_out=1` |
| JavaScript Origin | `https://happened-erp-fleet-tune.trycloudflare.com` |

日志与脱敏记录在 `.data/account-dev/`：`payment-build-20260914.log`、`payment-server-20260914.out.log` / `.err.log`、`tunnel-20260914.out.log` / `.err.log`、`payment-smoke-20260914.json`。保持电脑联网、不休眠，保留商城和隧道进程运行。

### Checkout Kit Web 测试版（2026-09-14）

用户授权在 `test/shopify-checkout-kit-web` 分支接入官方 SDK。已固定 `@shopify/checkout-kit@4.0.0-alpha.4`，在 `.env.account-dev` 开启 `NUXT_PUBLIC_CHECKOUT_KIT_ENABLED=true`。新版本已替换旧商城进程，隧道保持原域名。

- 入口：<https://happened-erp-fleet-tune.trycloudflare.com/cart>。
- 当前构建：`.data/account-dev/builds/6689d3e3-4146-4d9b-886e-1e5062906391`；启动时商城 PID27044、隧道 PID16852。旧商城 PID38248 及过渡版 PID71668 均经身份核实后停止。
- 9 文件66项结账测试、标准构建、独立联调构建、修改文件 ESLint 和公网13项 HTTP 检查通过。感谢页响应头、Kit 开关和 SDK 静态资源已核实。
- 全项目类型检查仍有未修改的 `useMerchantRequests.ts:28` 泛型错误。用户随后确认本次测试支付成功、结账窗口自动关闭并返回 Nuxt 感谢页；代理未直接读取该次订单或事件日志，其他浏览器及支付方式仍待实测。
- 操作：Checkout → Open secure checkout → Shopify 测试付款。接收有效完成事件后关闭窗口并进入 Nuxt 感谢页；该页不宣称已经收款。取消和常规结账回退均可用。

接入细节、日志、已知限制与回退方法见 [Checkout Kit Web 测试文档](./shopify-checkout-kit-web.md)。

### Checkout Kit 默认分支业务版本（2026-09-14）

按用户要求切回远端默认分支 `shopify-headless` 并将 Kit 接入实际购物车业务，默认启用、默认隐藏调试事件。取消后可重试，窗口打开期间也保留在当前页面继续结账的回退入口。

- 入口沿用 <https://happened-erp-fleet-tune.trycloudflare.com/cart>。
- 标准构建及独立联调构建成功，当前产物：`.data/account-dev/builds/7587bdc5-afcb-4d34-b994-f4d23c314885`。
- 核实身份后停止旧商城 PID27044，新商城 PID46816；原隧道 PID16852 保留。服务仍绑定 `127.0.0.1:4173`。后续操作前重新核实进程身份。
- 10 文件74项结账相关测试、修改文件 ESLint、公网13项 HTTP 检查通过。诊断购物车已清理，没有提交订单或付款。公开配置为 Kit 开启、debug 关闭；感谢页响应头和 SDK 资源哈希已核对。
- 全项目类型检查仍仅报未修改的 `useMerchantRequests.ts:28` 泛型错误。Shop Pay、Google Pay 与无头关窗检测的已知验收限制保留在 [业务接入文档](./shopify-checkout-kit-web.md#默认分支业务接入2026-09-14)。
- 日志位于 `.data/account-dev/checkout-kit-business-*.log`。本次更新了临时联调服务，未提交、推送代码或发布正式站点。

### 单击 Checkout 联调版本（2026-09-14）

用户要求去除测试面板并用 Playwright CLI 验证正常流程。最新版本已改为一次点击打开并自动载入结账；取消恢复原按钮、拦截弹窗自动回退。沿用当前公网地址和隧道，商城进程更新为 PID1952，产物为 `.data/account-dev/builds/4ef93476-6fb3-4365-837c-1c6150bc9c01`。

11文件84项回归、标准与独立构建、ESLint、公网13项接口检查通过。用户提供前台密码后，CLI 已验证真实 Kit 元素、版本参数、启动事件及单个窗口；直接关窗恢复、再次结账、拒付后同窗口换卡成功、自动关闭返回感谢页及购物车清空均通过。完成一笔 USD35.49 测试结账，未取消或退款。桌面及移动宽度截图已保存，未将其算作移动真机或其他支付方式验收。详细流程与证据见 [单击结账修正](./shopify-checkout-kit-web.md#单击结账流程修正2026-09-14)。日志为 `.data/account-dev/checkout-kit-direct-*.log`，截图和 CLI 脚本在 `.data/checkout-kit-direct-cli/`。

### 重启在线联调（2026-09-14）

按用户要求重启商城。核实身份后停止 PID1952，启动新服务 PID48660；保留原隧道 PID16852，因此地址仍为 <https://happened-erp-fleet-tune.trycloudflare.com/cart>。沿用已验证的单击 Checkout Kit 产物 `4ef93476-6fb3-4365-837c-1c6150bc9c01`，未重新构建。

重启后公网13项 HTTP 检查通过；Kit 开启、debug 关闭、SDK 资源哈希及英日感谢页隐私响应头均通过。诊断购物车已清理，未提交订单或付款。日志：`.data/account-dev/checkout-kit-restart-server.out.log` / `.err.log`、`checkout-kit-restart-smoke.log`、`checkout-kit-restart-headers.log`。后续操作前重新核实进程身份。

2026-09-14 12:43（Asia/Shanghai）按用户要求再次重启：核实后用商城 PID6712 替换 PID48660，隧道 PID16852 和公网地址保持不变。沿用同一构建；公网13项检查、Kit资源与感谢页响应头再次通过，诊断购物车已清理。新服务日志为 `.data/account-dev/restart-20260914-124329.out.log` / `.err.log`。

### 联调已关闭（2026-09-14）

15:08（Asia/Shanghai）按用户要求，核实进程身份后关闭公网隧道 PID16852 和商城服务 PID6712。确认两个进程均已退出，`127.0.0.1:4173` 拒绝连接。临时链接不再提供本次联调服务；构建、配置与日志保留，便于后续恢复。

### 再次启动在线联调（2026-09-14）

用户回复 `begin` 后恢复公网联调。启动前确认没有原隧道或4173服务，创建新的 Quick Tunnel，同步本地 `.env.account-dev` 和临时 Shopify TOML，重新构建当前工作区。

- 入口：<https://lowest-connect-frontier-integration.trycloudflare.com/cart>。
- 独立构建通过，产物：`.data/account-dev/builds/414e1eb9-1258-41e7-9fd4-4195f3f41285`；`active-build.json` 已更新。
- 商城 PID44812，隧道 PID18556。商城仅监听 `127.0.0.1:4173`。后续操作前须重新核实进程身份。
- 公网13项 HTTP 检查通过：首页、英日购物车和感谢页、登录页、匿名会话、匿名订单401、商品查询、临时购物车创建、结账准备及清理。结账返回200和 `ozero-store.myshopify.com` HTTPS 链接；临时购物车已清空，未提交订单或付款。
- Kit 开启、debug 关闭，感谢页隐私响应头和实际 SDK 资源哈希检查通过。本次为启动及接口验证，未重新运行单元测试或执行浏览器付款验收。
- 会员登录配置问题仍存在：Customer Account Client ID 含“未命名模板”。需修正 Client ID 并同步下表的新域名白名单；本次未修改远端设置。

| 设置 | 值 |
|---|---|
| Callback URI | `https://lowest-connect-frontier-integration.trycloudflare.com/api/shopify/auth/callback` |
| Logout URI | `https://lowest-connect-frontier-integration.trycloudflare.com/login?logged_out=1` |
| JavaScript Origin | `https://lowest-connect-frontier-integration.trycloudflare.com` |

日志位于 `.data/account-dev/online-20260914-173432-*`，包括 `build.log`、`server.out.log` / `server.err.log`、`tunnel.out.log` / `tunnel.err.log`、`smoke.log` / `smoke.json` 和 `headers.log`；进程信息位于 `.data/account-dev/online-current.json`。保持电脑联网、不休眠，保留商城及隧道进程运行。

### Customer Account Client ID 修正（2026-09-14）

按用户要求修正 `.env.development` 中 `NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID`：仅删除 UUID 后误附的“未命名模板”，保留原 UUID；`.env.account-dev` 未覆盖该值。修正前公网登录接口生成的 `client_id` 确实包含该后缀。

核实进程身份后用商城 PID52488 替换 PID44812，保留隧道 PID18556 和当前公网地址。该配置在运行时加载，本次沿用构建 `414e1eb9-1258-41e7-9fd4-4195f3f41285`，无需重新构建。

修正后公网登录页及登录发起接口均返回200；授权 URL 的 Client ID 与修正后配置完全一致、回调指向当前域名，PKCE 为 S256，事务 Cookie 含 Secure/HttpOnly，响应为 no-store。仅用示例邮箱生成授权链接，没有访问该链接、发送验证码或完成会员登录。Shopify 后台新域名白名单仍待同步或验证，不能据此认定完整 OAuth 登录已通过。

脱敏验证记录：`.data/account-dev/client-id-fix-check.json`。新服务日志路径及当前 PID 记录于 `.data/account-dev/online-current.json`。环境文件由 Git 忽略，不提交凭据。
