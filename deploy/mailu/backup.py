#!/usr/bin/env python3
"""Consistent local Mailu backup, brief maintenance pause, isolated SQLite check.

Run as root. Archives include credentials and mail; do not publish them.
This is local recovery coverage, not protection against loss of the server.
"""
import argparse
import datetime
from contextlib import closing
from collections import deque
import gzip
import json
import os
from pathlib import Path, PurePosixPath
import re
import signal
import shutil
import sqlite3
import subprocess
import tarfile
import tempfile

ROOT = Path('/srv/mailu')
COMPOSE = ['docker', 'compose', '-f', str(ROOT / 'compose/compose.yaml')]
DATABASES = ('data/admin/main.db', 'data/webmail/roundcube.db')
BACKUP_PATHS = ('compose', 'secrets', 'data', 'certs', 'letsencrypt')
ACME_FILES = ('letsencrypt/renewal/mx.ozero.com.conf',
              'letsencrypt/live/mx.ozero.com/fullchain.pem',
              'letsencrypt/live/mx.ozero.com/privkey.pem')


def resolve_archive_path(name, members):
    """Resolve links at every path component using tar's POSIX semantics."""
    pending = deque(PurePosixPath(name).parts)
    resolved = []
    visited = set()
    hops = 0
    while pending:
        state = (tuple(resolved), tuple(pending))
        if state in visited:
            raise ValueError('Cyclic link in backup')
        visited.add(state)
        part = pending.popleft()
        if part in ('', '.'):
            continue
        if part == '..':
            if not resolved:
                raise ValueError('Unsafe link in backup')
            resolved.pop()
            continue
        if part == '/':
            raise ValueError('Unsafe link in backup')
        candidate = '/'.join([*resolved, part])
        member = members.get(candidate)
        if member is None:
            # Some valid tar writers omit directory entries.
            if any(item.startswith(candidate + '/') for item in members):
                resolved.append(part)
                continue
            raise ValueError('Dangling link in backup')
        if member.issym() or member.islnk():
            hops += 1
            if hops > 40:
                raise ValueError('Cyclic or excessively deep link in backup')
            target = PurePosixPath(member.linkname)
            if not member.linkname or target.is_absolute():
                raise ValueError('Unsafe link in backup')
            # Tar hardlinks are archive-root-relative; symlinks are parent-relative.
            if member.islnk():
                resolved = []
            pending.extendleft(reversed(target.parts))
        else:
            if pending and not member.isdir():
                raise ValueError('Dangling link through a non-directory in backup')
            resolved.append(part)
    return '/'.join(resolved)


def verify_archive(path):
    """Read entire gzip stream and integrity-check restored copies of both DBs."""
    with gzip.open(path, 'rb') as compressed:
        while compressed.read(1024 * 1024):
            pass
    with tarfile.open(path, 'r:gz') as archive:
        members = archive.getmembers()
        names = {item.name for item in members}
        index = {item.name: item for item in members}
        if len(index) != len(members):
            raise ValueError('Duplicate path in backup')
        for required in (*DATABASES, 'compose/compose.yaml', 'secrets/mailu.env', *ACME_FILES):
            if required not in names:
                raise ValueError('Incomplete Mailu backup: ' + required)
        for item in members:
            name = PurePosixPath(item.name)
            if name.is_absolute() or '..' in name.parts:
                raise ValueError('Unsafe backup path')
            if item.isdev() or item.isfifo():
                raise ValueError('Unexpected special file in backup')
            if item.issym() or item.islnk():
                resolve_archive_path(item.name, index)
        with tempfile.TemporaryDirectory(prefix='mailu-verify-') as temporary:
            for index, name in enumerate(DATABASES):
                member = archive.getmember(name)
                if not member.isfile():
                    raise ValueError('Database must be a regular file')
                restored = Path(temporary) / f'{index}.db'
                with archive.extractfile(member) as source, restored.open('wb') as dest:
                    shutil.copyfileobj(source, dest)
                with closing(sqlite3.connect(restored.as_uri() + '?mode=ro', uri=True)) as database:
                    if database.execute('PRAGMA integrity_check').fetchall() != [('ok',)]:
                        raise ValueError('SQLite integrity check failed: ' + name)
        return len(DATABASES)


