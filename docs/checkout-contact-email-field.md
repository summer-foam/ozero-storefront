# Checkout 联系邮箱 Nuxt UI 表单字段

## 目标

修复 `components/checkout/CheckoutContactForm.vue` 的 `Form label must have an associated control` 无障碍检查错误，并仅将联系邮箱迁移到 Nuxt UI 表单组件。

## 实现

- 邮箱字段使用 `UFormField` 提供可见标签和错误信息，内部使用 `UInput`。
- `UFormField` 注入的 ID 会同时用于邮箱标签的 `for` 和输入框的 `id`。
- 邮箱错误由 `UFormField` 输出，并通过 `aria-invalid`、`aria-describedby` 与输入框关联。
- 保留 `contact.email` 双向绑定、`autocomplete="email"` 和按 Tab 接受邮箱域名补全的行为。
- 保留原生营销订阅复选框，只为标签和控件增加匹配的 `for="checkout-accepts-marketing"` 与 `id="checkout-accepts-marketing"`。
- 不修改 checkout 状态、提交逻辑、校验工具或其他结账字段。

## 样式

邮箱输入框继续保持全宽、48px 高和直角边框。样式通过当前字段的 `UInput.ui.base` 局部配置完成，不修改 Nuxt UI 全局主题。

## 回归测试

`test/unit/components/checkout/CheckoutContactForm.test.ts` 覆盖：

- 邮箱标签与 Nuxt UI 输入框的显式关联。
- 原生营销订阅标签与复选框的显式关联。
- 邮箱错误信息通过 `aria-describedby` 与输入框连接。

验证命令：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build:dev
```
