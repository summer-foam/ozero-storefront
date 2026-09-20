"""Certificate orchestration tests; Docker/ACME is an external boundary."""
import importlib.util
from pathlib import Path
import subprocess
import unittest
from unittest.mock import patch

SOURCE = Path(__file__).resolve().parents[2] / 'deploy/mailu/renew_cert.py'


class MailuCertificateRenewalTests(unittest.TestCase):
    def setUp(self):
        self.assertTrue(SOURCE.exists(), 'Certificate renewal implementation missing')
        spec = importlib.util.spec_from_file_location('mailu_cert_renew', SOURCE)
        self.renewal = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.renewal)

    def test_acme_failure_is_propagated_and_cannot_install_a_certificate(self):
        failure = subprocess.CalledProcessError(7, ['docker', 'run'])
        with patch.object(self.renewal.subprocess, 'run', side_effect=failure) as boundary:
            with self.assertRaises(subprocess.CalledProcessError) as caught:
                self.renewal.renew_certificate()
        self.assertEqual(caught.exception.returncode, 7)
        self.assertEqual(boundary.call_count, 1)
        self.assertTrue(boundary.call_args.kwargs['check'])

    def test_success_uses_pinned_acme_image_and_passes_public_chain_to_sync(self):
        with patch.object(self.renewal.subprocess, 'run') as boundary:
            self.renewal.renew_certificate()
        self.assertEqual(boundary.call_count, 2)
        command = boundary.call_args_list[0].args[0]
        self.assertIn('certbot/certbot@sha256:f70ad0adbb7e117f0fe42a63c553f28ea451edabc0148757b6efcd9735acaa20', command)
        self.assertIn('/srv/mailu/letsencrypt:/etc/letsencrypt', command)
        self.assertIn('/srv/mailu/acme-logs:/var/log/letsencrypt', command)
        self.assertIn('/opt/1panel/www/sites/mailu/acme:/var/www/acme', command)
        self.assertEqual(command[command.index('renew'):],
                         ['renew', '--non-interactive', '--cert-name', 'mx.ozero.com',
                          '--webroot', '--webroot-path', '/var/www/acme'])
        self.assertEqual(boundary.call_args_list[1].args[0],
                         ['/usr/bin/python3', '/srv/mailu/compose/sync_cert.py',
                          '/srv/mailu/letsencrypt/live/mx.ozero.com/fullchain.pem',
                          '/srv/mailu/letsencrypt/live/mx.ozero.com/privkey.pem'])
        self.assertTrue(all(call.kwargs['check'] for call in boundary.call_args_list))

    def test_certificate_install_failure_is_not_reported_as_success(self):
        failure = subprocess.CalledProcessError(2, ['sync_cert.py'])
        with patch.object(self.renewal.subprocess, 'run', side_effect=[None, failure]):
            with self.assertRaises(subprocess.CalledProcessError) as caught:
                self.renewal.renew_certificate()
        self.assertEqual(caught.exception.returncode, 2)


if __name__ == '__main__':
    unittest.main()
