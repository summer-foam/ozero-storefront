# First-visit Cookie Banner Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement task-by-task.

**Goal:** 全球访客首次访问或清除本站 Cookie 后显示一个横幅；保存接受、拒绝或自定义后不重复提示。

**Architecture:** 加载官方独立 Customer Privacy API，移除原生横幅依赖。Shopify 是唯一授权持久化来源，扩展现有 controller/composable，复用页脚偏好弹窗。

**Tech Stack:** Nuxt 4 / Vue 3 / Nuxt UI 4 / Shopify Customer Privacy API / Vitest。

**Spec:** 本次用户确认的自定义横幅方案；原有行为见 docs/cookie-settings.md。

## Global Constraints

- 所有地区；英、日、韩文；不新增依赖。
- 组件通过 composable 调用服务，不直接调用 Shopify。
- 不直接读写 Shopify Cookie，不新增 localStorage 同意标记。
- 只有用户操作才保存同意；必要 Cookie 始终保留。
- 分析/营销必须同时满足显式 yes 和 Shopify Allowed；独立保留 sale-of-data/GPC 限制。
- 一套 UI，保留页脚编辑与隐私政策跳转。
- 当前 shopify-headless 分支实施，保留差异供审阅，不提交、推送或部署。

## Review Focus

- 未选择与全部拒绝不可混淆；单独 GPC 不代表 Cookie 已选择。
- SDK/保存失败时可重试，不能错误授权。
- 并发初始化、超时及卸载后的迟到回调。
- 关闭草稿/政策跳转不保存；成功才隐藏。
- SSR、手机安全区、多语言、焦点和 checkout 域名同步。

### Task 1: 独立 SDK 与显式选择

**Files:** services/analytics/shopify-privacy.client.ts; app/plugins/customer-privacy.client.ts; test/unit/analytics/shopify-privacy.test.ts; test/unit/analytics/shopify-preferences.test.ts; scripts/analytics-browser-check.py

**Interfaces:** 新增 hasConsent(): boolean | null；null 未就绪，false 无选择，true 任一可选类别为 yes/no。保留 getPreferences/savePreferences/subscribe，移除原生横幅专用接口及 locale 参数。

- [x] 先添加测试，验证首次 false、拒绝 true、清除后 false、单独 sale_of_data=no 仍 false，以及全球显式同意门控。

```ts
api.currentVisitorConsent.mockReturnValue({ analytics: '', marketing: '', preferences: '', sale_of_data: 'no' })
await controller.initialize()
expect(controller.hasConsent()).toBe(false)
expect(controller.getPermissions().analytics).toBe(false)
```

- [x] 切换官方 consent-tracking-api/v0.1/consent-tracking-api.js，启动不写同意；保留超时、重试、卸载保护。
- [x] 从三个可选类别 yes/no 判断已选择；analytics/marketing 以 consent.xxx === 'yes' && api.xxxAllowed() 判定。
- [x] 调整原生横幅生命周期测试到脚本生命周期；保留域名校验、保存错误与超时用例。
- [x] 运行隐私专项测试，预期全通过；更新浏览器诊断脚本的 SDK 路径及模拟数据。

### Task 2: 横幅与设置联动

**Files:** composables/useTrackingConsent.ts; components/privacy/CookieConsentBanner.vue (new); components/privacy/CookieSettingsButton.vue; test/unit/components/privacy/CookieSettingsButton.test.ts; i18n/locales/{en,ja,ko}/common.json

**Interfaces:** composable 提供 bannerVisible、acceptAll、rejectAll；横幅只接收 busy/error 并发出 accept/reject/customize；与原弹窗共用保存状态。

- [x] 添加失败 UI 测试：首次显示、已有选择隐藏、接受/拒绝参数、取消草稿、保存失败重试、SDK 异常恢复、外部同意事件、清除后重新挂载。

```ts
privacy.hasConsent.mockReturnValue(false)
const wrapper = mountButton()
await flushPromises()
expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(true)
await wrapper.get('[data-test="cookie-reject"]').trigger('click')
await flushPromises()
expect(privacy.savePreferences).toHaveBeenLastCalledWith({ analytics: false, marketing: false, preferences: false })
expect(wrapper.find('[data-test="cookie-banner"]').exists()).toBe(false)
```

- [x] 挂载后初始化并订阅变更，已保存访客不闪现横幅；不可用时显示可重试入口。
- [x] 统一保存流程，忙碌时禁用操作，失败保留状态，成功关闭。
- [x] 新增传送到 body 的固定底部非模态横幅，44px 控件、手机安全区、政策链接；自定义弹窗打开时隐藏横幅，取消恢复。
- [x] 处理自定义关闭后的焦点恢复，保留同政策页回顶行为。
- [x] 加入三语言文案并运行 UI 与 i18n 检查。

### Task 3: 验证与文档

**Files:** docs/cookie-settings.md; docs/analytics/google-tag-manager-consent.md; README.md; this plan (本地历史 docs/privacy-consent-compliance.md 被仓库忽略，仅加过时提示)

- [x] 完整单测、i18n、typecheck、修改文件 ESLint、git diff --check。
- [x] 开发构建；若现有 site URL 校验阻止，仅在验证进程覆盖并记录。
- [x] 本地隔离浏览器使用真实 SDK 验证首次、拒绝后刷新、接受、自定义、清除 Cookie 后刷新、桌面/手机/三语言；若用模拟 SDK 明确区分。
- [x] 验证现有统计授权传递，读取 checkout 域名配置；不创建订单或修改 Shopify 后台。
- [x] 更新文档与 README，标记过时隐私文档，记录实测结果和结账同步验证范围。
- [x] 最终独立审查并修复实质问题。

## Execution log

- 用户明确授权 begin；初始工作区干净。
- 修正此前双横幅兜底方案，采用独立 SDK，避免原生 DOM 依赖。
- 保留当前功能分支，当前任务不提交、不部署。

- Review: pending SDK save race is material; implemented per-controller in-flight exclusion with a distinct localized pending state, regression RED→GREEN.
- Browser finding: newsletter overlays the first-visit prompt after 8 seconds; added explicit-decision gate and restarted promotion timer after consent, regression RED→GREEN.
- Review focus concern: real Chrome Customize→Escape restores cookie-customize focus; no speculative focus rewrite.
- Verification limits: production checkout, Shopify admin changes, GTM tag audit and deployment remain outside local implementation; formal checkout cookie propagation requires production-domain validation.

- Final checks: 267 files / 1830 tests; typecheck, i18n, changed-file ESLint, diff check and process-configured build all passed. Real SDK browser acceptance, rejection, custom preference, reload persistence, cookie-clear reappearance, and newsletter priority verified. See docs/cookie-settings.md for limits and details.