def restore_recorded_services(state_path):
    """Start only services recorded before maintenance; keep record on failure."""
    if state_path.is_symlink():
        raise ValueError('Maintenance state must not be a symlink')
    if not state_path.exists():
        return
    services = json.loads(state_path.read_text(encoding='utf-8')).get('services')
    if (not isinstance(services, list) or not services
            or any(not isinstance(name, str) or not re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_-]*', name)
                   for name in services)):
        raise ValueError('Invalid maintenance service record')
    expected = subprocess.check_output(COMPOSE + ['config', '--services'], text=True).split()
    if not set(services).issubset(expected):
        raise ValueError('Recorded maintenance services do not match Compose')
    subprocess.run(COMPOSE + ['start', '--wait', '--wait-timeout', '480', *services], check=True)
    state_path.unlink()


def record_maintenance(state_path, services):
    temporary = state_path.with_suffix('.new')
    with temporary.open('w', encoding='utf-8') as stream:
        json.dump({'services': services}, stream)
        stream.flush()
        os.fsync(stream.fileno())
    temporary.chmod(0o600)
    temporary.replace(state_path)
    # Persist the new directory entry before stopping any containers.
    descriptor = os.open(state_path.parent, os.O_RDONLY | os.O_DIRECTORY)
    try:
        os.fsync(descriptor)
    finally:
        os.close(descriptor)


def create_backup():
    import fcntl
    if os.geteuid() != 0:
        raise PermissionError('Run backup as root')
    os.umask(0o077)
    directory = ROOT / 'backups'
    directory.mkdir(mode=0o700, exist_ok=True)
    with (directory / '.lock').open('a') as lock, \
         (ROOT / '.cert-renew.lock').open('a') as renewal_lock, \
         (ROOT / 'certs/.sync.lock').open('a') as certificate_lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        # Same order as renewal: renew lock, then certificate sync lock.
        fcntl.flock(renewal_lock, fcntl.LOCK_EX)
        fcntl.flock(certificate_lock, fcntl.LOCK_EX)
        state_path = directory / '.maintenance.json'
        if state_path.exists() or state_path.is_symlink():
            raise RuntimeError('Unfinished backup maintenance; run backup.py --recover first')
        stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        target = directory / f'mailu-{stamp}.tar.gz'
        partial = target.with_suffix('.gz.partial')
        source_bytes = sum(p.stat().st_size for top in BACKUP_PATHS
                           for p in (ROOT / top).rglob('*') if p.is_file() and not p.is_symlink())
        if shutil.disk_usage(directory).free < source_bytes + 512 * 1024 ** 2:
            raise RuntimeError('Insufficient free space for an uncompressed-size backup plus 512MiB')
        running = subprocess.check_output(COMPOSE + ['ps', '--status', 'running', '--services'], text=True).split()
        expected = subprocess.check_output(COMPOSE + ['config', '--services'], text=True).split()
        if set(running) != set(expected):
            raise RuntimeError('All Mailu services must be running before scheduled backup')
        record_maintenance(state_path, running)
        try:
            # No Plunk, OpenResty, or storefront containers are stopped.
            subprocess.run(COMPOSE + ['stop', '--timeout', '45'], check=True)
            subprocess.run(['tar', '--create', '--gzip', '--file', str(partial),
                            '--directory', str(ROOT), *BACKUP_PATHS], check=True)
        finally:
            restore_recorded_services(state_path)
        count = verify_archive(partial)
        partial.replace(target)
        # Only prune completed, positively identified archives after a new verified backup.
        backups = sorted(p for p in directory.iterdir()
                         if p.is_file() and not p.is_symlink()
                         and re.fullmatch(r'mailu-\d{8}T\d{6}Z\.tar\.gz', p.name))
        for expired in backups[:-7]:
            expired.unlink()
        print(f'Backup verified: {target.name}; {count} SQLite databases; services restarted')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    action = parser.add_mutually_exclusive_group()
    action.add_argument('--verify', type=Path, help='Validate an existing archive without touching running services')
    action.add_argument('--recover', action='store_true', help='Resume only services recorded before interrupted maintenance')
    args = parser.parse_args()
    def interrupted(_number, _frame):
        raise InterruptedError('Mailu backup interrupted; recorded services will be recovered')
    signal.signal(signal.SIGTERM, interrupted)
    if args.verify:
        print(f'Verified {verify_archive(args.verify)} SQLite databases in isolated temporary files')
    elif args.recover:
        import fcntl
        if os.geteuid() != 0:
            raise PermissionError('Run recovery as root')
        directory = ROOT / 'backups'
        if not (directory / '.maintenance.json').exists():
            return
        with (directory / '.lock').open('a') as lock:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            restore_recorded_services(directory / '.maintenance.json')
    else:
        create_backup()


if __name__ == '__main__':
    main()
