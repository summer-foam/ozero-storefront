# 页脚 Cookie 设置

## 问题与修复

2026-09-20 在 `https://ozero.com/` 复现：点击页脚 Cookie settings 后没有偏好面板，也没有错误提示。浏览器请求成功，Shopify 的 `consentManagement.banner.enabled` 对该次访问返回 `false`。当前 `storefront-banner.js` 的偏好面板通过横幅节点插入 DOM；横幅节点不存在时，`showPreferences()` 可以正常返回却不显示面板。

页脚现在通过项目的 `UModal` 显示独立偏好面板，不依赖 Shopify 横幅是否渲染。自动横幅仍使用原有 Shopify 配置。

- 必要 Cookie 始终启用，不可关闭。
- 个性化、分析、营销三项可单独修改，支持英文、日文、韩文。
- 每次打开从 Shopify `currentVisitorConsent()` 读取已保存选择；未作选择的类别默认不勾选。处理权限的 `Allowed` 方法可能受地区影响，不能当成用户明确选择。
- 关闭、Escape 或点击遮罩会丢弃草稿，不提交授权。每次重开重新读取保存值。
- 点击弹窗内的 Privacy Policy 会先关闭弹窗，再按当前语言跳转隐私政策页；已在隐私政策页时点击会关闭弹窗、聚焦正文并回到页顶。未保存的选择不会提交。此行为同时适用于手机和桌面端。
- 保存时调用 Shopify `setTrackingConsent()`，携带 public Storefront token、checkout/root domain 和 `headlessStorefront: true`。仅提交这三个类别，不覆盖独立的 sale-of-data 选择。
- Shopify 确认保存后关闭面板并重新读取处理权限。现有 `visitorConsentCollected` 订阅和分析事件的授权判断继续生效。
- 打开失败显示页脚错误；保存失败保留草稿并允许重试。保存等待超过 10 秒会显示错误，迟到的 SDK 请求仍可能完成，重新打开时以 Shopify 返回值为准。

API 用法参考 [Shopify Customer Privacy API](https://shopify.dev/docs/api/customer-privacy)。部署环境配置见 [Google Tag Manager consent configuration](analytics/google-tag-manager-consent.md)。不直接读写 Shopify Cookie，也不新增另一套授权存储。

## 实现位置

- `components/privacy/CookieSettingsButton.vue`：页脚按钮、偏好弹窗及可访问的表单。
- `composables/useTrackingConsent.ts`：打开、草稿、保存状态与错误反馈。
- `services/analytics/shopify-privacy.client.ts`：读取显式选择、保存及超时控制。
- `types/analytics.ts`：`TrackingPreferences` 稳定模型。
- `i18n/locales/{en,ja,ko}/common.json`：本地化文案。

## 回归检查

```sh
pnpm test
pnpm i18n:check
pnpm typecheck
pnpm build:dev
```

针对性测试：`test/unit/analytics/shopify-preferences.test.ts`、`test/unit/analytics/shopify-privacy.test.ts` 和 `test/unit/components/privacy/CookieSettingsButton.test.ts`。覆盖无横幅时打开、已保存值与地区权限的区别、未保存草稿隔离、保存配置、失败重试、超时和卸载后回调。

手动验收：

1. 在首页和另一页面点击页脚入口，确认展示面板。
2. 修改选项后关闭，再次打开，确认恢复已保存选项。
3. 修改并保存，再次打开及刷新后确认 Shopify 仍返回保存值。
4. 保存失败时保留面板和草稿；成功后关闭。
5. 检查英文、日文、韩文，以及手机宽度、键盘焦点、Escape 关闭。
6. 手机和桌面端均从其他页面打开面板并点击 Privacy Policy，确认跳转后无残留弹窗或滚动锁；在隐私政策页底部重开并点击同一链接应关闭且回到页顶，随后仍可再次打开 Cookie 设置。

## 本次验证记录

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
