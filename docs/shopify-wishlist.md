# Shopify 登录与收藏

## 功能

- PDP 的收藏按钮独立显示，不受 `product.features` 是否为空影响；支持保存、取消、已保存状态、提交锁和失败重试，桌面和移动端均可使用。
- 游客收藏保存在浏览器 `localStorage` 的 `ozero_guest_wishlist_v1` 中，仅保存 Shopify Product GID。
- Shopify 邮箱验证码登录后，游客收藏与账号收藏去重合并。只有 Shopify 确认成功后才清除已同步的游客记录；失败可重试。
- 站内 `/login`、`/register`、`/forgot-password` 共用邮箱入口：填写邮箱 → Continue → Shopify 预填邮箱并验证 → 自动返回本站。新版账号无需密码；旧的注册/忘记密码链接也进入这个流程。保留原有认证页外观及邮箱 Tab 补全，mock 模式继续使用原来的表单。
- 账号收藏存于 Shopify Customer 的 `custom.ozero_wishlist`，类型为 `list.product_reference`。收藏按商品保存，不区分尺码或颜色。
- 每份收藏最多 128 个商品。合并超过上限时保留双方数据，提示删除部分商品后重试；未能同步的游客商品可从收藏页删除。
- 收藏页使用当前市场和语言查询 Shopify Storefront API。已下架、已删除或当前市场不可见的商品显示不可用占位，仍可移除。
- 登录后默认进入 `/account/favorites`。订单、地址和资料入口使用 Shopify 托管账户页；本次未实现 Nuxt 内的订单/地址 Customer Account API 迁移。

## 服务器部署配置

这次实现没有修改线上店铺、创建客户收藏字段或部署服务器。真实邮件、回调和跨设备行为需要在你的 HTTPS 服务器上验收。

1. Shopify 后台启用新版 **Customer accounts**，安装/打开 **Headless** 销售渠道，在当前 storefront 中启用 **Customer Account API**。
2. 客户端建议选择 **Confidential client**，记录该 storefront 的 Client ID 和 Client Secret。它们不是 Newsletter/Admin 应用的 Client ID/Secret，不能混用。Public client 也可使用，留空 Customer Account Client Secret；本实现始终使用 PKCE。不要使用无 refresh token 的普通 App OAuth 客户端。
3. 在 Headless 客户端配置允许的回调 URL（必须完全一致，域名、路径、协议及尾部斜杠都要核对）：

   ```text
   https://你的域名/api/shopify/auth/callback
   ```

4. 允许的退出 URL：

   ```text
   https://你的域名/login?logged_out=1
   ```

5. Headless 客户权限至少允许读取客户身份（`customer_read_customers`）。OAuth 请求 scope 为 `openid email customer-account-api:full`。若 Shopify 要求受保护客户数据访问审批，需要完成相应配置。
6. 服务端 Admin 应用需要 `read_customers,write_customers`。可复用已接通 Newsletter 的服务器 Admin 凭据；确保发布权限后重新安装/授权应用。无需将 Admin token 提供给前端，也不需要 Customer Account API 写 metafield 的权限。

服务器环境变量示例（不要提交真实 secret）：

```dotenv
NUXT_PUBLIC_USE_MOCK=false
NUXT_PUBLIC_SITE_URL=https://你的域名
NUXT_SHOPIFY_STORE_DOMAIN=你的店铺.myshopify.com
NUXT_SHOPIFY_STOREFRONT_PRIVATE_TOKEN=服务端Storefront令牌
NUXT_SHOPIFY_STOREFRONT_API_VERSION=2026-07
NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_ID=Headless客户账号ClientID
NUXT_SHOPIFY_CUSTOMER_ACCOUNT_CLIENT_SECRET=Headless客户账号ClientSecret
NUXT_CUSTOMER_SESSION_SECRET=至少32字符的随机密钥
NUXT_CUSTOMER_SESSION_DIR=/var/lib/ozero/customer-sessions
NUXT_SHOPIFY_ADMIN_API_VERSION=2026-07
NUXT_SHOPIFY_ADMIN_CLIENT_ID=Admin应用ClientID
NUXT_SHOPIFY_ADMIN_CLIENT_SECRET=Admin应用ClientSecret
# 如果使用静态 Admin token，设置 NUXT_SHOPIFY_ADMIN_API_TOKEN 即可替代上述 Admin client 凭据。
```

生成会话密钥：`node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`。将输出放入服务器 secret 配置，不要发到聊天或写进版本库。

`NUXT_PUBLIC_SITE_URL` 使用本站根 origin，不能带子路径。反向代理对外必须是 HTTPS，并把浏览器的 `Origin` 头保留给 Nuxt。登录 cookie 使用 `Secure`；本地 HTTP/localhost 不能完成 Shopify OAuth，开发联调需要 HTTPS 隧道或部署服务器。

Nuxt `.output/server/index.mjs` 启动时不会自动读取项目 `.env.production`，部署时应由 systemd、Docker 或进程管理器注入环境变量。会话密钥和目录必须在运行时存在。`pnpm build:dev` 是项目构建质量门槛；服务器应使用正确生产环境配置构建/运行。

