# 用户中心登录跳转

## 行为

- 未登录点击顶栏用户图标或手机菜单账户入口，先进入当前语言的 `/login`，不展示用户中心。
- `/account` 及其所有子路径均先通过 `/api/shopify/auth/session` 校验服务端会话，包括收藏、订单、个人资料、地址、浏览记录、评价、补货订阅和售后申请。
- 登录页的 `redirect` 参数保留原目标路径、查询参数和片段。现有 Shopify 登录回调完成会话建立后返回该目标；`/account` 再进入订单页。
- 已登录点击账户入口直接进入订单页，访问子页面则保持原目标。
- 后续进入账户页面时重新校验会话，过期会话回到登录页；会话服务故障返回 503，不放行账户页面，也不误判为退出登录。
- 商品页仍可在本地保存游客收藏；打开 `/account/favorites` 现在需要先登录。登录后的收藏合并沿用现有逻辑。

## 实现

`app/middleware/shopify-account.global.ts` 在原有账户首页转订单页的逻辑前添加统一登录校验。顶栏与移动菜单继续指向账户路由，由中间件决定实际目的地，避免入口各自维护不同的登录状态。

使用 `useRequestFetch` 在服务端渲染时转发当前请求的 Cookie，浏览器导航也读取同一个会话接口。账户接口原有的服务端鉴权及私有缓存策略继续生效。登录页不在拦截范围内，避免重定向循环。

既有账户页面的窗口焦点检查仍负责清除失效会话的私有数据；本次中间件负责进入页面时的校验。

## 验证

- 回归测试：`pnpm test test/unit/middleware/shopify-account.test.ts test/unit/composables/useShopifyLogin.test.ts`。
- 新增中间件测试覆盖游客、有效会话、失效会话、服务异常、英日韩路径、查询参数、片段、账户子路径以及公开页面不发起会话请求。
- 修改前回归测试复现了游客被送到订单页或直接放行的行为；修改后上述两组共 34 项测试通过。
- 完整 `pnpm test`：267 个测试文件、1787 项测试通过。
- `pnpm build:dev` 已通过（仅构建进程设置正式站点 URL）。构建时现有配置要求正式域名；本地 `.env.development` 不满足时，可仅对该构建进程设置 `NUXT_PUBLIC_SITE_URL=https://ozero.com`，再运行 `pnpm build:dev`，无需修改环境文件。

浏览器验收步骤：

1. 无登录 Cookie 访问首页，点击顶栏用户图标，应看到登录表单且 `redirect=/account`。
2. 直接打开 `/account`、`/ja/account/settings`、`/ko/account/favorites`，应进入对应语言登录页并保留返回路径。
3. 有效会话下点击用户图标，应进入 `/account/orders`；会话失效后再次进入其他账户页面，应回到登录页。
4. 在部署环境完成 Shopify 邮箱验证，确认登录回调返回目标页面。本地回归使用隔离会话响应验证已登录导航，不发送验证邮件。

## 2026-09-20 浏览器结果

构建预览下已通过：游客直接访问英／日／韩账户页面、游客点击顶栏进入登录表单、有效会话点击顶栏进入订单页、会话失效后进入设置页回到登录。有效会话使用浏览器拦截的隔离响应；未执行真实邮箱验证码登录。

本地开发服务器另有既存 Windows 模块路径问题：验证码部署脚本被解析至 C:/scripts/deploy/captcha-providers.mjs，导致开发请求 500。本次使用构建产物完成浏览器验收，未修改该无关问题。

## 记住登录 7 天

登录表单（登录页和共用表单的注册入口）提供“Remember me for 7 days”复选框，默认不勾选，包含英／日／韩文案。

- 未勾选：登录成功后设置会话 Cookie，不包含 `Max-Age` 或 `Expires`，通常随浏览器会话结束清除。
- 勾选：登录 Cookie 设置 `Max-Age=604800`，保持原有 7 天有效期。
- 两种选择的服务端会话上限仍为原来的 7 天；自动刷新 Shopify token 不会延长该上限。现有已经建立的会话不被追溯更改，选择在下一次登录成功时生效。
- `HttpOnly`、`Secure`、`SameSite=Lax`、`Path=/` 和服务端退出／撤销逻辑保持原样。
- 浏览器的“恢复上次会话”功能可能恢复会话 Cookie，因此不承诺所有浏览器在关闭窗口后立即失效。参见 [MDN Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie)。

复选框选择随登录 POST 的布尔字段 `rememberMe` 提交，保存在加密的服务端 OAuth 事务中；回调只信任该事务，不读取 URL 上的持久化参数。字段缺省时按未勾选处理，非布尔值拒绝。选择不会存入 localStorage，也不会放入 Shopify 授权 URL。失败重试时保留当前表单选择，提交期间禁用复选框。

相关测试：`ShopifyLoginPanel.test.ts`、`useShopifyLogin.test.ts`、`api/shopify-auth.test.ts`、`shopify-customer-auth.test.ts`、`shopify-login-route.test.ts`、`shopify-auth-locales.test.ts`、`shopify-customer-session.test.ts`。覆盖默认选择、切换／重试、请求字段、私有事务、回调不可通过查询参数篡改，以及真实 Cookie 序列化的 7 天／会话差异。

本次记住登录功能验证结果：7 组针对性测试共 80 项通过；完整测试 267 个文件、1806 项通过；`pnpm i18n:check` 和 `pnpm build:dev` 通过（构建进程使用正式站点 URL）。浏览器验收覆盖英文桌面 1440px、日文和韩文移动端 390px：默认不勾选，未勾选／勾选／再次取消分别提交 false／true／false，失败重试保留选择，页面无横向溢出。浏览器登录 POST 使用拦截响应，没有发送真实登录邮件；Cookie 持久化由回调与真实 Cookie 序列化测试验证。
