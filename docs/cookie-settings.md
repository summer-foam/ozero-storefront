# Cookie 横幅与页脚设置

## 问题与修复

2026-09-20 在 `https://ozero.com/` 复现：点击页脚 Cookie settings 后没有偏好面板，也没有错误提示。浏览器请求成功，Shopify 的 `consentManagement.banner.enabled` 对该次访问返回 `false`。当前 `storefront-banner.js` 的偏好面板通过横幅节点插入 DOM；横幅节点不存在时，`showPreferences()` 可以正常返回却不显示面板。

页脚现在通过项目的 `UModal` 显示独立偏好面板，不依赖 Shopify 横幅是否渲染。首次访问横幅已改为本站自定义界面，见下方“首次访问横幅”。

- 必要 Cookie 始终启用，不可关闭。
- 个性化、分析、营销三项可单独修改，支持英文、日文、韩文。
- 每次打开从 Shopify `currentVisitorConsent()` 读取已保存选择。未作选择的类别默认勾选，显式退出的类别不勾选。实际处理权限还受 Shopify 地区规则约束。
- 关闭、Escape 或点击遮罩会丢弃草稿，不提交授权。每次重开重新读取保存值。
- 点击弹窗内的 Privacy Policy 会先关闭弹窗，再按当前语言跳转隐私政策页；已在隐私政策页时点击会关闭弹窗、聚焦正文并回到页顶。未保存的选择不会提交。此行为同时适用于手机和桌面端。
- 保存时调用 Shopify `setTrackingConsent()`，携带 public Storefront token、checkout/root domain 和 `headlessStorefront: true`。仅提交这三个类别，不覆盖独立的 sale-of-data 选择。
- Shopify 确认保存后关闭面板并重新读取处理权限。现有 `visitorConsentCollected` 订阅和分析事件的授权判断继续生效。
- 打开失败显示页脚错误；保存失败保留草稿并允许重试。保存等待超过 10 秒会显示等待提示；旧请求结束前不会发出另一笔保存，重新打开时以 Shopify 返回值为准。

