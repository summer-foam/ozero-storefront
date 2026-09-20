#!/usr/bin/env python3
"""Validate a public SAN certificate and deploy to Mailu and OpenResty together."""
import argparse
import datetime
import os
from pathlib import Path
import subprocess
import tempfile

ROOT = Path('/srv/mailu')
OPENRESTY_CERTS = Path('/opt/1panel/www/sites/mailu/ssl')
COMPOSE = ['docker', 'compose', '-f', str(ROOT / 'compose/compose.yaml')]


def run(*args):
    return subprocess.check_output(args, stderr=subprocess.PIPE)


def validate_certificate(certificate, private_key):
    run('openssl', 'x509', '-in', str(certificate), '-checkend', '86400', '-noout')
    for hostname in ('mx.ozero.com', 'mail.ozero.com', 'marketmail-events.ozero.com'):
        run('openssl', 'x509', '-in', str(certificate), '-checkhost', hostname, '-noout')
    public_cert = run('openssl', 'x509', '-in', str(certificate), '-pubkey', '-noout')
    public_key = run('openssl', 'pkey', '-in', str(private_key), '-pubout')
    if public_cert != public_key:
        raise ValueError('Certificate and private key do not match')
    with tempfile.TemporaryDirectory(prefix='mailu-cert-') as temporary:
        leaf = Path(temporary) / 'leaf.pem'
        leaf.write_bytes(run('openssl', 'x509', '-in', str(certificate), '-outform', 'PEM'))
        run('openssl', 'verify', '-CAfile', '/etc/ssl/certs/ca-certificates.crt',
            '-untrusted', str(certificate), str(leaf))


def switch_current(destination, target):
    current = destination / 'current'
    temporary = destination / '.current-new'
    if temporary.is_symlink():
        temporary.unlink()
    temporary.symlink_to(target, target_is_directory=True)
    temporary.replace(current)


def install_certificate_pair(cert_bytes, key_bytes, destinations, targets):
    """Stage both pairs, test all running nginx instances, reload or roll back all."""
    changes = []
    for destination in destinations:
        destination.mkdir(mode=0o700, parents=True, exist_ok=True)
        destination.chmod(0o700)
        for name in ('current', 'cert.pem', 'key.pem'):
            path = destination / name
            if path.exists() and not path.is_symlink():
                raise ValueError('Expected managed certificate symlink: ' + str(path))
        for name in ('cert.pem', 'key.pem'):
            path = destination / name
            if path.is_symlink() and Path(os.readlink(path)) != Path('current') / name:
                raise ValueError('Unexpected certificate symlink target: ' + str(path))
        if ((destination / 'cert.pem').exists() and (destination / 'key.pem').exists()
                and (destination / 'cert.pem').read_bytes() == cert_bytes
                and (destination / 'key.pem').read_bytes() == key_bytes):
            continue
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        version = destination / f'version-{stamp}'
        version.mkdir(mode=0o700)
        for name, content in (('cert.pem', cert_bytes), ('key.pem', key_bytes)):
            path = version / name
            path.write_bytes(content)
            path.chmod(0o600)
        current = destination / 'current'
        previous = os.readlink(current) if current.is_symlink() else None
        missing = [name for name in ('cert.pem', 'key.pem') if not (destination / name).is_symlink()]
        changes.append((destination, version.name, previous, missing))
    if not changes:
        for target in targets:
            run(*target, 'nginx', '-t')
        print('Mailu and OpenResty certificate pairs already current')
        return
    switched = []
    reload_attempted = False
    try:
        for destination, version, previous, missing in changes:
            switch_current(destination, version)
            switched.append((destination, previous, missing))
            for name in missing:
                (destination / name).symlink_to(Path('current') / name)
        for target in targets:
            run(*target, 'nginx', '-t')
        for target in targets:
            reload_attempted = True
            run(*target, 'nginx', '-s', 'reload')
    except BaseException as original:
        rollback_errors = []
        for destination, previous, missing in reversed(switched):
            try:
                if previous is None:
                    (destination / 'current').unlink()
                else:
                    switch_current(destination, previous)
                for name in missing:
                    if (destination / name).is_symlink():
                        (destination / name).unlink()
            except OSError as error:
                rollback_errors.append(str(error))
        for target in targets if reload_attempted else []:
            try:
                run(*target, 'nginx', '-t')
                run(*target, 'nginx', '-s', 'reload')
            except subprocess.CalledProcessError as error:
                rollback_errors.append('nginx rollback reload failed: ' + ' '.join(error.cmd))
        if rollback_errors:
            raise RuntimeError('Certificate deployment failed; rollback needs attention: '
                               + '; '.join(rollback_errors)) from original
        raise
    print('Certificate pair installed for Mailu and OpenResty; running nginx instances reloaded')


def sync_certificate(certificate, private_key):
    import fcntl
    if os.geteuid() != 0:
        raise PermissionError('Run certificate sync as root')
    os.umask(0o077)
    destination = ROOT / 'certs'
    destination.mkdir(mode=0o700, exist_ok=True)
    with (destination / '.sync.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        validate_certificate(certificate, private_key)
        targets = []
        running = run(*COMPOSE, 'ps', '--status', 'running', '--services').decode().split()
        if 'front' in running:
            targets.append(COMPOSE + ['exec', '-T', 'front'])
        if run('docker', 'inspect', '--format', '{{.State.Running}}', 'openresty').strip() == b'true':
            targets.append(['docker', 'exec', 'openresty'])
        install_certificate_pair(certificate.read_bytes(), private_key.read_bytes(),
                                 [destination, OPENRESTY_CERTS], targets)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('fullchain', type=Path)
    parser.add_argument('private_key', type=Path)
    args = parser.parse_args()
    sync_certificate(args.fullchain, args.private_key)
