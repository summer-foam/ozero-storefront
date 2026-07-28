# 顶栏搜索入口

`components/layout/AppHeader.vue` 按响应式布局提供不同的搜索入口：

- 桌面端（`md` 及以上）显示搜索输入框，不再重复显示独立的放大镜搜索按钮。
- 移动端（小于 `md`）没有搜索输入框，因此保留放大镜按钮；点击后继续通过 `ui.openSearch()` 打开 `SearchModal`。
- 账户、购物车、购物车数量标记和透明 Hero 顶栏样式不受此差异影响。

维护顶栏动作时，应同步检查 `desktopActions` 与 `mobileActions`，避免重新引入重复入口或移除移动端唯一的搜索入口。

## 验证

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
pnpm test
pnpm build:dev
```
