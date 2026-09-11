# 登录与 Shopify 结账衔接

更新：2026-09-11。

购物车继续直接进入 Shopify Hosted Checkout。本站通过已验证的 Customer Account 会话，将当前客户身份绑定到购物车后获取最新结账地址；游客也可以结账。

## 请求流程

1. 等待购物车写入完成并更新当前市场。
2. 浏览器查询 `/api/shopify/auth/session`，取得不含客户令牌的 `sessionKey`。
3. `POST /api/shopify/checkout` 只接收购物车 ID；`X-Ozero-Session` 请求头为刚取得的会话标识，游客使用 `guest`。
4. 服务端检查站点 Origin，同一购物车的结账准备按顺序执行。取得购物车锁后再读取客户会话并按现有规则刷新即将过期的令牌。会话失效、撤销或切换造成标识不符时返回 409；刷新服务故障不会降级为游客继续结账。
5. 服务端调用 `cartBuyerIdentityUpdate`，将当前会话的 `accessToken` 写入 `customerAccessToken`。游客显式写入 `null`；同时清除旧邮箱和电话，保留当前国家，避免复用上一次客户的联系信息。
6. 重新查询 Cart，并校验购物车 ID、非空商品和结账域名。身份更新失败时停止，不使用旧链接。
7. 服务端返回前再次检查会话；浏览器收到结果后也重新查询会话，拦截准备期间的退出或其他标签页登录，再执行跳转。错误时保留购物车，用户可以重试。

如果最初会话检查已经确认登录过期，后续可按游客身份结账；若准备期间才失效，则停止本次跳转。购物车身份只在结账准备时同步，尚不提供跨设备账号购物车合并，也不提前在购物车页计算会员专属价格。

客户令牌始终在服务器。浏览器传入的客户令牌、邮箱、金额、状态或结账 URL 不决定客户身份；通用 Cart BFF 的请求解析也不会接收 `customerAccessToken`。

## 买家 IP 与代理配置

身份更新和最新 Cart 查询使用同一个请求级 Storefront 客户端，发送 `Shopify-Storefront-Buyer-IP`，不会在不同请求之间共享买家 IP。

- **直连 Node 服务**：`NUXT_SHOPIFY_BUYER_IP_HEADER` 留空，使用连接的 socket IP，忽略调用方的 `X-Forwarded-For` 等请求头。
- **Cloudflare、Nginx 等反向代理**：将该变量设为可信入口覆盖写入的单一 IP 请求头名称，例如 `cf-connecting-ip` 或 `x-real-ip`。入口必须覆盖调用方同名头，并限制外部绕过代理直接访问源站。不要配置未经清洗的转发链。
- 配置头后，该头缺失、包含多个 IP 或不是合法 IPv4/IPv6 时返回 503，不退回代理 IP。IPv4 映射的 IPv6 地址会规范化为 IPv4。
- `NUXT_PUBLIC_SITE_URL` 必须匹配顾客访问本站的 Origin；登录仍要求公开 HTTPS。前端和 BFF 应一起发布，否则旧前端缺少会话标识会返回 409。

配置写在服务端环境变量中；示例文件提供空配置项，不自动信任某种代理。反向代理部署若未配置，将发送代理的 socket IP，无法保证 Shopify 的登录延续效果。

当前与客户会话刷新使用相同的单 Node worker 部署约束。购物车锁覆盖身份更新、最新链接读取及返回前会话检查，避免旧账号的延迟请求覆盖新账号身份。扩展到多 worker/实例前，需要共享的客户会话存储与跨实例购物车/会话锁，不能仅复制进程。

### 配置速查

`NUXT_SHOPIFY_BUYER_IP_HEADER` 填写的是**请求头名称**，不是访客 IP、服务器 IP 或域名。它告诉 Nuxt 从哪个可信请求头读取访客 IP，再由服务端发送给 Shopify。

| 顾客访问链路 | 配置值 | 前提 |
|---|---|---|
| 顾客 → Cloudflare 代理/Tunnel → Nuxt | `cf-connecting-ip` | 请求确实经过 Cloudflare，源站不能被外部绕过访问 |
| 顾客 → Nginx → Nuxt | `x-real-ip` | Nginx 直接接收访客连接，并覆盖写入该头 |
| 顾客 → Nuxt，没有代理 | 留空 | 使用连接的 socket IP |
| 顾客 → Cloudflare → Nginx → Nuxt | `cf-connecting-ip` | Nginx 保留 Cloudflare 的头，且源站只接受可信入口流量 |

不要直接选择 `x-forwarded-for`：它通常包含多个 IP，而当前实现只接受一个合法 IP。多层代理下，Nginx 的 `$remote_addr` 默认可能是上一层代理 IP，不能直接当作访客 IP。

### Cloudflare 代理或 Tunnel

在本地实际使用的 `.env.development` 中设置：

