# Cloudflare agent setup

Configured on 2026-09-16 using the [official Cloudflare agent setup instructions](https://developers.cloudflare.com/agent-setup/prompt.md).

## Local installation

This setup configures Codex on the developer machine. It does not deploy the Nuxt storefront or change its hosting configuration.

- Skills: `C:\Users\Ryo\.codex\skills`
- MCP configuration: `C:\Users\Ryo\.codex\config.toml`
- Restart Codex to load the new MCP servers.

Installed all 14 skills from [cloudflare/skills](https://github.com/cloudflare/skills): `agents-sdk`, `cloudflare-email-service`, `cloudflare-one-migrations`, `cloudflare-one`, `cloudflare`, `durable-objects`, `nextjs-on-cloudflare`, `sandbox-migrate-to-next`, `sandbox-next`, `sandbox-stable`, `turnstile-spin`, `web-perf`, `workers-best-practices`, and `wrangler`.

The official `npx -y skills add cloudflare/skills --skill '*' --yes --global` command failed while cloning GitHub because the connection was reset. Codex's bundled skill installer successfully installed the same upstream skills using its direct-download method. These skills are installed in Codex's skills directory rather than managed by the `skills` CLI.

## MCP servers

| Name | URL | Authentication |
| --- | --- | --- |
| `cloudflare` | https://mcp.cloudflare.com/mcp | OAuth |
| `cloudflare-docs` | https://docs.mcp.cloudflare.com/mcp | Public; none required |
| `cloudflare-bindings` | https://bindings.mcp.cloudflare.com/mcp | OAuth |
| `cloudflare-builds` | https://builds.mcp.cloudflare.com/mcp | OAuth |
| `cloudflare-observability` | https://observability.mcp.cloudflare.com/mcp | OAuth |

All five servers are enabled. Check authentication from the normal user environment with `codex mcp list`. If an authenticated server reports `Not logged in`, run `codex mcp login <name>` and complete the browser authorization. Keep OAuth credentials in Codex's credential storage, outside the repository.

## Verification

Confirmed that all 14 installed directories contain `SKILL.md` and that the global Codex configuration contains the five expected server URLs. The normal user CLI lists all five servers as enabled and all four private servers as authenticated with OAuth. The documentation server needs no authentication. A sandboxed CLI invocation can report a different configuration; use the normal user environment for this check.

No application code or dependencies changed, so application builds and unit tests were not run for this tooling setup.
