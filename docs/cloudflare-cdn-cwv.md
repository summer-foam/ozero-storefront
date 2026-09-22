# Cloudflare CDN 与 Core Web Vitals 运维手册

## 适用范围

- 正式域名：`ozero.com`
- 边缘：Cloudflare Free，DNS 记录开启代理（橙色云）
- 源站：DigitalOcean VPS，Docker Nuxt 4 + 1Panel OpenResty
- 图片：`@nuxt/image` / IPX；不依赖 Cloudflare Images 配额

设计依据与验收目标见 [CDN/CWV 设计](superpowers/specs/2026-09-22-cloudflare-cdn-cwv-design.md)。本手册记录生产配置、发布检查、清缓存和回滚步骤。

## 生产实施记录（2026-09-22）

- Cache Rules ruleset：`OZERO CDN cache policy`，ID `9c05c06ffd284e5294a0fc9c74c9870d`，当前版本 2；四条规则均已启用。
- Early Hints：已开启；HTTP/2、HTTP/3、Brotli、Strict SSL 和 Web Analytics/RUM 保持开启。
- OpenResty：配置测试通过后 reload；备份为 `ozero-assets.conf.bak-cdn-20260922`。
- 已定向 purge：首页、日语首页、韩语首页；没有执行 Purge Everything。
- 线上边界验证：主页 `HIT` 且 `Age < 300`；Nuxt/IPX 资源 `HIT`；PDP、API、`latest.json`、会话 Cookie 和 Authorization 请求均为 `DYNAMIC`。
- 同条件稳态实验室复测（390×844、DPR 3、Slow 4G、4× CPU）：TTFB 从 702 ms 降至 134 ms，LCP 从 1,566 ms 降至 1,311 ms，CLS 保持 0。purge 后首个冷边缘样本曾为 TTFB 2,343 ms / LCP 2,998 ms，随后命中缓存即恢复；这些数据不替代长期 RUM。
- 手机首屏实际选择 1280×720 WebP（115,688 bytes），保持 `loading=eager` / `fetchpriority=high`；未生成会强制下载 3072px 图片的错误 preload，首页初始请求也未加载 Turnstile。

## 缓存矩阵

| 请求类 | 浏览器 | Cloudflare Edge | 必须验证 |
|---|---|---|---|
| `/_nuxt/**`，排除 `latest.json` | 1 年 immutable | 1 年 | 第二次请求 HIT |
| `/_ipx/**` | 1 年 immutable | 1 年 | 第二次请求 HIT，格式/尺寸正确 |
| `/logo/**`、`/og-image.jpg`、`/favicon.ico` | 7 天 | 30 天 | 资源更新后定向 purge |
| 公开 HTML 白名单 | `max-age=0` | 5 分钟，SWR 60 秒 | MISS→HIT，页面内容正确 |
| PDP `/product/**` | no-store | BYPASS/DYNAMIC | 不得出现 HIT |
| 账户/交易/认证页面 | private, no-store | BYPASS/DYNAMIC | 不得出现 HIT |
| `/api/**` | private, no-store | BYPASS/DYNAMIC | 不得出现 HIT |
| `/_nuxt/builds/latest.json` | no-store | BYPASS/DYNAMIC | 始终跟随当前容器 |

公开 HTML 白名单包括首页、About、Contact、FAQ、Help、Size Guide、Collections、Search、Blog 和 Policies，以及 `/ja`、`/ko` 对应路由。PDP 不在白名单中。

## Cloudflare Cache Rules

在 **Rules → Cache Rules** 创建一个 zone entrypoint ruleset，按下列顺序放置四条规则。前三条设置缓存，最后一条是安全兜底；不要把兜底放在前面。

### 1. Immutable Nuxt assets

```text
(http.host eq "ozero.com"
 and http.request.method in {"GET" "HEAD"}
 and starts_with(http.request.uri.path, "/_nuxt/")
 and http.request.uri.path ne "/_nuxt/builds/latest.json")
```

- Cache eligibility: Eligible for cache
- Edge TTL: Override origin，31,536,000 秒
- Browser TTL: Override origin，31,536,000 秒

### 2. Nuxt IPX images

