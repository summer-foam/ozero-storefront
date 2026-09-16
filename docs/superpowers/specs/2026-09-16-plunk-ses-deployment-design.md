# Plunk + Amazon SES deployment design

## Goal

Run one self-hosted Plunk instance on the existing OZERO VPS and use Amazon SES in `ap-southeast-2` for transactional and marketing delivery. Start with the verified `ozero.cc` test domain, preserve a clean migration path to the future production domain, and replace Resend only after the platform passes isolated delivery tests.

## Confirmed environment

- VPS: `138.197.105.78`, Ubuntu 24.04.5 LTS, 2 vCPU, 3.8 GiB RAM, 77 GiB disk.
- Existing workloads: `ozero-storefront` and 1Panel 2.3.0 OpenResty.
- OpenResty runs with host networking and owns public ports 80/443.
- Docker 29.8.0 and Docker Compose 5.5.1 are installed.
- No swap is configured; UFW is inactive.
- DNS is hosted by Cloudflare.
- SES region is Sydney (`ap-southeast-2`), `ozero.cc` is verified, and the account remains in the SES sandbox.

## Topology

```text
Cloudflare DNS/TLS
        |
1Panel OpenResty :443
        |-- mail.ozero.cc ----------> 127.0.0.1:18080 (Plunk dashboard)
        |-- mail-api.ozero.cc ------> 127.0.0.1:18080 (Plunk API, Host preserved)
        `-- mail-api.ozero.cc/uploads/ -> 127.0.0.1:19000 (MinIO public bucket path)

Internal backend network:
Plunk <-> PostgreSQL / Redis / MinIO / ntfy
  |
  `-> edge network for loopback-published Plunk/MinIO -> Amazon SES ap-southeast-2
        `-> SNS plunk-ses-events -> https://mail-api.ozero.cc/webhooks/sns
```

The Plunk SMTP listener, PostgreSQL, Redis, MinIO console, and ntfy are not exposed publicly. Storefront integrations call Plunk over HTTPS with a project-scoped secret API key. AWS credentials remain only in the root-owned Plunk environment file on the VPS.

## Domain allocation

- Dashboard: `mail.ozero.cc`
- Public API and SES SNS callback: `mail-api.ozero.cc`
- Required but unpublished Plunk landing host: `mail-www.ozero.cc`
- Required but unpublished Plunk wiki host: `mail-docs.ozero.cc`
- Sender addresses during testing: `notify@ozero.cc` and `news@ozero.cc`
- Custom MAIL FROM prefix: `notify`, reusing the already verified `notify.ozero.cc`; its SES MX/TXT records remain DNS-only.

Cloudflare records for dashboard and API are proxied from initial publication because the existing wildcard certificate is a Cloudflare Origin CA certificate, not a publicly trusted browser certificate. OpenResty trusts `CF-Connecting-IP` only from Cloudflare's published IPv4/IPv6 ranges. SES DKIM, MAIL FROM, SPF, and DMARC records remain DNS-only.

## Deployment and resource policy

- Pin the Plunk image to the reviewed immutable digest `sha256:82784a77c97269a198778e6f5c50a4385356eee36d1b2928c281b9100ae2ec7a`. Plunk publishes its supported self-host image only as `latest`, so deployment records the resolved digest rather than following that moving tag.
- Add a 4 GiB swap file before starting Plunk.
- Bind Plunk HTTP to `127.0.0.1:18080` and MinIO API to `127.0.0.1:19000`.
- Keep all five services on an internal backend network. Attach only the two loopback-published services (Plunk and MinIO) to a second bridge network, because Docker does not activate host port publishing for containers connected exclusively to an internal network.
- Cap Plunk at 1536 MiB, PostgreSQL at 640 MiB, Redis at 192 MiB, MinIO at 384 MiB, and ntfy at 96 MiB.
- Rotate every container log at 10 MiB with three files.
- Persist data under `/srv/plunk/data`; store compose and secrets separately under `/srv/plunk/compose` and `/srv/plunk/secrets`.
- Back up PostgreSQL with `pg_dump` and archive object/application data before every upgrade. A same-disk backup is only a rollback aid; production activation requires an off-host copy.

## SES policy

- Use `ap-southeast-2` consistently for SES, SNS, configuration sets, and Plunk.
- Create `plunk-tracking` with Send, Delivery, Open, Click, Bounce, and Complaint events.
- Create `plunk-no-tracking` with Send, Delivery, Bounce, and Complaint events.
- Create the standard SNS topic `plunk-ses-events` and subscribe the Plunk HTTPS callback.
- Use a dedicated `plunk-ses` IAM user with only the SES actions documented by Plunk. Do not reuse administrator credentials in the container.
- Grant the Plunk runtime no SNS permissions; SES publishes events and SNS invokes the public Plunk callback.
- While SES remains in sandbox, set `EMAIL_RATE_LIMIT_PER_SECOND=1`, send only to verified recipients or the SES mailbox simulator, and do not enable storefront sending.
- Request production access only after unsubscribe, complaint, and bounce handling are visible in Plunk.

## Application migration policy

Migration is a separate gate after infrastructure acceptance:

1. Add an explicit `plunk` provider to the existing server-only mail transport.
2. Send account verification and contact messages to `POST /v1/send` using `Authorization: Bearer sk_*` and the existing idempotency key.
3. Preserve customer addresses only in server requests; never expose the Plunk secret key to the browser.
4. Keep marketing consent separate from transactional delivery. `/v1/send` must not silently subscribe a recipient.
5. Migrate restock mail only after storing the returned Plunk email ID and replacing the Resend webhook trust boundary with authenticated Plunk workflow callbacks.
6. Keep Resend configuration available as a rollback path until all three mail paths pass production-domain acceptance.

## Acceptance gates

- Existing storefront remains healthy throughout deployment.
- Only ports 22, 80, 443, and the existing 1Panel management port remain publicly listening.
- Plunk dashboard/API are HTTPS-only; database/cache/object-management ports are unreachable externally.
- SES simulator success, bounce, and complaint events appear in Plunk.
- A verified test inbox receives one transactional message with correct DKIM/SPF/DMARC results.
- Marketing unsubscribe prevents later marketing sends but not transactional sends.
- Backup restore is tested before production-domain migration.
- SES production access and the formal domain are separate explicit release gates.
