# Analytics 测试环境清理竞态修复

日期：2026-09-15。

## 故障

GitHub Actions 的 `pnpm test` 显示 240 个文件、1408 项测试通过，但 analytics 插件产生未处理的 `ReferenceError: requestAnimationFrame is not defined`，Vitest 因此以退出码 1 结束，阻止后续构建和部署。

异常发生在 `app/plugins/analytics.client.ts` 的 `finish()`：等待 Vue `nextTick()` 后直接调用全局 `requestAnimationFrame`，随后才检查插件是否已销毁。

Nuxt 的 `onNuxtReady` 会延迟调用该函数；Nuxt 测试环境结束时会移除浏览器全局变量。延迟回调可能在清理之后执行，或在异步等待期间遇到清理。本地原有定向测试未复现 CI 的偶发时序，新增回归测试通过控制浏览器全局变量的可用性验证这两种失败路径。

## 修复行为

- 已销毁的插件直接结束回调。
- `nextTick()` 返回后，再次检查销毁状态和动画帧 API；API 不可用时安全退出，不完成页面统计上下文。
- 动画帧返回后，再次检查销毁状态及 `window` / `document` 是否存在，继续保留导航 ID 校验，防止旧导航覆盖新页面。
- 正常浏览器中仍等待 Vue 更新及下一动画帧，再读取页面标题与更新统计上下文。

## 回归验证

`test/unit/analytics/navigation-plugin.test.ts` 使用实际安装的 analytics 插件，覆盖：

1. 原有的查询参数导航与 hash 导航行为。
2. 动画帧 API 消失后，页面完成钩子正常结束且不更新上下文；API 恢复后，同一页面可以正常完成统计上下文更新。
3. 动画帧已排队、DOM 随后被移除时，回调正常结束且不更新上下文。

两项新增测试在修复前分别因动画帧 API 不可调用、读取已移除的 `document.title` 失败；修复后 analytics 与搜索页定向测试 **14 个文件、75 项通过，退出码 0**。

验证命令：

```bash
pnpm test test/unit/analytics test/unit/pages/search-landing.test.ts
pnpm test
pnpm build:dev
```

验证环境为 Windows / Node 24.18.0，Node 版本与 `.node-version` 一致。

| 检查 | 结果 |
|---|---|
| 完整 `pnpm test` | 240 个文件、1410 项通过；退出码 0，无未处理异常 |
| `pnpm build:dev` | 通过，退出码 0；使用本地 `.env.development`，进程内设置 `NUXT_DISABLE_REMOTE_FONT_PROVIDERS=true` |
| 改动源码与测试的 ESLint | 通过；直接运行本地 `node_modules/eslint/bin/eslint.js` |
| `git diff --check` | 通过 |

构建仍有 localhost 站点 URL、依赖弃用、source map 与 chunk 体积警告，未阻断构建。本记录只描述本地修复与验证，不代表 GitHub Actions 已重新部署成功；CI 仍需在 Linux 上使用示例环境配置重新执行。
