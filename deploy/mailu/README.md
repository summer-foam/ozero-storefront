# OZERO Mailu deployment assets

This is a tailored deployment of upstream Mailu **2024.06.58**, with all eight images pinned by immutable manifest digest. Mailu's generated Compose topology and image-provided health checks are retained. The Redis digest matches the already deployed Redis 7 image; its **container and storage are separate** from Plunk.

## Layout

Copy `compose.yaml`, `backup.py`, `sync_cert.py`, `renew_cert.py`, and these operational templates to `/srv/mailu/compose/`. Copy `mailu.env.example` to `/srv/mailu/secrets/mailu.env` and fill secrets on the server. The `secrets` directory must be `0700`, environment file `0600`, owned by root. Create these bind mount directories before startup:

```
/srv/mailu/compose/overrides/{nginx,dovecot,postfix,rspamd,roundcube}
/srv/mailu/data/{admin,dkim,mail,queue,filter,webmail,redis}
/srv/mailu/certs
/srv/mailu/backups
```

Run Compose from `/srv/mailu/compose`, or always use `docker compose -f /srv/mailu/compose/compose.yaml ...`. Do not log `docker compose config` once real credentials are installed; use `config --quiet` instead. Docker administrators can inspect container environment secrets.

## Capacity and limitations

The eight memory caps total **1984 MiB**: Unbound 128, Redis 128, frontend 128, admin 384, Dovecot 256, Postfix 192, Rspamd 384, Roundcube 384. These are caps, not reservations or measured usage; the 4 GiB host also runs Plunk and the storefront. Observe RSS, swap, OOM events, mail queue depth, and free disk during real use; upgrade capacity if limits are reached. Each service has a 0.75 CPU ceiling but their aggregate is not reserved. JSON logs rotate at 10 MiB with three files per container.

Rspamd filtering is enabled. **ClamAV antivirus and oletools macro scanning are disabled**, as are attachment indexing, full text indexing, fetchmail, CalDAV/CardDAV service, public API, and POP3. This deployment does **not** provide attachment antivirus scanning. Ordinary Roundcube address-book contacts remain available. Adding ClamAV/oletools requires updating Compose and capacity, not just environment switches.

Each mailbox defaults to 2 GiB; the message limit is 25 MB, including MIME overhead. Authenticated users can send up to 100 messages per day. These limits are separate from SES quotas. The marketing workload stays on Plunk.

## Network and TLS

Confirm both `192.168.203.0/24` and `192.168.204.0/24` are unused before startup. The first network is private to Mailu but permits egress to SES and DNS; the second is an internal-only frontend/webmail network. Neither joins existing Plunk/storefront networks. Unbound at `192.168.203.254` performs DNSSEC validation. Only frontend ports 25, 465, 587, and 993 bind to `138.197.105.78`; HTTPS binds only to `127.0.0.1:18081`.

`TLS_FLAVOR=cert` means localhost port 18081 maps to container **443**, not port 80. Host-mode OpenResty must proxy with HTTPS, SNI `mx.ozero.com`, and upstream certificate verification. The CA bundle path in `openresty-location.conf.example` must exist inside the OpenResty container. The frontend trusts the HTTP client-IP header **only from `192.168.203.1/32`**; verify this source address from frontend logs in the deployed topology. Never broaden it to all Docker networks. An upstream Cloudflare proxy, if enabled, must have its own narrow trusted IP handling at OpenResty before overwriting `X-Real-IP`.

Obtain a public certificate containing **`mx.ozero.com`, `mail.ozero.com`, and `marketmail-events.ozero.com`**. The last hostname is a DNS-only SNS endpoint restricted to `/webhooks/sns`, avoiding Cloudflare Bot Fight Mode without disabling protection across the zone. Certbot uses HTTP webroot `/opt/1panel/www/sites/mailu/acme`, served by OpenResty and mounted into its container as `/var/www/acme`, avoiding port conflicts. Store Certbot state in `/srv/mailu/letsencrypt` and logs in `/srv/mailu/acme-logs`; the certificate name remains `mx.ozero.com`. After first issuance install the certificate with:

```sh
python3 /srv/mailu/compose/sync_cert.py /srv/mailu/letsencrypt/live/mx.ozero.com/fullchain.pem /srv/mailu/letsencrypt/live/mx.ozero.com/privkey.pem
```

The script verifies all three hostnames, at least one day of validity, public chain trust, and certificate/key match. It stages the pair under both `/srv/mailu/certs` and `/opt/1panel/www/sites/mailu/ssl`, using root-only version directories and relative `current`, `cert.pem`, and `key.pem` symlinks. OpenResty sees its copy at `/www/sites/mailu/ssl`. Each `current` replacement is atomic; both running nginx instances are tested before either is reloaded. If testing or reloading fails, both changed destinations are restored and any already reloaded nginx process is reloaded with the old pair; rollback failures remain explicit errors. An already-current Mailu pair does not prevent repairing a missing/stale OpenResty copy. Initial empty destinations are also handled on rollback.