在服务器或相同操作系统/架构的 CI 中构建：`@nuxt/image` 打包的 sharp 是平台相关二进制，不要把本地 Windows `.output` 直接部署到 Linux。

## 先创建 Shopify 收藏字段定义

在 Shopify 后台 **Settings → Metafields and metaobjects → Customers → Add definition** 创建：

| 配置 | 值 |
|---|---|
| Name | OZERO wishlist |
| Namespace and key | `custom.ozero_wishlist` |
| Type | Product → List of products (`list.product_reference`) |
| 最大条目 | 128（不要设更低的自定义验证上限） |
| Storefront public access | 不开启 |
| Customer Account access | 不需要开启，由服务端 Admin 写入 |

使用 merchant-owned 定义是为了让当前 Headless 身份客户端与已有 Admin 应用共用稳定字段，且店主可在后台检查收藏。代码不会在顾客请求中动态创建字段定义。

创建定义后，运行时写入通过 `metafieldsSet`，显式传入服务端会话中的 Customer ID、商品 GID 列表和当前 `compareDigest`；首次创建使用 `compareDigest: null`。之后读取通过 `customer(id).metafield(namespace: "custom", key: "ozero_wishlist")`。最多重新读取并尝试写入 3 次，避免覆盖其他设备的并发更改。

## 会话存储与部署限制

- 浏览器只持有 `__Host-ozero_customer` 随机会话 cookie，设置 `HttpOnly; Secure; SameSite=Lax; Path=/`。OAuth 临时 cookie 为 `__Host-ozero_oauth`，10 分钟有效。
- access/refresh/ID token 经过 AES-256-GCM 加密，存储在 `NUXT_CUSTOMER_SESSION_DIR`，不会进入 localStorage、Pinia 或 SSR payload。文件名为会话 ID 的 SHA-256。登录后的最长本地会话为 7 天。
- 会话目录由服务进程专用，建议目录权限 0700，不可作为静态资源目录。挂载持久卷，重启或重新发布时保留目录和相同密钥。删除目录或更换密钥会使原会话失效。
- **当前支持单个 Node worker。** 刷新、OAuth 回调消费和退出使用进程内锁，防止 refresh token 轮换竞争。不要用 PM2 cluster、多副本或无持久卷的 serverless 部署；扩容需要共享会话存储及分布式锁。
- 过期会话在访问时清理；可对超过 8 天未修改的会话文件进行定期清理。目录不保存收藏本身，账号收藏以 Shopify 为准。
- 退出通过异步 POST 先删除本地会话，取得 JSON 注销地址后再按 OIDC 协议整页跳转 Shopify。固定返回 `/login?logged_out=1`，本站消费短期语言 cookie 并重定向到当前语言首页。注销地址包含必需的 `id_token_hint`，响应设置 `Referrer-Policy: no-referrer`；不要记录敏感响应体、OAuth 查询参数或敏感响应头。详见 [退出流程与 403 修复](shopify-logout.md)。

## 安全与数据流

邮箱通过同源 `POST /api/shopify/auth/login` 提交（不放进本站 URL），服务端检查 Origin、请求体大小和邮箱格式，创建 OAuth 临时会话，返回来自 Shopify discovery 的授权 URL。浏览器随后跳转，该 URL 包含官方 `login_hint` 参数。邮箱不存入 OAuth 临时记录；`login_hint` 仅用于预填，客户身份始终来自验证完成后的 Customer Account API，不能凭输入邮箱认定客户或合并收藏。已有 Shopify 登录状态可能影响实际登录界面。

原有 `GET /api/shopify/auth/login?redirect=...` 链接兼容保留，但会先进入本站邮箱表单。获取授权地址失败时页面保留邮箱并允许重试；从 Shopify 按浏览器后退恢复缓存页面时也会恢复 Continue 按钮。回调通过验证后建立 HttpOnly 会话，返回经过校验的本站 `redirect` 路径，未指定时进入本语言收藏页；页面初始化读取服务端会话，再合并游客收藏。

```text
PDP / 收藏页 → composable → Pinia / services/api
    游客：localStorage 商品 ID
    登录：Nuxt 同源接口 → 已验证的客户会话 → Admin 客户 metafield
    展示：Nuxt 同源接口 → Storefront API → adapter → ProductCard
```

OAuth 使用随机 state、nonce、S256 PKCE。ID token 使用 Shopify discovery 提供的 JWKS 验签，检查 issuer、audience、有效期、nonce。token 刷新保留已验证的客户身份，并在轮换后立即落盘，避免额外网络请求中断轮换。

收藏所有者仅来自服务器会话；请求体不接受 Customer ID。写接口校验本站 Origin。客户端带一个不具备登录能力的会话匹配值 `X-Ozero-Session`，服务器将其与 HttpOnly cookie 对应会话比较，拒绝账号切换后旧页面的读写请求。它不是 access token 或 cookie 会话 ID。

