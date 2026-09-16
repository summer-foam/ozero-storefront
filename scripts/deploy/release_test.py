"""发布事务测试：真实临时文件，替换 Docker 边界，不访问服务器。"""
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SPEC = importlib.util.spec_from_file_location('ozero_release', Path(__file__).with_name('release.py'))
release = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(release)

FIRST = 'a' * 40 + '-1-1'
SECOND = 'b' * 40 + '-2-1'


class FakeDocker:
    def __init__(self):
        self.events = []
        self.bad = set()
        self.preflight_error = False
        self.unmanaged = False

    def exists(self):
        return self.unmanaged

    def prepare(self, metadata, directory):
        self.events.append(('prepare', metadata['id']))
        if self.preflight_error:
            raise RuntimeError('Image preflight failed')

    def stop(self):
        self.events.append(('stop', None))

    def start(self):
        self.events.append(('start', None))

    def down(self):
        self.events.append(('down', None))

    def verify(self, identifier):
        self.events.append(('verify', identifier))
        if identifier in self.bad:
            raise RuntimeError('Health check failed')


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(tempfile.mkdtemp(prefix='ozero-container-test-')).resolve()
        self.addCleanup(self.cleanup)
        (self.root / 'shared' / '.data').mkdir(parents=True)
        (self.root / 'shared' / 'public' / '_nuxt').mkdir(parents=True)
        (self.root / 'shared' / 'storefront.env').write_text('first secret snapshot', encoding='utf-8')
        (self.root / 'shared' / '.data' / 'session').write_text('persistent', encoding='utf-8')
        (self.root / 'docker-compose.yml').write_text('services: {}', encoding='utf-8')
        for identifier, digest in [(FIRST, '1'), (SECOND, '2')]:
            directory = self.root / 'releases' / identifier
            directory.mkdir(parents=True)
            (directory / 'release.json').write_text(json.dumps({
                'id': identifier, 'siteUrl': 'https://ozero.cc',
                'image': 'ghcr.io/summer-foam/ozero-storefront@sha256:' + digest * 64,
            }), encoding='utf-8')
        self.docker = FakeDocker()

    def cleanup(self):
        assert self.root.parent == Path(tempfile.gettempdir()).resolve()
        assert self.root.name.startswith('ozero-container-test-')
        shutil.rmtree(self.root)

    def activate(self, identifier, rollback=False):
        release.activate(self.root, identifier, rollback=rollback, runtime=self.docker)

    def state(self, name='current.json'):
        return json.loads((self.root / name).read_text(encoding='utf-8'))

    def test_upgrade_stops_old_container_before_new_worker_and_keeps_data(self):
        self.activate(FIRST)
        self.activate(SECOND)
        self.assertEqual(self.state()['id'], SECOND)
        self.assertEqual(self.state('previous.json')['id'], FIRST)
        self.assertEqual((self.root / 'shared' / '.data' / 'session').read_text(), 'persistent')
        self.assertEqual(self.docker.events[-4:], [('prepare', SECOND), ('stop', None), ('start', None), ('verify', SECOND)])

    def test_preflight_failure_does_not_stop_current_container(self):
        self.activate(FIRST)
        self.docker.events.clear()
        self.docker.preflight_error = True
        with self.assertRaisesRegex(RuntimeError, 'preflight'):
            self.activate(SECOND)
        self.assertEqual(self.state()['id'], FIRST)
        self.assertEqual(self.docker.events, [('prepare', SECOND)])

    def test_failed_upgrade_restores_image_and_old_environment_snapshot(self):
        self.activate(FIRST)
        (self.root / 'shared' / 'storefront.env').write_text('new snapshot', encoding='utf-8')
        self.docker.bad.add(SECOND)
        with self.assertRaisesRegex(RuntimeError, 'previous release restored'):
            self.activate(SECOND)
        self.assertEqual(self.state()['id'], FIRST)
        self.assertIn(FIRST, (self.root / '.env').read_text())
        self.assertEqual((self.root / 'releases' / FIRST / 'runtime.env').read_text(), 'first secret snapshot')
        self.assertFalse((self.root / '.deploy-lock').exists())

    def test_failed_upgrade_can_retry_the_same_release_with_its_saved_snapshot(self):
        self.activate(FIRST)
        (self.root / 'shared' / 'storefront.env').write_text('retry snapshot', encoding='utf-8')
        self.docker.bad.add(SECOND)
        with self.assertRaisesRegex(RuntimeError, 'previous release restored'):
            self.activate(SECOND)
        self.docker.bad.remove(SECOND)
        self.activate(SECOND)
        self.assertEqual(self.state()['id'], SECOND)
        self.assertEqual((self.root / 'releases' / SECOND / 'runtime.env').read_text(), 'retry snapshot')

    def test_repeating_the_current_release_only_verifies_health(self):
        self.activate(FIRST)
        self.docker.events.clear()
        self.activate(FIRST)
        self.assertEqual(self.docker.events, [('verify', FIRST)])

    def test_failed_first_release_removes_failed_container_and_selector(self):
        self.docker.bad.add(FIRST)
        with self.assertRaisesRegex(RuntimeError, 'no previous'):
            self.activate(FIRST)
        self.assertEqual(self.docker.events[-1], ('down', None))
        self.assertFalse((self.root / '.env').exists())
        self.assertFalse((self.root / 'current.json').exists())

    def test_manual_rollback_uses_snapshot_without_overwriting_it(self):
        self.activate(FIRST)
        self.activate(SECOND)
        (self.root / 'shared' / 'storefront.env').write_text('pending config', encoding='utf-8')
        self.activate(FIRST, rollback=True)
        self.assertEqual(self.state()['id'], FIRST)
        self.assertEqual(self.state('previous.json')['id'], SECOND)
        self.assertEqual((self.root / 'releases' / FIRST / 'runtime.env').read_text(), 'first secret snapshot')

    def test_rejects_traversal_mutable_images_and_concurrent_releases(self):
        with self.assertRaisesRegex(ValueError, 'release id'):
            self.activate('../shared')
        path = self.root / 'releases' / FIRST / 'release.json'
        metadata = json.loads(path.read_text())
        metadata['image'] = 'ghcr.io/summer-foam/ozero-storefront:latest'
        path.write_text(json.dumps(metadata), encoding='utf-8')
        with self.assertRaisesRegex(ValueError, 'digest'):
            self.activate(FIRST)
        (self.root / '.deploy-lock').mkdir()
        with self.assertRaisesRegex(RuntimeError, 'lock'):
            self.activate(SECOND)
        self.assertEqual(self.docker.events, [])

    def test_release_metadata_accepts_only_exact_deployment_origins(self):
        path = self.root / 'releases' / FIRST / 'release.json'
        metadata = json.loads(path.read_text(encoding='utf-8'))
        for site_url in ('https://ozero.cc', 'https://ozero.com'):
            path.write_text(json.dumps({**metadata, 'siteUrl': site_url}), encoding='utf-8')
            self.assertEqual(release.read_metadata(self.root, FIRST)[1]['siteUrl'], site_url)

        for site_url in (
            None,
            '',
            'https://www.ozero.cc',
            'https://www.ozero.com',
            'http://ozero.cc',
            'http://ozero.com',
            'https://ozero.cc/',
            'https://ozero.com/path',
            'https://ozero.com?preview=1',
            'https://ozero.com#preview',
            'https://user:password@ozero.com',
        ):
            candidate = {**metadata}
            if site_url is None:
                candidate.pop('siteUrl')
            else:
                candidate['siteUrl'] = site_url
            path.write_text(json.dumps(candidate), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'site URL'):
                release.read_metadata(self.root, FIRST)

    def test_rejects_unmanaged_existing_container(self):
        self.docker.unmanaged = True
        with self.assertRaisesRegex(RuntimeError, 'Unmanaged'):
            self.activate(FIRST)
        self.assertFalse((self.root / '.env').exists())

    def test_reports_failed_recovery_instead_of_claiming_success(self):
        self.activate(FIRST)
        self.docker.bad.update([FIRST, SECOND])
        with self.assertRaisesRegex(RuntimeError, 'recovery also failed'):
            self.activate(SECOND)

    def test_health_requires_matching_version_and_real_html_without_redirect(self):
        state = {'id': FIRST, 'status': 200}

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *arguments):
                pass

            def do_GET(self):
                health = self.path == '/api/health'
                self.send_response(200 if health else state['status'])
                self.send_header('Content-Type', 'application/json' if health else 'text/html')
                if state['status'] == 302 and not health:
                    self.send_header('Location', '/login')
                self.end_headers()
                self.wfile.write(json.dumps({'status': 'ok', 'release': state['id']}).encode() if health else b'<html><body>OZERO</body></html>')

        server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        base = f'http://127.0.0.1:{server.server_port}'
        release.check_health(FIRST, base=base, attempts=1)
        state['id'] = SECOND
        with self.assertRaisesRegex(RuntimeError, 'health'):
            release.check_health(FIRST, base=base, attempts=1)
        state['id'] = FIRST
        for status in [302, 500]:
            state['status'] = status
            with self.assertRaisesRegex(RuntimeError, 'SSR'):
                release.check_health(FIRST, base=base, attempts=1)


if __name__ == '__main__':
    unittest.main()
