"""Real filesystem checks for dual-destination certificate deployment."""
import importlib.util
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

SOURCE = Path(os.environ.get('MAILU_SYNC_SOURCE',
                            str(Path(__file__).resolve().parents[2] / 'deploy/mailu/sync_cert.py')))


class MailuCertificateSyncTests(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location('mailu_cert_sync', SOURCE)
        self.sync = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.sync)
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.destinations = [Path(self.temporary.name) / name for name in ('mailu', 'openresty')]
        for destination in self.destinations:
            version = destination / 'version-old'
            version.mkdir(parents=True)
            (version / 'cert.pem').write_bytes(b'old certificate')
            (version / 'key.pem').write_bytes(b'old key')
            (destination / 'current').symlink_to('version-old', target_is_directory=True)
            for name in ('cert.pem', 'key.pem'):
                (destination / name).symlink_to(Path('current') / name)
        self.targets = [['docker', 'exec', 'mailu'], ['docker', 'exec', 'openresty']]

    @unittest.skipIf(os.name == 'nt', 'Atomic directory symlink replacement requires POSIX; run on Linux')
    def test_matching_mailu_certificate_still_repairs_stale_openresty_pair(self):
        (self.destinations[0] / 'cert.pem').write_bytes(b'new certificate')
        (self.destinations[0] / 'key.pem').write_bytes(b'new key')
        with patch.object(self.sync, 'run', return_value=b''):
            self.sync.install_certificate_pair(b'new certificate', b'new key', self.destinations, self.targets)
        for destination in self.destinations:
            self.assertEqual((destination / 'cert.pem').read_bytes(), b'new certificate')
            self.assertEqual((destination / 'key.pem').read_bytes(), b'new key')

    @unittest.skipIf(os.name == 'nt', 'Atomic directory symlink replacement requires POSIX; run on Linux')
    def test_reload_failure_rolls_back_both_pairs(self):
        failed = False
        def docker(*command):
            nonlocal failed
            if command == ('docker', 'exec', 'openresty', 'nginx', '-s', 'reload') and not failed:
                failed = True
                raise subprocess.CalledProcessError(1, command)
            return b''
        with patch.object(self.sync, 'run', side_effect=docker):
            with self.assertRaises(subprocess.CalledProcessError):
                self.sync.install_certificate_pair(b'new certificate', b'new key', self.destinations, self.targets)
        for destination in self.destinations:
            self.assertEqual(os.readlink(destination / 'current'), 'version-old')
            self.assertEqual((destination / 'cert.pem').read_bytes(), b'old certificate')
            self.assertEqual((destination / 'key.pem').read_bytes(), b'old key')

    @unittest.skipIf(os.name == 'nt', 'Atomic directory symlink replacement requires POSIX; run on Linux')
    def test_configuration_test_failure_preserves_both_old_pairs(self):
        def docker(*command):
            if command == ('docker', 'exec', 'openresty', 'nginx', '-t'):
                raise subprocess.CalledProcessError(1, command)
            return b''
        with patch.object(self.sync, 'run', side_effect=docker):
            with self.assertRaises(subprocess.CalledProcessError):
                self.sync.install_certificate_pair(b'new certificate', b'new key', self.destinations, self.targets)
        for destination in self.destinations:
            self.assertEqual((destination / 'cert.pem').read_bytes(), b'old certificate')

    def test_validation_requires_events_hostname_before_any_installation(self):
        checked = []
        def openssl(*command):
            if '-checkhost' in command:
                hostname = command[command.index('-checkhost') + 1]
                checked.append(hostname)
                if hostname == 'marketmail-events.ozero.com':
                    raise subprocess.CalledProcessError(1, command)
            return b'fixture'
        with patch.object(self.sync, 'run', side_effect=openssl):
            with self.assertRaises(subprocess.CalledProcessError):
                self.sync.validate_certificate(Path('fullchain.pem'), Path('privkey.pem'))
        self.assertEqual(checked, ['mx.ozero.com', 'mail.ozero.com', 'marketmail-events.ozero.com'])

    def test_first_installation_failure_removes_new_active_links(self):
        empty = Path(self.temporary.name) / 'empty'
        def docker(*command):
            raise subprocess.CalledProcessError(1, command)
        with patch.object(self.sync, 'run', side_effect=docker):
            with self.assertRaises(subprocess.CalledProcessError):
                self.sync.install_certificate_pair(b'new certificate', b'new key', [empty], self.targets)
        self.assertFalse((empty / 'current').is_symlink())
        self.assertFalse((empty / 'cert.pem').is_symlink())
        self.assertFalse((empty / 'key.pem').is_symlink())


if __name__ == '__main__':
    unittest.main()