账号及收藏接口使用 `Cache-Control: private, no-store`。错误响应不返回上游 GraphQL 内容或令牌。游客商品解析只读取销售渠道/市场可见商品，不查询客户信息。

## 服务器验收步骤

可先运行游客浏览器回归：安装 Python Playwright 与 Chromium 后，启动非 mock 站点，执行 `python scripts/shopify-wishlist-smoke.py --base-url http://localhost:3099`。脚本覆盖桌面和移动端，只使用临时浏览器本地收藏，不进行 Admin 写入。另用拦截的授权响应验证三个邮箱入口、格式校验、失败重试及跳转交接；这部分不代表真实 Shopify OAuth 已验收。游客收藏与公开商品列表可在本地 HTTP 下验证；真正登录仍需 HTTPS。

1. 用无痕浏览器打开没有特性数据的 PDP，确认桌面/移动端均有收藏按钮；保存后显示 Saved，刷新仍保持。
2. 在 `/account/favorites` 确认商品、图片、当前市场价格正确；点击删除后返回 PDP，确认状态同步。
3. 先以游客保存 A、B，在本站登录页输入已有保存 B、C 的客户邮箱，点击 Continue。检查 Shopify 授权 URL 的 `login_hint` 及邮箱预填；完成验证码后自动回到收藏页，应为 A、B、C，无重复。后台客户的 `custom.ozero_wishlist` 应包含三个 Product GID。另从 `/ja/login?redirect=/ja/product/商品slug` 验证日语及指定页面回跳。
4. 退出后浏览器不再显示该客户的收藏。用另一个设备登录同一账号，确认收藏可读取和删除。
5. 在第二个标签页切换另一账号，回到第一个标签页确认重新加载状态。若旧请求与切换竞争，应收到账号已改变的提示，不能修改新账号的收藏。
6. 模拟网络失败或移除 Admin 权限，登录合并应显示错误并保留 `ozero_guest_wishlist_v1`；恢复后点击重试，确认合并成功才清理已同步的本地项。
7. 从市场取消发布一个已收藏商品，收藏页应显示不可用占位且允许移除；另一市场仍可正常显示时不应丢失收藏 ID。
8. 验证两个标签页同时添加不同商品、快速重复点击、页面切换和语言切换；确认保存结果、加载状态和错误恢复合理。
9. 验证会话过期、OAuth 取消/错误 state，以及令牌刷新后服务器重启；重启保留会话目录和密钥时应恢复。
10. 在浏览器 Network 检查 account/wishlist 响应均不缓存，JSON 不含 access/refresh token；cookie 为 HttpOnly/Secure。订单/资料/地址入口应到 Shopify 托管账户页。

## 参考资料

- [Customer Account API 入门及 HTTPS 回调要求](https://shopify.dev/docs/storefronts/headless/building-with-the-customer-account-api/getting-started)
- [OAuth、发现端点、刷新和退出协议](https://shopify.dev/docs/api/customer/latest)
- [Admin metafieldsSet 与 compareDigest](https://shopify.dev/docs/api/admin-graphql/latest/mutations/metafieldsSet)
- [按市场读取商品](https://shopify.dev/docs/api/storefront/2026-07/queries/product)

自动化验证：完整 `pnpm test` 通过 148 个文件、699 项测试；随后新增的 2 项邮箱登录回退/失败恢复测试也通过。`pnpm typecheck` 与修改范围的 ESLint 检查通过。新增回归覆盖邮箱 POST、`login_hint`、输入/Origin 校验、OAuth 状态与验签、加密会话、刷新/退出竞争、账号切换、收藏 CAS、游客合并失败及移除恢复、语言参数适配、商品不可用处理和 PDP 空特性按钮。真实邮件、Shopify 后台权限和服务器 HTTPS 端到端验收仍需按上述步骤执行。

`pnpm build:dev` 已通过。基于本次构建产物的 Chromium 回归在 1440px 桌面及 390px 手机尺寸均通过：真实商品游客收藏、刷新恢复、列表删除、三个邮箱入口、无效邮箱阻止提交、失败后保留邮箱及重试、日语授权跳转交接，均无浏览器脚本错误。授权响应在浏览器测试中被模拟；真实 Shopify 邮件、回调及账号收藏跨设备同步需在配置完成的 HTTPS 服务器上验收。

`node scripts/i18n-check.mjs` 仍报告两处既有问题：`commerce.search.resultCount` 的英日复数插值计数差异，以及 `app/pages/checkout.vue` 的静态标题；本次新增登录/收藏文案未出现错误。

## 2026-09-10 账户中心更新

订单、资料、地址入口已改为 Nuxt 站内页面；旧 `/api/shopify/auth/account` 兼容入口也返回本站订单页。默认登录后进入订单，收藏发起的登录仍回到收藏。新的邮箱双验证码、订单审核与部署说明见 [账户中心文档](shopify-account.md)。本文更早的“跳转托管账户”描述已由本更新替代。
