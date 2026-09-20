# Mailu and marketing-mail deployment plan

**Goal:** Deploy admin@ozero.com and support@ozero.com on Mailu, and migrate Plunk to marketmail.ozero.com / marketmail-api.ozero.com.

**Architecture:** Dedicated Mailu Compose project on the existing 138.197.105.78 host. Web access through existing OpenResty; SMTP/IMAP on mx.ozero.com with public TLS. Outbound delivery through existing Sydney SES on STARTTLS port 2587. Existing Plunk data and store remain in place.

**Authorization:** User approved this architecture and issued `begin`. Medium guidance. Preserve existing uncommitted work. No commits or unrelated application changes are needed.

## Execution and rollback

- [x] Record Docker, DNS, SES/SNS and proxy state; protect server backups with mode 0700. Record current storefront release immediately before any update.
- [x] Add marketmail DNS, proxy and exact-host WAF allowances matching existing Plunk behavior. Change only Plunk dashboard/API domains, retain old API compatibility, check health and assets. Update SNS subscription after new endpoint responds. Update store runtime endpoint without changing application code.
- [x] Install pinned Mailu core images, Roundcube and Rspamd in isolated networks. Keep web port loopback-only. Publish 25/465/587/993 on the server IPv4. Use an authenticated SES relay, never an unauthenticated trusted network relay.
- [x] Issue public certificates with automatic renewal. Create admin/support with random protected passwords, postmaster/abuse aliases, quotas, and no catch-all. Add mx A (DNS only), root MX, and separate Mailu DKIM. Preserve SES DKIM and notify MAIL FROM records.
- [x] Validate public HTTPS, SMTP/IMAP TLS, authenticated SMTP, local mailbox delivery, external relay rejection, health and resource consumption. External test sends require a named authorized recipient; do not send unsolicited mail.
- [x] Set daily backup timer with gzip integrity validation, SQLite consistency and retention; validate archive restoration in a temporary isolated location. Local backup is not offsite disaster recovery.
- [x] Update deployment assets, focused tests, docs/mailu-deployment.md, Plunk docs and README. Record any unverified limitations precisely.

Rollback: restore saved Plunk/private store/proxy configuration and DNS records, validate nginx config before reload, restore prior SNS subscription if changed; stop only the Mailu project without removing data. Never delete existing volumes or modify unrelated Cloudflare rules.
