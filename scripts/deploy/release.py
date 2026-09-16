#!/usr/bin/env python3
"""1Panel/Docker 发布：宿主机只需要 Python 3 和 Docker Compose。"""
import argparse
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.request

RELEASE_ID = re.compile(r'[a-f0-9]{40}-\d+-\d+\Z')
IMAGE = re.compile(r'ghcr\.io/summer-foam/ozero-storefront@sha256:[a-f0-9]{64}\Z')
ALLOWED_SITE_URLS = frozenset(('https://ozero.cc', 'https://ozero.com'))


def atomic_write(path, contents):
    temporary = path.with_name(path.name + '.new')
    with temporary.open('wb') as stream:
        stream.write(contents)
        stream.flush()
        os.fsync(stream.fileno())
    temporary.chmod(0o640)
    os.replace(temporary, path)


def read_metadata(root, identifier):
    if not RELEASE_ID.fullmatch(identifier):
        raise ValueError('Invalid release id')
    parent = (root / 'releases').resolve(strict=True)
    directory = (parent / identifier).resolve(strict=True)
    if directory.parent != parent or directory.name != identifier:
        raise ValueError('Release path escapes releases directory')
    metadata = json.loads((directory / 'release.json').read_text(encoding='utf-8'))
    if metadata.get('id') != identifier:
        raise ValueError('Release id mismatch')
    if metadata.get('siteUrl') not in ALLOWED_SITE_URLS:
        raise ValueError('Unsupported site URL')
    if not IMAGE.fullmatch(metadata.get('image', '')):
        raise ValueError('An immutable GHCR image digest is required')
    return directory, metadata


def selector(directory, metadata):
    return f"OZERO_IMAGE={metadata['image']}\nOZERO_RELEASE_DIR={directory.as_posix()}\n".encode()


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, file_pointer, code, message, headers, new_url):
        return None


def check_health(identifier, base='http://127.0.0.1:3000', attempts=20, retry_seconds=1.5):
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    for attempt in range(attempts):
        try:
            with opener.open(base + '/api/health', timeout=3) as response:
                body = json.load(response)
                if response.status == 200 and body == {'status': 'ok', 'release': identifier}:
                    break
        except (OSError, ValueError):
            pass
        if attempt + 1 == attempts:
            raise RuntimeError('Release health check failed')
        time.sleep(retry_seconds)
    try:
        with opener.open(base + '/', timeout=60) as response:
            if response.status != 200 or 'text/html' not in response.headers.get('Content-Type', '') or b'<html' not in response.read().lower():
                raise ValueError('Invalid HTML response')
    except (OSError, ValueError) as error:
        raise RuntimeError('SSR homepage check failed') from error


class Docker:
    def __init__(self, root):
        self.root = root
        self.compose = ['docker', 'compose', '--project-name', 'ozero', '--project-directory', str(root), '--file', str(root / 'docker-compose.yml')]

    def run(self, arguments):
        result = subprocess.run(arguments, capture_output=True, text=True, check=False, timeout=300)
        if result.returncode:
            raise RuntimeError('Docker command failed: ' + ' '.join(arguments[:3]) + '; inspect Docker/1Panel logs')
        return result.stdout

    def exists(self):
        return subprocess.run(['docker', 'container', 'inspect', 'ozero-storefront'], capture_output=True, check=False).returncode == 0

    def prepare(self, metadata, directory):
        self.run(['docker', 'pull', metadata['image']])
        labels = json.loads(self.run(['docker', 'image', 'inspect', '--format', '{{json .Config.Labels}}', metadata['image']]))
        if labels.get('com.ozero.release') != metadata['id'] or labels.get('com.ozero.site-url') != metadata['siteUrl']:
            raise RuntimeError('Image release/domain label mismatch')
        self.run(self.compose + ['--env-file', str(directory / 'compose.env'), 'config', '--quiet'])
        self.run([
            'docker', 'run', '--rm', '--network', 'none', '--read-only', '--cap-drop', 'ALL',
            '--security-opt', 'no-new-privileges:true', '--memory', '256m', '--pids-limit', '64',
            '--mount', f'type=bind,src={directory / "runtime.env"},dst=/app/runtime.env,readonly',
            '--mount', f'type=bind,src={self.root / "shared/public/_nuxt"},dst=/shared-assets',
            metadata['image'], 'node', '/app/deploy/prepare.mjs',
        ])

    def stop(self):
        self.run(self.compose + ['stop', '--timeout', '30', 'storefront'])

    def start(self):
        self.run(self.compose + ['up', '-d', '--force-recreate', '--no-deps', '--pull', 'never', 'storefront'])

    def down(self):
        self.run(self.compose + ['down'])  # Named project only; never delete data volumes.

    def verify(self, identifier):
        check_health(identifier)