Install certificates once before starting Mailu. Install `mailu-cert-renew.service` and `.timer` in `/etc/systemd/system` and enable the timer: it checks at 00:00 and 12:00 UTC plus up to one hour randomized delay, with persistent catch-up. `renew_cert.py` uses a pinned Certbot image, a nonblocking file lock, and runs the sync script only after successful renewal checks; ACME or installation failures make the unit fail. It also repairs missed prior syncs when renewal is not yet due. The existing `ozero.com` Origin CA certificate serving the proxied webmail/dashboard host remains separate; the new public copy serves the direct SNS endpoint. Never replace managed `cert.pem`/`key.pem` with regular files.

## Relay and accounts

Outgoing mail uses `[email-smtp.ap-southeast-2.amazonaws.com]:2587`, mandatory verified TLS, and dedicated SES SMTP credentials. API credentials are not directly usable as SMTP credentials. Keep `RELAYNETS` empty; publishing SMTP must not turn Docker peers or Internet clients into unauthenticated relays. Preserve SES DKIM/SPF/DMARC records used by Plunk and verify SES permission to send `ozero.com`.

`INITIAL_ADMIN_MODE=ifmissing` creates `admin@ozero.com` once. Generate its password on the server. Create `support@ozero.com` through the Mailu admin interface or CLI, with a separate random password; this template does not automatically create support. Add postmaster/abuse aliases and verify quotas. Restrict management access as appropriate after bootstrap.

## Backups and restore procedure

Install `mailu-backup.service` and `.timer` in `/etc/systemd/system`, then enable the timer. It runs daily around **03:30 Asia/Shanghai** (19:30 UTC) and retains the seven latest verified local archives. Every backup briefly stops **Mailu only**, archives all mail, queues, databases, filters, DKIM, config, credentials, deployed certificates, and the complete `letsencrypt` directory (ACME account, renewal configuration, live symlinks and certificate archive), then restarts the same services and validates archive integrity and restored temporary SQLite copies. Verification requires the renewal config and live certificate/key, resolves links at every directory component (including Mailu's `cert.pem → current/cert.pem → version-*/cert.pem` chain and Certbot's `../../archive` links), and rejects cycles, missing targets, or paths escaping the archive. Expect brief webmail/IMAP unavailability; senders normally retry SMTP. As the mail volume grows, pause duration grows too; switch to filesystem snapshots or a reviewed online-backup design if that becomes unsuitable.

Backup takes its own lock, then the renewal lock, then the certificate-sync lock, preventing snapshots of partially updated ACME state. Before stopping containers it atomically records the running service names in root-only `/srv/mailu/backups/.maintenance.json`. Normal completion restarts only those services and removes the record. SIGTERM enters the same cleanup; `ExecStopPost` invokes `backup.py --recover` as a fallback after a service failure/timeout, with a ten-minute stop timeout for health checks. With no record, recovery does nothing. Failed recovery keeps the record for investigation/retry. If a manual invocation is forcibly killed or the machine loses power, run `python3 /srv/mailu/compose/backup.py --recover` after Docker is available; it will not start any service absent from the record. Install the updated service unit and run `systemctl daemon-reload` when updating the backup script.

Archives are root-only and **unencrypted on the same server**. They do not protect against server/disk loss or root compromise. Copy them to an access-controlled, encrypted offsite destination separately before relying on this for disaster recovery. The Mailu OpenResty vhost template stored under `compose` is included, but full 1Panel/OpenResty configuration and Cloudflare DNS are not; retain those in the deployment runbook/provider backup. The OpenResty certificate copy is reproducible from the archived `letsencrypt` state by rerunning `sync_cert.py`.

Validate an existing archive without touching services:

```sh
python3 /srv/mailu/compose/backup.py --verify /srv/mailu/backups/mailu-TIMESTAMP.tar.gz
```

For a real restore: take a new snapshot of the current server first; stop Mailu; verify the selected archive; extract it into a **new empty staging directory**, preserving numeric ownership and permissions; inspect the staged config, mailboxes, certificate symlinks, and database integrity; replace `/srv/mailu/{compose,secrets,data,certs,letsencrypt}` only during an approved maintenance window, retaining the previous directories for rollback. Recreate the HTTP challenge webroot and its OpenResty route, install the backup and renewal systemd units from the archived Compose directory, and enable their timers. Ensure original image digests remain available, recreate Mailu, check every health status and SMTP relay policy, log in to each mailbox, and verify retained messages and inbound/outbound delivery. The automated SQLite check is not a complete live mailbox restoration drill.

## Checks

`python scripts/deploy/mailu_config_test.py` renders Compose with example values using Docker Compose (no daemon required), checks published endpoints, TLS relay/auth trust policy, image pinning and resource caps, then exercises real SQLite backup verification with valid/corrupt/path-traversal fixtures. Server acceptance must additionally validate DNSSEC resolution, TLS chain and renewal dry-run, mailbox login, SMTP authenticated submission, external inbound delivery, rejection of unauthenticated third-party relay, actual SES delivery, and unchanged Plunk/storefront health. Rspamd's inherited health check allows 350 seconds startup.

## Official sources

- [Mailu generated Compose template](https://github.com/Mailu/Mailu/blob/2024.06/setup/flavors/compose/docker-compose.yml)
- [Mailu generated environment template](https://github.com/Mailu/Mailu/blob/2024.06/setup/flavors/compose/mailu.env)
- [Mailu configuration reference](https://mailu.io/2024.06/configuration.html)
- [Mailu 2024.06.58 release](https://github.com/Mailu/Mailu/releases/tag/2024.06.58)
