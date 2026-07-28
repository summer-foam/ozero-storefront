# 顶栏主导航布局

`components/layout/AppHeader.vue` 使用响应式布局保证主导航相对顶栏容器居中：

- 小于 `md` 时继续使用 `flex` 与 `justify-between`，保持移动端 Logo 和操作按钮布局。
- `md` 及以上切换为 `1fr auto 1fr` 三栏 Grid：Logo、主导航和右侧操作区依次占据三栏。
- 两侧 `1fr` 轨道始终等宽，因此中间 `auto` 轨道中的主导航与容器几何中心重合，不受两侧内容宽度差异影响。
- 右侧操作区使用 `md:justify-self-end` 贴齐第三栏右侧。

维护顶栏时应保留三个直属子元素的顺序；增减右侧按钮不会改变主导航中心，但需要确认 `md` 宽度下三栏仍有足够空间。

## 验证

```bash
pnpm test test/unit/components/layout/AppHeader.test.ts
pnpm test
pnpm build:dev
```
