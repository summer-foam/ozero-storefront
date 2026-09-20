#!/usr/bin/env python3
"""Renew the Mailu SAN certificate with Certbot, then validate and deploy it.

Run as root on the Linux host. ACME or deployment errors propagate as failure.
OpenResty serves the HTTP challenge webroot and receives the public certificate
for the SNS events host. Its separate dashboard Origin CA certificate is unchanged.
Docker pulls only the pinned Certbot image if it is missing.
"""
import os
from pathlib import Path
import subprocess

ROOT = Path('/srv/mailu')
CERTBOT_IMAGE = 'certbot/certbot@sha256:f70ad0adbb7e117f0fe42a63c553f28ea451edabc0148757b6efcd9735acaa20'


def renew_certificate():
    subprocess.run([
        'docker', 'run', '--rm', '--memory', '256m', '--cpus', '0.5',
        '--pids-limit', '100',
        '-v', '/srv/mailu/letsencrypt:/etc/letsencrypt',
        '-v', '/srv/mailu/acme-logs:/var/log/letsencrypt',
        '-v', '/opt/1panel/www/sites/mailu/acme:/var/www/acme',
        CERTBOT_IMAGE, 'renew', '--non-interactive', '--cert-name', 'mx.ozero.com',
        '--webroot', '--webroot-path', '/var/www/acme',
    ], check=True)
    # Also repairs missed prior deploy hooks when the certificate is not due yet.
    # sync_cert.py validates trust/hostnames/key pairing and skips unchanged files.
    subprocess.run([
        '/usr/bin/python3', '/srv/mailu/compose/sync_cert.py',
        '/srv/mailu/letsencrypt/live/mx.ozero.com/fullchain.pem',
        '/srv/mailu/letsencrypt/live/mx.ozero.com/privkey.pem',
    ], check=True)


def main():
    import fcntl
    if os.geteuid() != 0:
        raise PermissionError('Run certificate renewal as root')
    os.umask(0o077)
    if not (ROOT / 'letsencrypt/renewal/mx.ozero.com.conf').is_file():
        raise FileNotFoundError('Issue mx.ozero.com certificate before enabling renewal')
    with (ROOT / '.cert-renew.lock').open('a') as lock:
        # A second invocation fails rather than running overlapping ACME operations.
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        renew_certificate()


if __name__ == '__main__':
    main()