同意记录由 Shopify SDK 管理。部署环境配置及写入方式见 [Google Tag Manager consent configuration](analytics/google-tag-manager-consent.md) 和 [Shopify Customer Privacy API](https://shopify.dev/docs/api/customer-privacy)。


## 首次访问横幅（2026-09-20）

本站使用一套自定义 Cookie 横幅和现有偏好面板，SDK 改为官方独立 Customer Privacy API：
`https://cdn.shopify.com/shopifycloud/consent-tracking-api/v0.1/consent-tracking-api.js`。
前端不再加载 Shopify 原生横幅脚本，也不根据原生 DOM 显隐，因此后台横幅的地区显示配置不会阻止本站入口出现。

- 全地区：客户端初始化后，读取 `currentVisitorConsent()`。三个可选类别中没有任何 `yes/no` 时显示横幅。
- 接受、全部拒绝、自定义保存都算已选择。已选择访客刷新/换页不重复弹出。
- 清除本站 Cookie 后刷新或重新访问，SDK 返回空选择，横幅再次出现。仅关闭标签页、只清缓存或删除无关 Cookie 不等于清除同意记录。
- 不创建另一份 localStorage 或自定义 Cookie 同意标记；Shopify 是唯一持久化来源。
- 首次进入提供 Accept all、Opt out of optional cookies、Customize settings。必要 Cookie 始终保留。全部接受或退出仅保存个性化、分析、营销三项，sale-of-data 与 GPC 独立生效。
- 初始化期间不闪现横幅；SDK 加载失败时仍显示入口，用户打开设置或保存会重试。不会在后台加载时自动调用 `setTrackingConsent()`。
- 点击自定义打开现有弹窗并暂时隐藏横幅。未保存即关闭会恢复横幅，成功保存才收起。保存失败时保留界面和错误提示，按钮在操作完成前禁用。
- 英文、日文、韩文；横幅传送到 body，固定底部、非模态，不锁滚动，兼容手机安全区。
- 自动订阅促销弹窗等待访客完成 Cookie 选择后再启动 8 秒计时，首次访问不会遮挡同意入口。接受和拒绝都允许后续促销界面按原规则出现，邮件订阅不代表追踪授权。
- 保存超时不表示 SDK 已停止写入；旧请求未实际结束前拒绝重叠保存并显示等待提示，避免迟到的接受覆盖后来成功保存的拒绝。真实网络失败结束后可立即重试。

### 统计与结账

可选 Cookie 采用 opt-out 策略。Shopify 初始化并允许分析或营销后，该类别可以在访客作出选择前启用。`visitorConsentCollected` 通知分析运行时和 Google transport 更新权限，显式退出会立即使对应类别失效。

正式站读取到的配置是 storefront `ozero.com`、checkout `shop.ozero.com`，同根域具备共享同意 Cookie 的条件。本机 `.env.development` 使用 `checkout.shop.ozero.com`；本次不修改环境文件。实际部署需使用真实 checkout host，不能凭空增加 checkout 前缀。独立前端不加载原生横幅即可避免双横幅，不应为本地 UI 修复直接删除后台 checkout 的隐私配置。

本地验收域与正式域不同，不能证明正式 checkout 已收到同意。上线后需在真实域先选择，再进入已有购物流程确认 checkout 读取状态；本次不创建订单、不支付。

### 新增回归范围

- 未选择 / 全拒绝 / 全接受 / 混合 / 部分选择 / 仅 GPC。
- SDK 不带原生横幅，启动无授权写入；初始化失败、并发、超时、卸载。
- 首访自动显示、已选择不闪现、接受/拒绝成功后隐藏、自定义取消/保存、失败重试、同意事件同步、清除后重新挂载。
- 浏览器额外检查真实 SDK 持久化、清除 Cookie 后刷新、手机布局和键盘焦点。

## Opt-out 默认同意（2026-12-01）

- **实际权限**。SDK 就绪后，分析与营销分别按 `consent.xxx !== 'no' && api.xxxAllowed()` 判断。地区限制或显式 `no` 都会阻止对应处理。出售数据权限为 `saleOfDataAllowed() && !GPC`，客户端以 `navigator.globalPrivacyControl === true` 作为兜底，GPC 只影响出售数据权限。初始化期间权限保持未就绪，启动时无需写入同意记录。
- **弹窗回显**。三项可选偏好在 `''` 或 `yes` 时勾选，在 `no` 时取消勾选。勾选状态表示保存时将提交的偏好，实际处理仍受 Shopify 地区权限约束。关闭会丢弃草稿，保存时三项一并提交。
- **外部部分写入**。外部 Shopify 同意入口只写入部分选项时，只要三个可选类别中有一个显式 `yes` 或 `no`，本站就视为已作选择并停止显示首访横幅。未写入的类别仍按 opt-out 默认值回显，实际权限按对应的 Shopify `Allowed` 方法判断。仅有 sale-of-data 写入或 GPC 信号时，首访横幅仍会显示。
- **退出清理**。SDK 确认分析权限为拒绝后，本站会让 host-only 和有效共享根域上的 `_shopify_y`、`_shopify_s` 立即过期，Shopify 原生分析开关关闭时也会清理。HTTP 无法清除在 HTTPS 设置的 Secure Cookie。GA4 的 `_ga*` 由 Google Consent Mode 管理，本站通过 GTM 同步拒绝状态。
- **P0-A，EU 首访的 SDK 地区判定**。无头站首访可能缺少 `_tracking_consent` 和 `Server-Timing: _cmp`，Shopify SDK 在要求事先同意的 EU 地区也可能返回 `Allowed=true`。此时本站会按 SDK 返回值启用对应处理。模拟 `Allowed=false` 的单测只验证规则本身，真实 EU 首访需要在清除站点数据后核验 SDK 状态、响应头、请求和 Cookie。
- **P1，GDPR 预勾选风险**。需要事先取得有效同意的地区，预勾选及直接保存全选可能不满足主动同意要求。应结合真实地区行为核验上线条件。

### 本次验证

- Cookie 专项单测 4 个文件、82 项通过，完整单测 312 个文件、2,123 项通过。`pnpm typecheck` 和 8 个修改或新增的 TypeScript 文件 ESLint 检查通过。
- 三语目录校验通过，每种语言仅变更指定的三个值。全仓 `pnpm i18n:check` 退出码为 1，报告私有 ARAMCO 页面和 `VipShell.vue` 的 36 处静态文案，诊断与 `HEAD` 基线逐条一致。
- `pnpm build:dev` 通过，仅在构建进程中设置 `NUXT_PUBLIC_SITE_URL=https://ozero.com`。`git diff --check` 通过。
- 本次使用单测模拟 Shopify SDK 和 Cookie 写入。真实浏览器中的 EU 首访、GPC、HTTPS Cookie 清理、GTM Consent Mode 及正式 Checkout 同步仍待手动验收。

## 实现位置

- `components/privacy/CookieSettingsButton.vue`：统一入口、偏好弹窗及可访问的表单。
- `components/privacy/CookieConsentBanner.vue`：非模态、响应式的首次访问横幅。
- `composables/useTrackingConsent.ts`：打开、草稿、保存状态与错误反馈。
- `services/analytics/shopify-privacy.client.ts`：读取显式选择、保存及超时控制。
- `services/analytics/shopify-cookies.client.ts`：按分析权限同步或清理归因 Cookie。
- `types/analytics.ts`：`TrackingPreferences` 稳定模型。
- `i18n/locales/{en,ja,ko}/common.json`：本地化文案。

## 回归检查

```sh
pnpm test
pnpm i18n:check
pnpm typecheck
pnpm build:dev
```

针对性测试覆盖 `shopify-preferences.test.ts`、`shopify-privacy.test.ts`、`shopify-cookies.test.ts` 和 `CookieSettingsButton.test.ts`，包括地区权限、GPC、退出后的归因 Cookie 清理、草稿关闭与保存、失败重试、超时及卸载后回调。

手动验收：

1. 在首页和另一页面点击页脚入口，确认展示面板。
2. 修改选项后关闭，再次打开，确认恢复已保存选项。
3. 修改并保存，再次打开及刷新后确认 Shopify 仍返回保存值。
4. 保存失败时保留面板和草稿；成功后关闭。
5. 检查英文、日文、韩文，以及手机宽度、键盘焦点、Escape 关闭。
6. 手机和桌面端均从其他页面打开面板并点击 Privacy Policy，确认跳转后无残留弹窗或滚动锁；在隐私政策页底部重开并点击同一链接应关闭且回到页顶，随后仍可再次打开 Cookie 设置。

## 先前页脚设置验证记录

- `pnpm test`：266 个文件、1756 个测试通过。最终模板修正后再次运行 Cookie 专项测试，3 个文件、35 个测试通过。
- `pnpm i18n:check`：通过。
- 修改文件 ESLint：通过。
- `pnpm typecheck`：通过。
- 浏览器：真实 Shopify SDK，在无原生横幅的情况下打开成功；保存个性化选项后重新打开及刷新均回显已保存值；Escape 关闭并恢复页脚焦点。
- 英文首页、日文与韩文 FAQ 页均可打开；390 × 844 手机视口无横向溢出。
- 本地浏览器验收使用 `ozero.localhost:3001`，仅对验证进程设置 storefront root 为 `ozero.localhost`、checkout host 为正式站确认的 `shop.ozero.com`。Cookie 写入本地验证域名；此检查不证明正式 checkout 的跨页面授权同步。
- 原样 `pnpm build:dev` 被本机 `.env.development` 的站点地址校验阻止；进程内设置 `NUXT_PUBLIC_SITE_URL=https://ozero.com` 后构建通过。最终模板修正后的构建同样通过（退出码 0）。
- 本机 `pnpm dev` 另有部署脚本路径解析错误，因此浏览器检查使用成功构建后的 Node 预览服务；未修改部署脚本或环境文件。

## Privacy Policy 链接关闭修复

后续发现，Nuxt 页面跳转保留了共用页脚，因此仅导航不会卸载 Cookie 弹窗。已为弹窗内的 Privacy Policy 链接添加显式关闭处理，不依赖路由变化，也不调用保存。回归测试检查链接激活后表单消失、不会提交草稿，以及重开恢复保存值。

验收结果：

- 桌面 1440 × 1000、手机 390 × 844：从首页点击弹窗内的 Privacy Policy 后跳转到 `/policies/privacy`，对话框数量为 0，`body` 恢复可滚动且无 `data-scroll-locked`。
- 两种视口下在隐私政策页重开弹窗，再点击同一链接也会关闭；Cookie 设置仍能重新打开，保存值未改变。
- 新增回归测试先失败（弹窗未关闭），修复后通过。
- 完整测试复跑：266 个测试文件、1757 项通过。首次运行的 `test/unit/server/contact-route.test.ts` 中 `releases the body-read slot after malformed JSON and accepts the next same-IP request` 出现 `fetch failed / bad port`；未修改联系表单代码，复跑完整套件通过。
- 本次修改 ESLint、`pnpm typecheck`、`git diff --check` 和构建通过；构建仍仅在进程内覆盖 `NUXT_PUBLIC_SITE_URL=https://ozero.com`。

## 当前隐私政策页回到页顶

在隐私政策页点击 Cookie 弹窗内的 Privacy Policy 时，路由地址不变；现在通过弹窗的 `closeAutoFocus` 生命周期，在关闭时阻止焦点返回页脚按钮，改为聚焦 `#main-content` 并立即滚动到 `(0, 0)`。普通关闭、Escape 等仍按原行为恢复焦点，不强制滚动。该判断使用当前语言的隐私政策路径，不影响正常跨页面跳转。

新增回归测试覆盖同页链接关闭后的滚动，以及普通关闭保留原行为。

验证结果：手机 390 × 844 从 `scrollY=12848` 回到 `0`，桌面 1440 × 1000 从 `scrollY=6653` 回到 `0`；两者均保持 `/policies/privacy` 地址、对话框数量为 0、焦点落在 `main-content`，且无残留滚动锁。9 项弹窗测试、完整套件 266 个文件 / 1759 项测试、ESLint、类型检查、构建和差异格式检查均通过。本地 3001 预览已更新。

## 首次访问横幅最终验收（2026-09-20）

- 完整单测：267 个测试文件、1830 项测试通过；包含 SDK 保存超时后禁止重叠写入、Cookie 选择前禁止自动订阅弹窗的回归测试。
- `pnpm typecheck`、`pnpm i18n:check`、修改文件 ESLint 和 `git diff --check` 通过。
- 最终 `pnpm build:dev` 通过（退出码 0）；仅在构建进程覆盖 `NUXT_PUBLIC_SITE_URL=https://ozero.com`。中间一次构建因本地预览占用原生模块而失败，停止预览后重跑通过，环境文件未修改。
- 隔离本地浏览器使用真实 Shopify CDN SDK 和保存请求：首访显示；全部拒绝后刷新保留 no/no/no 且不再显示；自定义保存 preferences=yes、analytics/marketing=no 后刷新保留；全部接受后刷新保留 yes/yes/yes 且不再显示。
- 仅清除本地测试域 Cookie、保留 localStorage 后刷新，Shopify 返回空选择，横幅重新出现。应用没有第二份同意标记阻止弹出。
- 最终构建中，清除测试域同意与订阅弹窗状态后停留超过 38 秒：Cookie 横幅可见、对话框数量为 0，自动订阅弹窗不会覆盖首次选择。
- 英、日、韩文页面与 390 × 844 手机视口无横向溢出；按钮至少 44px。真实 Chrome 中 Customize → Escape 恢复横幅与 Customize 按钮焦点。
- 独立审查指出的迟到 SDK 保存覆盖问题已修复并回归通过；焦点恢复疑虑经真实浏览器检查未复现。
- 本地预览使用 `http://ozero.localhost:3001`，Shopify storefront root 仅在该进程中设为 `ozero.localhost`。正式站尚未部署，正式 checkout 同意同步仍需上线后验证。
