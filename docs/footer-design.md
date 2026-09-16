# 炭灰色页脚

## 布局

2026-09-16：参考 Vuori 页脚的留白、订阅区和分组导航，将 OZERO 页脚改为炭灰背景。保留 OZERO Logo、MiSans 字体和后台菜单内容。

- 背景 `#252525`，主文字 `#f5f5f5`，正文与链接 `#c3c3c3`，分隔线 `#494949`。这些是本项目的设计值，并非 Vuori 原站测量值。
- 大于 900px：左侧为邮件订阅，右侧为三列导航；更多后台分组自动换行。
- 900px 及以下：订阅区在上，导航为默认收起、可同时展开多组的菜单。使用原生按钮、`aria-expanded` 和 `aria-controls`；收起的链接不进入键盘焦点顺序。
- 最底部显示版权、隐私政策、条款和原有 Cookie 设置。内部链接继续使用 `useLocalePath()`；外部菜单链接保留新窗口和 `noopener noreferrer`。
- Cookie 设置按钮默认不显示下划线，鼠标悬停时显示，保留键盘焦点提示。
- 使用现有后台菜单，不增加未配置的社交账号或 Vuori 专属服务链接。

## 订阅行为

`AppFooter.vue` 通过 `useNewsletterSubscription()` 复用现有 `/api/shopify/newsletter` 接口，不直接调用 API，不修改服务端逻辑。具体配置见 [Shopify Newsletter](shopify-newsletter.md)。

- 邮箱为空（包括清空或仅输入空格）时不显示错误提示；非空且格式无效时，失焦后显示格式提示。两种情况均禁用提交，禁用按钮使用普通光标，不显示禁止图标；提交前去掉首尾空格。
- 邮箱输入框聚焦时不显示矩形外框，仅将下划线变亮；错误状态保留红色下划线。按钮与链接仍保留键盘焦点框。
- 请求期间禁用输入和按钮，并防止重复提交。
- 只有接口成功才显示成功状态并发出 `subscribed` 事件；默认布局调用现有 `markSubscribed()`，抑制后续自动订阅弹窗。
- 请求失败保留邮箱，显示可重试的错误提示。
- 表单明确说明营销邮件同意、可退订，并链接隐私政策。成功状态仅代表接口返回成功，不表示邮件已经送达。
- 文案维护在 `i18n/locales/{en,ja,ko}/common.json` 的 `common.footer.newsletter` 中。

## 验证

组件回归测试：`test/unit/components/layout/AppFooter.test.ts`，覆盖无效邮箱、防重复请求、成功确认、失败重试及独立折叠。现有 `SiteChromeComponents.test.ts` 继续覆盖后台菜单渲染。

```bash
pnpm test
pnpm i18n:check
pnpm build:dev
```

浏览器验收检查 1440px 桌面、390px 手机及 900/901px 布局切换，订阅成功/失败用本地拦截响应验证，不创建真实订阅。

### 本次验证记录

- 全量测试：245 个文件、1445 项通过；新增页脚交互测试 4 项。
- `pnpm build:dev`、`pnpm typecheck`、变更文件 ESLint、`pnpm i18n:check` 通过。
- Playwright CLI 对本地构建页面执行 31 项检查通过：1440px 桌面，901/900/768/390/320px 响应式布局，键盘及多组折叠，无横向溢出，订阅校验/失败重试/成功，以及日文、韩文文案和政策链接。
- 订阅请求全部拦截，仅验证前端与现有接口的请求契约，未验证真实邮件投递。页面采用本地内容预览数据，菜单标题由数据源提供。
- 本地截图位于 `test-results/footer/desktop.png`、`mobile.png`、`mobile-ja.png`、`mobile-ko.png`（该目录不入库）。