```text
(http.host eq "ozero.com"
 and http.request.method in {"GET" "HEAD"}
 and starts_with(http.request.uri.path, "/_ipx/"))
```

- Cache eligibility: Eligible for cache
- Edge TTL: Override origin，31,536,000 秒
- Browser TTL: Override origin，31,536,000 秒

### 3. Reviewed public HTML

精确页面集合：

```text
http.request.uri.path in {
  "/" "/ja" "/ko"
  "/about" "/contact" "/faq" "/help" "/size-guide"
  "/ja/about" "/ja/contact" "/ja/faq" "/ja/help" "/ja/size-guide"
  "/ko/about" "/ko/contact" "/ko/faq" "/ko/help" "/ko/size-guide"
}
```

树形路由条件：

```text
starts_with(http.request.uri.path, "/collections/")
or starts_with(http.request.uri.path, "/search/")
or starts_with(http.request.uri.path, "/blog/")
or starts_with(http.request.uri.path, "/policies/")
or starts_with(http.request.uri.path, "/ja/collections/")
or starts_with(http.request.uri.path, "/ja/search/")
or starts_with(http.request.uri.path, "/ja/blog/")
or starts_with(http.request.uri.path, "/ja/policies/")
or starts_with(http.request.uri.path, "/ko/collections/")
or starts_with(http.request.uri.path, "/ko/search/")
or starts_with(http.request.uri.path, "/ko/blog/")
or starts_with(http.request.uri.path, "/ko/policies/")
```

最终表达式为：Host 精确等于 `ozero.com`、方法为 GET/HEAD，并且“精确页面集合”或“树形路由条件”之一成立。

- Cache eligibility: Eligible for cache
- Edge TTL: Respect origin（Nuxt 的 `s-maxage=300` 控制五分钟边缘缓存）
- Browser TTL: Respect origin（Nuxt 为 `max-age=0`）
- Cache key: 默认；保留查询字符串，分页不能共用缓存键

Cloudflare Free 的 Cache Rule “Override origin”最小 Edge TTL 为两小时，因此公开 HTML 不能把 300 秒写成 override；必须由源站 `s-maxage=300` 配合 `respect_origin` 实现。

### 4. Sensitive/dynamic bypass

```text
(http.host eq "ozero.com" and (
not (http.request.method in {"GET" "HEAD"})
or starts_with(http.request.uri.path, "/api/")
or http.request.uri.path eq "/_nuxt/builds/latest.json"
or starts_with(http.request.uri.path, "/product/")
or starts_with(http.request.uri.path, "/ja/product/")
or starts_with(http.request.uri.path, "/ko/product/")
or starts_with(http.request.uri.path, "/cart")
or starts_with(http.request.uri.path, "/ja/cart")
or starts_with(http.request.uri.path, "/ko/cart")
or starts_with(http.request.uri.path, "/account")
or starts_with(http.request.uri.path, "/ja/account")
or starts_with(http.request.uri.path, "/ko/account")
or starts_with(http.request.uri.path, "/shopify")
or starts_with(http.request.uri.path, "/ja/shopify")
or starts_with(http.request.uri.path, "/ko/shopify")
or starts_with(http.request.uri.path, "/checkout")
or starts_with(http.request.uri.path, "/ja/checkout")
or starts_with(http.request.uri.path, "/ko/checkout")
or starts_with(http.request.uri.path, "/orders")
or starts_with(http.request.uri.path, "/ja/orders")
or starts_with(http.request.uri.path, "/ko/orders")
or starts_with(http.request.uri.path, "/payment")
or starts_with(http.request.uri.path, "/ja/payment")
or starts_with(http.request.uri.path, "/ko/payment")
or starts_with(http.request.uri.path, "/login")
or starts_with(http.request.uri.path, "/register")
or starts_with(http.request.uri.path, "/forgot-password")
or http.cookie contains "__Host-ozero_customer="
or any(http.request.headers["authorization"][*] ne "")
))
```

- Cache eligibility: Bypass cache
- 兜底规则必须保持最后一条

## 其他 Cloudflare 设置

