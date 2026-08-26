# 认证页面过渡动画

登录、注册与忘记密码页面共用 `app/layouts/auth.vue` 中的持久化 `AuthShell`。认证路由之间切换时，双栏框架、背景图和返回按钮不会重新挂载；只有左侧品牌文案与右侧表单内容发生过渡。共享返回按钮始终导航到商城首页 `/`，不读取浏览器历史栈。

## 适用范围

- `/login`
- `/register`
- `/forgot-password`

动画只发生在以上页面之间。进入认证区域时，认证布局首次挂载；离开认证区域时，认证布局整体卸载，因此不会把认证动效扩散到商城页面。

## 实现结构

- `app/layouts/auth.vue` 根据当前 `route.path` 提供品牌文案，并将页面表单放入共享 `AuthShell`。
- `components/auth/AuthShell.vue` 以 `pageKey` 分别驱动 `auth-hero` 与 `auth-form` 两个 Vue `Transition`。
- `components/auth/AuthShell.vue` 的返回动作固定调用 `router.push('/')`，即使用户先在认证页面之间切换，也不会退回另一个认证页面。
- `app/pages/login.vue`、`register.vue`、`forgot-password.vue` 只保留页面表单、SEO 和各自业务逻辑。

退出阶段使用 160–180ms 的加速曲线，进入阶段使用 320–360ms 的柔和减速曲线，总切换节奏约 540ms。动效只修改 `transform`、`opacity` 与 `filter`，避免通过宽高或间距变化触发布局重排。

## 无障碍与响应式

- `prefers-reduced-motion: reduce` 下移除位移和模糊，并把过渡压缩为 1ms。
- `AuthShell` 保留 `main-content` 焦点入口；返回按钮在所有认证页面统一进入首页。
- 桌面端保持双栏布局；移动端继续优先显示表单，品牌图文位于其后。
- 路由 query 不参与 `pageKey`，仅改变 `redirect` 参数时不会重复播放页面动画。

## 验证

自动化测试会挂载真实 Nuxt 应用，在登录、注册和忘记密码路由之间导航，并确认：

- 始终只有一个 `AuthShell`；
- 认证外壳 DOM 节点在内部路由切换时保持不变；
- 三个页面的品牌文案与表单正确替换。
- 认证历史栈中存在其他认证页面时，点击返回仍进入首页 `/`。

```bash
pnpm test -- test/unit/pages/auth-transitions.test.ts
pnpm typecheck
pnpm test
pnpm build:dev
```

浏览器回归还应覆盖 375px 手机、横屏手机和桌面宽度，并在系统减少动态效果模式下确认动画降级。
