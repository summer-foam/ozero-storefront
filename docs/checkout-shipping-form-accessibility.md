# Checkout 收货与配送表单标签关联

## 目标

修复 `components/checkout/CheckoutShippingForm.vue` 中的
`vuejs-accessibility/label-has-for` 错误，让收货地址和配送方式的可见标签都与对应控件显式关联。

## 实现

- 9 个收货地址字段使用稳定、唯一的 `checkout-shipping-*` ID，并通过匹配的 `for`/`id` 关联标签与控件。
- 配送方式 radio 使用 `method.id` 生成 `checkout-shipping-method-*` ID，使循环渲染的每个标签都指向自己的控件。
- 保留原有 `v-model`、字段错误展示、配送方式选择事件和样式。

## 测试

`test/unit/components/checkout/CheckoutShippingForm.test.ts` 覆盖：

- 所有收货地址标签都能通过 `for` 找到对应的 input 或 select。
- 所有动态配送方式标签都能通过 `for` 找到对应的 radio。
- 目标组件与测试文件通过 ESLint 可访问性检查。