- 开启：HTTP/2、HTTP/3、Brotli、SSL Strict、Web Analytics/RUM、Early Hints
- 暂不开启：Rocket Loader、0-RTT、Cloudflare Fonts、Speed Brain
- 不使用：Cloudflare Images 作为主图片路径；Free transformation 配额不足以覆盖商品目录
- Zone 默认 Browser Cache TTL 可以保留 4 小时；上述规则和源站头会覆盖对应资源

## 发布顺序

1. 运行 `pnpm test`、`pnpm typecheck`、`pnpm lint`、`pnpm build`、`pnpm test:deploy`。
2. 用现有 `scripts/deploy/release.py` 发布不可变 Docker 镜像。
3. 确认容器 healthy，首页、PDP、账户会话 API 返回正常。
4. 在 OpenResty 容器内运行 `openresty -t` 后才能 reload。
5. 发布完成后定向 purge 公开 HTML；新哈希 `/_nuxt/` 和新 `/_ipx/` URL 通常不需要 purge。
6. 再执行下面的两次请求矩阵。

## 定向 Purge

Cloudflare API Token 只授予目标 zone 的 **Cache Purge: Edit**，保存在部署环境，不写入仓库。常规发布清理首页、语言首页及本次实际修改的公开 URL；不要默认 Purge Everything。

```bash
curl --request POST \
  "https://api.cloudflare.com/client/v4/zones/$CLOUDFLARE_ZONE_ID/purge_cache" \
  --header "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  --header "Content-Type: application/json" \
  --data '{"files":["https://ozero.com/","https://ozero.com/ja","https://ozero.com/ko"]}'
```

若修改了稳定 URL 的 logo、OG 图或 favicon，把其完整 URL 加入同一次定向 purge。

## 验证矩阵

每个 URL 连续请求两次并记录 `Cache-Control`、`CF-Cache-Status`、`Age`：

```bash
curl -sSI https://ozero.com/
curl -sSI https://ozero.com/
curl -sSI https://ozero.com/_nuxt/<current-hash>.js
curl -sSI https://ozero.com/_nuxt/<current-hash>.js
curl -sSI 'https://ozero.com/_ipx/f_webp&q_78&s_1920x1080/<encoded-source>'
curl -sSI 'https://ozero.com/_ipx/f_webp&q_78&s_1920x1080/<encoded-source>'
curl -sSI https://ozero.com/product/<known-slug>
curl -sSI https://ozero.com/api/shopify/auth/session
curl -sSI https://ozero.com/_nuxt/builds/latest.json
```

预期：

- 公开 HTML：首次 MISS/EXPIRED，第二次 HIT；边缘年龄不超过 300 秒。
- `/_nuxt/`、`/_ipx/`：首次 MISS，第二次 HIT；浏览器 TTL 一年。
- PDP、API、`latest.json`：不得 HIT。
- 带 `Cookie: __Host-ozero_customer=...` 或 `Authorization` 的请求：不得 HIT。

浏览器复测使用与基线相同的 390×844、DPR 3、Slow 4G、4× CPU。记录 LCP、TTFB、CLS、LCP 元素与网络瀑布；确认首张 hero 为高优先级 WebP，后续轮播图和商品卡片保持延迟加载，首页初始请求不出现 Turnstile 脚本。

## 回滚

### Cloudflare

1. 禁用或删除本次 `http_request_cache_settings` ruleset，恢复实施前导出的规则快照。
2. 关闭 Early Hints（如果问题与其相关）。
3. 对受影响公开 URL 做定向 purge；只有确认缓存键污染时才 Purge Everything。
4. 复查 PDP、API 和带会话 Cookie 的请求仍不命中缓存。

### OpenResty

服务器在更新前保留 `ozero-assets.conf.bak-cdn-20260922`。恢复后必须先测试再 reload：

```bash
cp -p /opt/1panel/www/sites/ozero.com/proxy/ozero-assets.conf.bak-cdn-20260922 \
  /opt/1panel/www/sites/ozero.com/proxy/ozero-assets.conf
docker exec openresty openresty -t
docker exec openresty openresty -s reload
```

### Storefront

使用现有发布脚本回滚到上一个健康镜像摘要。回滚后 `/_nuxt/builds/latest.json` 必须仍为 `no-store`，旧哈希资源保留在共享目录供在途页面使用。
