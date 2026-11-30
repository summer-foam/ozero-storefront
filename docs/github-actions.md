# GitHub Actions 质量检查与部署

推送 `shopify-headless` 或手动运行 `Deploy OZERO to 1Panel` 时，工作流按以下顺序执行：

1. `quality` 安装锁定依赖，运行发布脚本测试和完整 Vitest。
2. `build_image` 构建生产 Docker 镜像并以本次 release ID 推送到 GHCR。
3. `smoke_image` 按不可变镜像摘要重新拉取镜像，在隔离网络中验证健康检查和首页 SSR。
4. `deploy` 上传版本清单与发布脚本，由服务器按摘要更新容器。

每个 job 通过 `needs` 串行连接。GitHub 的 **Re-run failed jobs** 会从失败阶段继续；后续阶段使用 `build_image` 输出的原始 release ID、站点 URL 和镜像摘要，不会因重跑 attempt 改变部署目标。工作流保留 `cancel-in-progress: false`，避免新提交在服务器更新期间取消当前发布。

## 性能与日志

- `quality` 不再运行 `pnpm build:dev`。生产镜像中的 `pnpm build` 是唯一构建门禁，避免同一次发布编译两遍 Nuxt。
- `actions/setup-node` 缓存 pnpm store；Vitest 使用 `minimal` reporter、隐藏通过用例的控制台输出，并固定最多 4 个 worker，成功日志只保留汇总。
- Docker 使用 Buildx 的 GitHub Actions cache。Dockerfile 先执行 `pnpm fetch`，仅在 lockfile 或 pnpm 配置变化时重新下载依赖；源代码变化后的安装从离线 store 完成。`ARG RELEASE_ID` 声明在 `pnpm build` 之后，避免仅重跑或 `workflow_dispatch` 时击穿 Nuxt 构建层缓存；生产模式默认关闭 sourcemap（`sourcemap: !isProduction`），降低 Nitro 构建峰值内存占用（后续合并 Sentry 分支后再按需开启并上传后删除）。
- 镜像构建摘要保留耗时、缓存命中和失败信息，关闭体积较大的 build record 上传。容器轮询静默执行，检测到容器提前退出会立即中止，仅在最终失败时输出诊断状态与容器日志。

## 版本与权限

`pnpm/action-setup` 固定为 `v6.1.0` 的提交 SHA，Action 自身使用 Node 24，消除旧版 Action 的 Node 20 弃用提醒。pnpm 安装版本统一从 `package.json#packageManager` 读取：`quality` 由 `pnpm/action-setup` 自动安装，`build_image` 解析同一版本并通过 `PNPM_VERSION` build-arg 传给 Dockerfile（Dockerfile 默认值同步保持一致，并由 `scripts/deploy/package.test.mjs` 回归校对）。

Node 的统一版本入口是 `.node-version`，当前固定为 `24.22.1` LTS；`quality`、`build_image`、`deploy` 均通过 `actions/setup-node` 锁定该版本，workflow 同时将其传给 Dockerfile，使测试、宿主机准备脚本、构建和运行镜像保持一致。Dockerfile 的默认版本同步为 `24.22.1`。`NUXT_DISABLE_REMOTE_FONT_PROVIDERS` 同样通过 build-arg 传入 Dockerfile。

工作流在构建镜像前要求精确的 Node 24 版本且不低于 `24.22.1`，拒绝旧版本和其他主版本。该下限依据 [2026-10-21 官方安全公告](https://nodejs.org/en/blog/vulnerability/october-2026-security-releases)，覆盖本次 Brotli 解码器远程代码执行及 TLS 证书验证绕过等漏洞的修复。后续升级时同步维护 `.node-version` 和 Dockerfile 默认版本；新的安全公告要求更高修复版本时，同时提高 workflow 的最低版本限制。

部署脚本测试 `pnpm test:deploy` 通过 `scripts/deploy/run-python-tests.mjs` 自动选择 `python3`/`python` 并以参数数组调用 `unittest`，避免 Linux runner 缺少 `python` 软链或 shell 提前展开 `*_test.py` 通配符。手动 `workflow_dispatch` 若在非 `shopify-headless` 分支触发，首步 `Enforce deployment branch` 会直接报错退出而非静默跳过。`deploy` 阶段在写入私钥和 `known_hosts` 前去除 `\r` 换行，并对所有必需凭据和版本参数输出明确错误信息。

工作流默认仅有 `contents: read`。`build_image` 单独获得 `packages: write`，`smoke_image` 仅获得 `packages: read`，部署 job 通过 `droplet` Environment 读取 SSH secrets。`SITE_URL` 和 `DEPLOY_PORT` 继续由该 Environment 的 Variables 管理。

## 失败重跑

- 测试失败：重跑 `quality`，通过后才会开始镜像构建。
- 构建失败：重跑 `build_image`；Buildx 会复用已上传的构建缓存。
- smoke 失败：只重跑 `smoke_image`，它会拉取已构建摘要，不重新构建。
- 部署失败：只重跑 `deploy`，它会继续使用已经通过 smoke 的同一镜像摘要。服务器会复用首次尝试保存的环境快照；若前次已完成但回执中断，则只重新确认该版本健康状态。

本地验证仍使用：

```bash
pnpm test:deploy
pnpm test --reporter=minimal --silent=passed-only --maxWorkers=4
pnpm build:dev
```

本地 `build:dev` 用于提交前验证开发配置；它不再是部署 workflow 中的重复步骤。
