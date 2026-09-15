# 首页信任信息显隐

首页主视觉下方的 `TrustBar` 信任信息栏暂时隐藏，所有语言版本共用此调整。首页不再渲染该组件，因此不会留下该栏的边框或占位空间。

`components/sections/TrustBar.vue` 及 `useHomePage()` 提供的 `trustItems` 数据均保留。

## 恢复方式

在 `app/pages/index.vue` 中：

1. 将主视觉下方的隐藏说明注释替换为 `<TrustBar :items="trustItems" />`。
2. 在 `useHomePage()` 的解构结果中重新加入 `trustItems`。

## 验证方式

运行 `pnpm build:dev` 检查构建；打开各语言首页，确认主视觉与畅销商品区之间不再显示信任信息栏。