def activate(root, identifier, rollback=False, runtime=None):
    root = Path(root).resolve(strict=True)
    if not RELEASE_ID.fullmatch(identifier):
        raise ValueError('Invalid release id')
    lock = root / '.deploy-lock'
    try:
        lock.mkdir(mode=0o750)
    except FileExistsError as error:
        raise RuntimeError('Deployment lock exists; check for an active release') from error
    try:
        directory, metadata = read_metadata(root, identifier)
        runtime = runtime or Docker(root)
        current_file = root / 'current.json'
        old_state = current_file.read_bytes() if current_file.exists() else None
        older_file = root / 'previous.json'
        older_state = older_file.read_bytes() if older_file.exists() else None
        previous = json.loads(old_state) if old_state else None
        if previous and previous['id'] == identifier:
            if previous != metadata:
                raise ValueError('Current release metadata has changed')
            runtime.verify(identifier)
            return identifier
        if previous:
            old_directory, old_metadata = read_metadata(root, previous['id'])
            if old_metadata != previous:
                raise ValueError('Current release metadata has changed')
        elif runtime.exists():
            raise RuntimeError('Unmanaged ozero-storefront container exists; migrate it before enabling CI')
        snapshot = directory / 'runtime.env'
        if rollback:
            if not snapshot.is_file():
                raise ValueError('Rollback environment snapshot is missing')
        elif not snapshot.exists():
            atomic_write(snapshot, (root / 'shared' / 'storefront.env').read_bytes())
        contents = selector(directory, metadata)
        atomic_write(directory / 'compose.env', contents)
        runtime.prepare(metadata, directory)
        atomic_write(root / '.env', contents)
        try:
            runtime.stop()
            runtime.start()
            runtime.verify(identifier)
            if old_state:
                atomic_write(older_file, old_state)
            atomic_write(current_file, json.dumps(metadata).encode())
        except Exception as error:
            try:
                if previous:
                    atomic_write(root / '.env', selector(old_directory, previous))
                    runtime.stop()
                    runtime.start()
                    runtime.verify(previous['id'])
                    atomic_write(current_file, old_state)
                else:
                    runtime.down()
                    (root / '.env').unlink(missing_ok=True)
                    current_file.unlink(missing_ok=True)
                if older_state:
                    atomic_write(older_file, older_state)
                else:
                    older_file.unlink(missing_ok=True)
            except Exception as recovery:
                raise RuntimeError('Deployment failed; recovery also failed. Inspect 1Panel container logs.') from recovery
            raise RuntimeError('Deployment failed; previous release restored' if previous else 'Deployment failed; no previous release, failed container removed') from error
        return identifier
    finally:
        lock.rmdir()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Deploy the OZERO container on the 1Panel host')
    parser.add_argument('release_id')
    parser.add_argument('--rollback', action='store_true')
    args = parser.parse_args()
    try:
        if sys.platform != 'linux':
            raise RuntimeError('Run deployment on the Linux server')
        print('Activated ' + activate('/srv/ozero', args.release_id, rollback=args.rollback))
    except Exception as error:
        print(str(error), file=sys.stderr)
        sys.exit(1)