```dotenv
NUXT_SHOPIFY_BUYER_IP_HEADER=cf-connecting-ip
NUXT_PUBLIC_SITE_URL=https://你的实际访问域名
```

停止并重新运行 `pnpm dev`，通过 Cloudflare 的 HTTPS 地址访问网站。若使用临时 Tunnel，域名变化后也要同步站点 URL 和 Shopify 登录回调配置。

配置此头后，直接从 `http://localhost:3000` 测试结账不会经过 Cloudflare，因此缺少该头时会返回 503。需要本地直连调试时，将该变量留空并重启；但真实 Shopify 登录仍需满足公开 HTTPS 和回调地址要求。

Cloudflare 的代理服务会在发往源站的请求中附带 `CF-Connecting-IP`，它不是需要前端自行发送的请求头。参见 [Cloudflare 请求头说明](https://developers.cloudflare.com/fundamentals/reference/http-headers/)。

### Nginx 直接接收访客请求

设置 Nuxt 环境变量：

```dotenv
NUXT_SHOPIFY_BUYER_IP_HEADER=x-real-ip
```

在已有的 Nginx `location` 反向代理配置中添加这一行，保留原来的 `proxy_pass` 等设置：

```nginx
proxy_set_header X-Real-IP $remote_addr;
```

检查 Nginx 配置并重新加载，再重启 Nuxt 服务。此示例适用于 Nginx 直接面对访客；若 Nginx 前还有 Cloudflare，应按速查表传递可信的 Cloudflare IP 头，而不是把 Cloudflare 节点 IP 当作买家 IP。参见 [Nginx 官方示例](https://nginx.org/en/docs/http/ngx_http_proxy_module.html#proxy_set_header)。

### 保存位置与生效方式

- 本地 `pnpm dev`：修改 `.env.development`，然后重启开发服务。修改 `.env.development.example` 不会影响当前运行配置。
- 使用 `.env.production` 构建：在该文件中保存生产配置，运行 `pnpm build` 后部署新产物。
- 生产 Node 服务：推荐在部署平台、容器或进程管理器中注入同名环境变量，然后重启服务。直接执行 `node .output/server/index.mjs` 时，不应假定它会自动读取仓库的 `.env.production` 文件。
- 这是服务端配置，不要改成 `NUXT_PUBLIC_*`，也不需要将它写进浏览器代码。

### 常见报错与验收

| 现象 | 优先检查 |
|---|---|
| 配置后结账返回 503 | 请求是否经过对应代理；配置头是否存在且仅含单个合法 IP。503 也可能是 Shopify 本身缺少配置 |
| 结账返回 403 | `NUXT_PUBLIC_SITE_URL` 是否与浏览器实际访问的 Origin 一致 |
| 结账返回 409 | 是否在其他标签页切换账号或退出；刷新购物车后重试 |
| 能结账但没有延续登录 | 代理是否传递访客 IP，而不是代理自己的 IP；再检查客户会话和身份绑定 |

配置后通过正式访问入口，用测试客户登录、加购并进入 Shopify 结账，核对客户身份及保存地址。停在付款前即可完成身份衔接检查，无需为了验证 IP 配置下单。

## 验证

回归覆盖客户身份绑定、游客清理、身份更新失败、最新链接校验、跨账号/退出竞争、会话刷新故障、Origin 校验、伪造身份/IP、可信代理头以及请求级 IP 隔离。相关测试：

```powershell
node node_modules/vitest/vitest.mjs run test/unit/server/shopify-checkout-route.test.ts test/unit/server/shopify-checkout.test.ts test/unit/api/shopify-checkout-session.test.ts test/unit/composables/useCart.checkout.test.ts test/unit/services/shopify/storefront-client.test.ts test/unit/server/shopify-customer-session.test.ts
```

真实店铺验收需使用测试客户完成 Shopify 验证码登录：游客加购 → 登录 → 回购物车 → 结账，核对客户和保存地址；退出后对同一购物车重试，确认游客结账；再验证另一账号登录、令牌刷新及英文/日语市场。停在付款前即可检查身份衔接；真实支付不属于本次自动化验证。

2026-09-11 验证记录：修复前回归复现客户身份、买家 IP 和跨账号并发问题；修复后完整 Vitest 通过 177 个文件、979 项测试，Nuxt 类型检查和修改范围 ESLint 通过。Shopify schema 校验通过身份更新 mutation。开发环境构建（`nuxt build --dotenv .env.development`，等同 `pnpm build:dev`）完成；仍有 localhost 站点配置、依赖 sourcemap/弃用及 chunk 大小提示。真实店铺验证码登录及付款前身份验收尚未执行。

依据：[Shopify 结账身份验证](https://shopify.dev/docs/storefronts/headless/building-with-the-customer-account-api/checkout-authentication)、[Cart 登录结账与买家 IP](https://shopify.dev/docs/storefronts/headless/building-with-the-storefront-api/cart/manage#step-6-authenticate-customer-for-logged-in-checkouts)。
