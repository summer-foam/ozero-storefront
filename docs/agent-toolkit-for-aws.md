# Agent Toolkit for AWS 配置

本项目的 Codex 已按 AWS 官方 Agent Toolkit 安装说明完成配置。

## 当前配置

| 项目 | 值 |
|---|---|
| AWS Experience | 全新 AWS Experience |
| AWS CLI profile | `BML-Ozero` |
| 项目区域 | `ap-southeast-2` |
| Agent Toolkit 服务区域 | `us-east-1` |
| 目标 AI 工具 | Codex |
| AWS CLI | `2.36.46` |
| uv | `0.12.15` |

AWS CLI profile 的默认区域保存在用户级 AWS 配置中。Agent Toolkit 服务目前固定在 `us-east-1`；这不改变项目资源必须创建在 `ap-southeast-2` 的限制。

Codex 的全局 MCP 配置包含 `aws-mcp`，通过 `uvx` 启动：

```text
mcp-proxy-for-aws@latest
https://aws-mcp.us-east-1.api.aws/mcp
--metadata INSTALL_SOURCE=aws-cli
```

MCP 环境变量 `AWS_MCP_PROXY_PROFILES` 设为 `BML-Ozero`。AWS 默认技能安装在 `%USERPROFILE%\.agents\skills`。Claude Code 和 Cursor 未保留本次 Agent Toolkit 安装的技能或 MCP 配置。

## 登录与续期

登录凭证有效 12 小时。在 90 天内，可通过以下命令续期，通常不需要再次在浏览器认证：

```powershell
aws login --region ap-southeast-2 --profile BML-Ozero
```

验证当前身份：

```powershell
aws sts get-caller-identity --profile BML-Ozero
```

如果以后需要增加另一个 AWS profile，先运行 `aws login --profile <name>`，再把 profile 名称加入 Codex `aws-mcp` 的 `AWS_MCP_PROXY_PROFILES` 空格分隔列表，并重启 Codex。

## 验证命令

查看 Codex MCP 配置：

```powershell
codex mcp get aws-mcp
```

确认远程技能目录可访问：

```powershell
aws agent-toolkit list-available-skills --region us-east-1 --profile BML-Ozero
```

本次安装已验证 STS 身份、`aws-mcp` 配置、`uvx` PATH 和远程技能目录。

## Windows 安装说明

AWS CLI `2.36.46` 在非英文 Windows 上仍可能因 GBK 解码失败而无法读取 UTF-8 客户端配置。此外，Agent Toolkit 向导可能无法从子进程解析 npm shim 形式的 `codex` 命令。本次配置使用 Codex 自带可执行文件执行 AWS CLI 源码所定义的等价 `codex mcp add` 命令，从而只配置 Codex。

如需重新安装技能，可运行交互式向导并只勾选 Codex：

```powershell
aws configure agent-toolkit --region us-east-1 --profile BML-Ozero
```

不要使用 `--yes`，因为它会自动选择检测到的所有 AI 工具。

## 新会话

配置变更需要重启 Codex 才会载入。新会话会自动发现 AWS 技能和 `aws-mcp` 工具。

官方安装说明：<https://github.com/aws/agent-toolkit-for-aws/blob/main/setup-instructions/setup.md>
