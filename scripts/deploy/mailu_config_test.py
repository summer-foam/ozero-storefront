"""Offline deployment safety checks; no live daemon or credentials required."""
import json
from contextlib import closing
import importlib.util
import io
import os
from pathlib import Path
import shutil
import subprocess
import sqlite3
import tarfile
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / 'deploy' / 'mailu'


class MailuConfigTests(unittest.TestCase):
    def test_backup_validation_reads_restored_sqlite_and_rejects_bad_archives(self):
        path = ASSETS / 'backup.py'
        self.assertTrue(path.exists(), 'Backup implementation missing')
        spec = importlib.util.spec_from_file_location('mailu_backup', path)
        backup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(backup)
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            database = root / 'source.db'
            with closing(sqlite3.connect(database)) as db:
                db.execute('CREATE TABLE domain (name TEXT)')
                db.execute("INSERT INTO domain VALUES ('ozero.com')")
                db.commit()
            payload = database.read_bytes()
            archive = root / 'backup.tar.gz'
            def make_archive(db_bytes=payload, bad_path=None):
                files = {'data/admin/main.db': db_bytes, 'data/webmail/roundcube.db': payload,
                         'compose/compose.yaml': b'services: {}', 'secrets/mailu.env': b'test=true',
                         'letsencrypt/renewal/mx.ozero.com.conf': b'authenticator = webroot',
                         'letsencrypt/archive/mx.ozero.com/fullchain1.pem': b'public-chain-fixture',
                         'letsencrypt/archive/mx.ozero.com/privkey1.pem': b'private-key-fixture',
                         'certs/version-old/cert.pem': b'certificate',
                         'certs/version-old/key.pem': b'private-key'}
                if bad_path:
                    files[bad_path] = b'invalid'
                with tarfile.open(archive, 'w:gz') as tar:
                    for name, content in files.items():
                        info = tarfile.TarInfo(name)
                        info.size = len(content)
                        tar.addfile(info, io.BytesIO(content))
                    for name, target in [('fullchain.pem', '../../archive/mx.ozero.com/fullchain1.pem'),
                                         ('privkey.pem', '../../archive/mx.ozero.com/privkey1.pem')]:
                        link = tarfile.TarInfo('letsencrypt/live/mx.ozero.com/' + name)
                        link.type = tarfile.SYMTYPE
                        link.linkname = target
                        tar.addfile(link)
                    for name, target in [('certs/current', 'version-old'),
                                         ('certs/cert.pem', 'current/cert.pem'),
                                         ('certs/key.pem', 'current/key.pem')]:
                        link = tarfile.TarInfo(name)
                        link.type = tarfile.SYMTYPE
                        link.linkname = target
                        tar.addfile(link)
            make_archive()
            self.assertEqual(backup.verify_archive(archive), 2)
            make_archive(db_bytes=b'corrupt database')
            with self.assertRaises((ValueError, sqlite3.DatabaseError)):
                backup.verify_archive(archive)
            make_archive(bad_path='../outside')
            with self.assertRaises(ValueError):
                backup.verify_archive(archive)

    def test_backup_rejects_certificate_links_escaping_archive_and_missing_acme_config(self):
        spec = importlib.util.spec_from_file_location('mailu_backup', ASSETS / 'backup.py')
        backup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(backup)
        with tempfile.TemporaryDirectory() as temporary:
            archive = Path(temporary) / 'unsafe.tar.gz'
            for target in ('../../../../etc/passwd', '/etc/passwd'):
                with self.subTest(target=target):
                    with tarfile.open(archive, 'w:gz') as tar:
                        # Supply required filenames so the test reaches link validation.
                        for name in ('data/admin/main.db', 'data/webmail/roundcube.db',
                                     'compose/compose.yaml', 'secrets/mailu.env',
                                     'letsencrypt/renewal/mx.ozero.com.conf',
                                     'letsencrypt/live/mx.ozero.com/privkey.pem'):
                            tar.addfile(tarfile.TarInfo(name), io.BytesIO(b''))
                        link = tarfile.TarInfo('letsencrypt/live/mx.ozero.com/fullchain.pem')
                        link.type = tarfile.SYMTYPE
                        link.linkname = target
                        tar.addfile(link)
                    with self.assertRaisesRegex(ValueError, 'Unsafe link'):
                        backup.verify_archive(archive)
            with tarfile.open(archive, 'w:gz') as tar:
                for name in ('data/admin/main.db', 'data/webmail/roundcube.db',
                             'compose/compose.yaml', 'secrets/mailu.env'):
                    tar.addfile(tarfile.TarInfo(name), io.BytesIO(b''))
            with self.assertRaisesRegex(ValueError, 'Incomplete Mailu backup: letsencrypt'):
                backup.verify_archive(archive)

    def test_archive_link_resolution_rejects_cycles_missing_targets_and_alias_escape(self):
        spec = importlib.util.spec_from_file_location('mailu_backup', ASSETS / 'backup.py')
        backup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(backup)
        cases = [({'link': 'link'}, 'link', 'Cyclic'),
                 ({'a': 'b', 'b': 'a'}, 'a', 'Cyclic'),
                 ({'link': 'missing'}, 'link', 'Dangling'),
                 ({'alias': '.', 'dir/link': '../alias/../outside', 'outside': None},
                  'dir/link', 'Unsafe'),
                 ({'link': '/etc/passwd'}, 'link', 'Unsafe')]
        for links, name, error in cases:
            with self.subTest(links=links):
                members = {}
                for item_name, target in links.items():
                    member = tarfile.TarInfo(item_name)
                    if target is not None:
                        member.type = tarfile.SYMTYPE
                        member.linkname = target
                    members[item_name] = member
                with self.assertRaisesRegex(ValueError, error):
                    backup.resolve_archive_path(name, members)

    def test_recovery_only_starts_recorded_services_and_preserves_state_on_failure(self):
        spec = importlib.util.spec_from_file_location('mailu_backup', ASSETS / 'backup.py')
        backup = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(backup)
        with tempfile.TemporaryDirectory() as temporary:
            state = Path(temporary) / 'maintenance.json'
            with patch.object(backup.subprocess, 'run') as start:
                backup.restore_recorded_services(state)
            start.assert_not_called()
            state.write_text(json.dumps({'services': ['front', 'admin']}), encoding='utf-8')
            with patch.object(backup.subprocess, 'check_output', return_value='front\nadmin\nimap\n'), \
                 patch.object(backup.subprocess, 'run') as start:
                backup.restore_recorded_services(state)
            self.assertFalse(state.exists())
            command = start.call_args.args[0]
            self.assertEqual(command[command.index('start'):],
                             ['start', '--wait', '--wait-timeout', '480', 'front', 'admin'])
            state.write_text(json.dumps({'services': ['front']}), encoding='utf-8')
            with patch.object(backup.subprocess, 'check_output', return_value='front\nadmin\n'), \
                 patch.object(backup.subprocess, 'run', side_effect=subprocess.CalledProcessError(1, ['docker'])):
                with self.assertRaises(subprocess.CalledProcessError):
                    backup.restore_recorded_services(state)
            self.assertTrue(state.exists(), 'Failed recovery must preserve the restart record')
            state.write_text(json.dumps({'services': ['--all']}), encoding='utf-8')
            with patch.object(backup.subprocess, 'run') as start:
                with self.assertRaises(ValueError):
                    backup.restore_recorded_services(state)
            start.assert_not_called()
            self.assertTrue(state.exists())

    def test_rendered_compose_exposes_only_required_endpoints_and_limits_resources(self):
        self.assertTrue((ASSETS / 'compose.yaml').exists(), 'Mailu Compose artifact missing')
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / 'compose').mkdir()
            (root / 'secrets').mkdir()
            shutil.copy(ASSETS / 'compose.yaml', root / 'compose' / 'compose.yaml')
            shutil.copy(ASSETS / 'mailu.env.example', root / 'secrets' / 'mailu.env')
            env = dict(os.environ, MAILU_ROOT=root.as_posix(), DOCKER_CONFIG=str(root))
            rendered = subprocess.run(
                ['docker', 'compose', '-f', str(root / 'compose' / 'compose.yaml'),
                 'config', '--format', 'json'], env=env, check=True, capture_output=True, text=True)
            config = json.loads(rendered.stdout)
        services = config['services']
        public = {(p['host_ip'], int(p['published']), p['target'])
                  for service in services.values() for p in service.get('ports', [])}
        self.assertEqual(public, {('127.0.0.1', 18081, 443),
                                 *{('138.197.105.78', port, port) for port in (25, 465, 587, 993)}})
        for name, service in services.items():
            with self.subTest(service=name):
                self.assertRegex(service['image'], r'@sha256:[a-f0-9]{64}$')
                self.assertLessEqual(int(service['mem_limit']), 512 * 1024 ** 2)
                self.assertEqual(service['restart'], 'unless-stopped')
                self.assertEqual(service['logging']['options']['max-file'], '3')
                self.assertNotIn('/var/run/docker.sock', str(service.get('volumes', [])))
                self.assertFalse(service.get('privileged', False))
        self.assertLessEqual(sum(int(s['mem_limit']) for s in services.values()), 2 * 1024 ** 3)
        mail = services['smtp']['environment']
        self.assertEqual(mail['RELAYNETS'], '')
        self.assertEqual(mail['OUTBOUND_TLS_LEVEL'], 'secure')
        self.assertEqual(mail['RELAYHOST'], '[email-smtp.ap-southeast-2.amazonaws.com]:2587')
        self.assertEqual(mail['REAL_IP_FROM'], '192.168.203.1/32')
        self.assertEqual(mail['TLS_FLAVOR'], 'cert')
        self.assertEqual(mail['ANTIVIRUS'], 'none')
        self.assertEqual(mail['SCAN_MACROS'], 'False')
        self.assertNotIn('antivirus', services)
        self.assertTrue(config['networks']['webmail']['internal'])


if __name__ == '__main__':
    unittest.main()
