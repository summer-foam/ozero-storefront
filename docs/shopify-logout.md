# Shopify 退出登录与首页回跳

## 2026-09-18 修复

账户中心和收藏页原先通过原生 POST 表单访问 `/api/shopify/auth/logout?locale=...`。账户页的 `Referrer-Policy: no-referrer` 会使这种表单提交携带 `Origin: null`，触发接口的精确 Origin 校验，返回 403 `Invalid request origin.`；校验发生在删除会话之前。

线上匿名请求对照已确认：`Origin: null` 返回 403，`Origin: https://ozero.cc` 返回 303 到旧登录页。本次修改在本地完成，生产环境需部署后验收。

## 当前流程

1. 两个退出入口调用 `useShopifyLogout`，由 `services/api/shopify-auth.ts` 使用 `$fetch` 发出 `POST /api/shopify/auth/logout?locale=en|ja|ko`。显式使用 `mode: cors` 保留真实 Origin，关闭自动重试，使用 `redirect: error` 防止 fetch 跟随跨站注销跳转。
2. 服务端保留精确 Origin 校验，在会话锁内删除当前会话，再删除 OAuth 临时记录、清除两个身份 cookie。
3. 有有效会话且 Shopify discovery 成功时，接口返回 JSON `{ url }`，其中 URL 为经过现有 discovery 校验的 Shopify 注销端点，带 `id_token_hint`。前端随后进行整页导航并替换当前历史记录。不要记录响应中的 URL、token 或敏感 cookie；此响应保留 `private, no-store`。
4. Shopify 的 `post_logout_redirect_uri` 固定为 `${NUXT_PUBLIC_SITE_URL}/login?logged_out=1`，沿用现有精确白名单。语言单独写入 `__Host-ozero_logout_locale`，有效期 300 秒，属性为 HttpOnly、Secure、SameSite=Lax、Path=/。
5. Shopify 返回上述地址后，服务端中间件消费并清除语言 cookie，以 303 跳到英文 `/`、日文 `/ja` 或韩文 `/ko`。缺失、过期或非法语言回英文首页；忽略任意 `redirect` 参数，不渲染登录页。
6. 没有本地有效会话或 Shopify discovery 失败时，接口直接返回当前语言首页地址。本地退出已经完成；discovery 失败时无法保证 Shopify 托管会话同时注销。

请求失败会在当前页面显示错误，并恢复退出按钮供手动重试。正在提交时阻止重复点击，浏览器从 BFCache 恢复页面时重置按钮。来源为 `null`、缺失或其它域名的请求继续返回 403，不放宽 CSRF 防护。

## 配置与验收

- `NUXT_PUBLIC_SITE_URL` 必须与实际访问域名完全一致。
- Shopify Headless 客户端仍只需要固定的 `https://当前域名/login?logged_out=1` 退出白名单，无需新增语言首页。旧的本地化退出白名单可在新版本线上验收完成后再清理。
- 测试覆盖：三种语言、无会话、Shopify discovery 失败、非法来源无删除副作用、注销地址参数、固定返回地址的语言恢复与 cookie 消费、异步请求模式、重复提交和失败重试。
- 部署后分别从账户中心和收藏页退出：Network 中本站 POST 应返回 200 JSON，然后整页访问 Shopify，最终回到当前语言首页；不应停留在 API URL 或登录页。
- 退出后刷新账户页应显示未登录；重新登录确认仍可使用。保留 `no-referrer` 响应头。

浏览器语义参考：[Referrer-Policy 对 Origin 的影响](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Referrer-Policy#effect_on_the_origin_header)。

## 本地验证记录

- `pnpm test`：265 个文件、1746 项测试全部通过。
- `pnpm build:dev`：通过。本地开发域名不满足生产构建的域名校验，因此仅为此次构建设置 `NUXT_PUBLIC_SITE_URL=https://ozero.cc`；未修改环境文件。
- 修改范围 ESLint 与 `git diff --check` 通过。
- 隔离 Chromium 151 验证：保留 `no-referrer` 时原生表单的 Origin 为 `null`，CORS 模式异步 POST 的 Origin 为页面实际来源。
- 本地构建产物验证：三种语言的匿名退出 JSON 与固定回跳地址共六项检查通过；缺失、`null`、外站 Origin 三项拒绝检查通过。临时服务已关闭。
- 尚未部署生产或使用真实登录会话执行 Shopify 端到端退出；部署后按上述步骤验收。
