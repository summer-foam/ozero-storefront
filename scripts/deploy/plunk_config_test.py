import json
import os
import subprocess
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
PLUNK_DIR = ROOT / "deploy" / "plunk"
COMPOSE = PLUNK_DIR / "docker-compose.yml"
ENV_EXAMPLE = PLUNK_DIR / "plunk.env.example"
OPENRESTY_CONFIG = PLUNK_DIR / "openresty-mail.conf"
OPENRESTY_LEGACY_API = PLUNK_DIR / "openresty-legacy-api.conf"
OPENRESTY_CLOUDFLARE_IPS = PLUNK_DIR / "openresty-cloudflare-real-ip.conf"
SES_POLICY = PLUNK_DIR / "aws" / "plunk-ses-policy.json"
SNS_TOPIC_POLICY = PLUNK_DIR / "aws" / "plunk-sns-topic-policy.json"
TRACKING_DESTINATION = PLUNK_DIR / "aws" / "plunk-tracking-event-destination.json"
NO_TRACKING_DESTINATION = PLUNK_DIR / "aws" / "plunk-no-tracking-event-destination.json"
BACKUP_SERVICE = PLUNK_DIR / "systemd" / "plunk-backup.service"
BACKUP_TIMER = PLUNK_DIR / "systemd" / "plunk-backup.timer"
NUXT_CONFIG = ROOT / "nuxt.config.ts"

REQUIRED_SES_ACTIONS = {
    "ses:SetIdentityMailFromDomain",
    "ses:GetIdentityDkimAttributes",
    "ses:SendRawEmail",
    "ses:GetIdentityVerificationAttributes",
    "ses:VerifyDomainDkim",
    "ses:ListIdentities",
    "ses:SetIdentityFeedbackForwardingEnabled",
}


def read_env_example() -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in ENV_EXAMPLE.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        key, separator, value = line.partition("=")
        if separator:
            values[key] = value
    return values


def render_compose() -> dict[str, object]:
    environment = os.environ.copy()
    environment.update({
        "DB_PASSWORD": "test-db-password-not-for-production",
        "REDIS_PASSWORD": "test-redis-password-not-for-production",
        "JWT_SECRET": "test-jwt-secret-not-for-production",
        "AWS_SES_ACCESS_KEY_ID": "AKIATESTONLY",
        "AWS_SES_SECRET_ACCESS_KEY": "test-secret-access-key",
        "MINIO_ROOT_USER": "plunk-test",
        "MINIO_ROOT_PASSWORD": "test-minio-password",
        "S3_ACCESS_KEY_ID": "plunk-test",
        "S3_ACCESS_KEY_SECRET": "test-minio-password",
    })
    result = subprocess.run(
        [
            "docker", "compose", "--env-file", str(ENV_EXAMPLE),
            "-f", str(COMPOSE), "config", "--format", "json",
        ],
        cwd=ROOT,
        env=environment,
        capture_output=True,
        text=True,
        check=False,
    )
    if result.returncode != 0:
        raise AssertionError(f"docker compose config failed:\n{result.stderr}")
    return json.loads(result.stdout)


class PlunkDeploymentConfigTest(unittest.TestCase):
    def test_required_artifacts_exist(self) -> None:
        missing = [str(path.relative_to(ROOT)) for path in (
            COMPOSE,
            ENV_EXAMPLE,
            OPENRESTY_CONFIG,
            OPENRESTY_LEGACY_API,
            OPENRESTY_CLOUDFLARE_IPS,
            PLUNK_DIR / "backup.sh",
            BACKUP_SERVICE,
            BACKUP_TIMER,
        ) if not path.is_file()]
        self.assertEqual(missing, [], f"missing deployment artifacts: {missing}")

    def test_example_uses_sydney_sandbox_without_secrets(self) -> None:
        values = read_env_example()
        self.assertEqual(values["AWS_SES_REGION"], "ap-southeast-2")
        self.assertEqual(values["EMAIL_RATE_LIMIT_PER_SECOND"], "1")
        self.assertEqual(values["EMAIL_WORKER_CONCURRENCY"], "1")
        self.assertEqual(values["DASHBOARD_DOMAIN"], "marketmail.ozero.com")
        self.assertEqual(values["API_DOMAIN"], "marketmail-api.ozero.com")
        self.assertEqual(values["MAIL_FROM_SUBDOMAIN"], "notify")
        for key in (
            "DB_PASSWORD", "JWT_SECRET", "AWS_SES_ACCESS_KEY_ID",
            "AWS_SES_SECRET_ACCESS_KEY", "MINIO_ROOT_PASSWORD",
            "S3_ACCESS_KEY_SECRET",
        ):
            self.assertEqual(values[key], "", f"{key} must stay blank in the example")

    def test_compose_exposes_only_loopback_http_and_object_api(self) -> None:
        services = render_compose()["services"]
        self.assertEqual(set(services), {"plunk", "postgres", "redis", "minio", "ntfy"})
        ports = {
            name: service.get("ports", [])
            for name, service in services.items()
            if service.get("ports")
        }
        self.assertEqual(set(ports), {"plunk", "minio"})
        self.assertEqual(
            ports["plunk"],
            [{"mode": "ingress", "host_ip": "127.0.0.1", "target": 80, "published": "18080", "protocol": "tcp"}],
        )
        self.assertEqual(
            ports["minio"],
            [{"mode": "ingress", "host_ip": "127.0.0.1", "target": 9000, "published": "19000", "protocol": "tcp"}],
        )
        self.assertEqual(services["plunk"]["environment"]["SMTP_DOMAIN"], "localhost")
        self.assertEqual(services["plunk"]["environment"]["SMTP_ENABLED"], "false")
        self.assertEqual(
            services["plunk"]["healthcheck"]["test"],
            ["CMD-SHELL", "curl -fsS -H 'Host: marketmail-api.ozero.com' http://localhost/health >/dev/null"],
        )

    def test_compose_pins_images_and_bounds_resources_and_logs(self) -> None:
        services = render_compose()["services"]
        self.assertEqual(
            services["plunk"]["image"],
            "ghcr.io/useplunk/plunk@sha256:82784a77c97269a198778e6f5c50a4385356eee36d1b2928c281b9100ae2ec7a",
        )
        for name, service in services.items():
            self.assertNotIn(":latest", service["image"], f"{name} must not use latest")
            self.assertGreater(int(service.get("mem_limit", 0)), 0, f"{name} needs a memory limit")
            self.assertGreater(service.get("pids_limit", 0), 0, f"{name} needs a PID limit")
            self.assertEqual(service["logging"]["driver"], "json-file")
            self.assertEqual(service["logging"]["options"], {"max-file": "3", "max-size": "10m"})

    def test_only_loopback_published_services_have_an_edge_network(self) -> None:
        rendered = render_compose()
        self.assertTrue(rendered["networks"]["backend"]["internal"])
        self.assertFalse(rendered["networks"]["edge"].get("internal", False))
        for name in ("postgres", "redis", "ntfy"):
            self.assertEqual(set(rendered["services"][name]["networks"]), {"backend"})
        for name in ("plunk", "minio"):
            self.assertEqual(set(rendered["services"][name]["networks"]), {"backend", "edge"})

    def test_runtime_iam_policy_is_exactly_the_documented_ses_policy(self) -> None:
        policy = json.loads(SES_POLICY.read_text(encoding="utf-8"))
        self.assertEqual(policy["Version"], "2012-10-17")
        self.assertEqual(len(policy["Statement"]), 1)
        statement = policy["Statement"][0]
        self.assertEqual(statement["Effect"], "Allow")
        self.assertEqual(set(statement["Action"]), REQUIRED_SES_ACTIONS)
        self.assertEqual(statement["Resource"], "*")
        self.assertFalse(any(action == "*" or action.startswith(("iam:", "sns:")) for action in statement["Action"]))

    def test_sns_topic_policy_only_allows_ses_configuration_sets(self) -> None:
        policy = json.loads(SNS_TOPIC_POLICY.read_text(encoding="utf-8"))
        statements = policy["Statement"]
        self.assertEqual(len(statements), 2)
        source_arns = set()
        for statement in statements:
            self.assertEqual(statement["Effect"], "Allow")
            self.assertEqual(statement["Principal"], {"Service": "ses.amazonaws.com"})
            self.assertEqual(statement["Action"], "sns:Publish")
            self.assertEqual(
                statement["Resource"],
                "arn:aws:sns:ap-southeast-2:311916835469:plunk-ses-events",
            )
            conditions = statement["Condition"]["StringEquals"]
            self.assertEqual(conditions["AWS:SourceAccount"], "311916835469")
            source_arns.add(conditions["AWS:SourceArn"])
        self.assertEqual(source_arns, {
            "arn:aws:ses:ap-southeast-2:311916835469:configuration-set/plunk-tracking",
            "arn:aws:ses:ap-southeast-2:311916835469:configuration-set/plunk-no-tracking",
        })

    def test_ses_event_destinations_have_the_expected_tracking_split(self) -> None:
        tracking = json.loads(TRACKING_DESTINATION.read_text(encoding="utf-8"))
        no_tracking = json.loads(NO_TRACKING_DESTINATION.read_text(encoding="utf-8"))
        for destination in (tracking, no_tracking):
            self.assertTrue(destination["Enabled"])
            self.assertEqual(
                destination["SnsDestination"]["TopicArn"],
                "arn:aws:sns:ap-southeast-2:311916835469:plunk-ses-events",
            )
        self.assertEqual(set(tracking["MatchingEventTypes"]), {
            "SEND", "DELIVERY", "OPEN", "CLICK", "BOUNCE", "COMPLAINT",
        })
        self.assertEqual(set(no_tracking["MatchingEventTypes"]), {
            "SEND", "DELIVERY", "BOUNCE", "COMPLAINT",
        })

    def test_openresty_config_uses_wildcard_origin_cert_and_trusted_cf_ips(self) -> None:
        config = OPENRESTY_CONFIG.read_text(encoding="utf-8")
        trusted_ips = OPENRESTY_CLOUDFLARE_IPS.read_text(encoding="utf-8")
        self.assertIn("server_name marketmail.ozero.com;", config)
        self.assertIn("server_name marketmail-api.ozero.com;", config)
        self.assertIn("server_name mail.ozero.cc;", config)
        self.assertIn("server_name mail-api.ozero.cc;", config)
        self.assertIn("server_name mail-www.ozero.com;", config)
        self.assertIn("server_name mail-docs.ozero.com;", config)
        self.assertEqual(config.count("listen 443 ssl;"), 6)
        self.assertEqual(config.count("return 301 https://$host$request_uri;"), 6)
        self.assertEqual(config.count("ssl_certificate /www/sites/ozero.com/ssl/fullchain.pem;"), 4)
        self.assertEqual(config.count("ssl_certificate /www/sites/ozero.cc/ssl/fullchain.pem;"), 2)
        self.assertEqual(config.count("include /www/sites/plunk-mail/cloudflare-real-ip.conf;"), 6)
        self.assertEqual(config.count("proxy_set_header Host marketmail.ozero.com;"), 1)
        self.assertEqual(config.count("proxy_set_header Host marketmail-api.ozero.com;"), 2)
        self.assertIn("proxy_pass http://127.0.0.1:18080;", config)
        self.assertIn("proxy_pass http://127.0.0.1:19000;", config)
        self.assertNotIn("proxy_pass http://0.0.0.0", config)
        self.assertIn("real_ip_header CF-Connecting-IP;", trusted_ips)
        self.assertIn("set_real_ip_from 173.245.48.0/20;", trusted_ips)
        self.assertIn("set_real_ip_from 2c0f:f248::/32;", trusted_ips)

    def test_old_api_keeps_post_and_upload_routes_without_occupying_mailbox_host(self) -> None:
        legacy = OPENRESTY_LEGACY_API.read_text(encoding="utf-8")
        primary = OPENRESTY_CONFIG.read_text(encoding="utf-8")
        self.assertEqual(legacy.count("server_name mail-api.ozero.com;"), 2)
        https = legacy.split("listen 443 ssl;", 1)[1]
        self.assertNotIn("return 301", https)
        self.assertNotIn("return 302", https)
        self.assertIn("location ^~ /uploads/", https)
        self.assertIn("proxy_pass http://127.0.0.1:19000;", https)
        self.assertIn("proxy_pass http://127.0.0.1:18080;", https)
        self.assertEqual(https.count("proxy_set_header Host marketmail-api.ozero.com;"), 2)
        self.assertNotIn("server_name mail.ozero.com;", primary + legacy)

    def test_backup_timer_is_persistent_and_runs_the_reviewed_script(self) -> None:
        service = BACKUP_SERVICE.read_text(encoding="utf-8")
        timer = BACKUP_TIMER.read_text(encoding="utf-8")
        backup = (PLUNK_DIR / "backup.sh").read_text(encoding="utf-8")
        self.assertIn("ExecStart=/srv/plunk/backup.sh", service)
        self.assertIn("NoNewPrivileges=true", service)
        self.assertIn("OnCalendar=*-*-* 03:17:00 UTC", timer)
        self.assertIn("Persistent=true", timer)
        self.assertIn('-mtime +14', backup)
        self.assertIn('-name \'20??????T??????Z\'', backup)
        self.assertIn('sha256sum postgres.dump application-data.tar.gz', backup)
        self.assertNotIn('sha256sum "${temporary}/postgres.dump"', backup)

    def test_storefront_plunk_keys_are_server_only(self) -> None:
        source = NUXT_CONFIG.read_text(encoding="utf-8")
        private, public = source.split("    public: {", 1)
        self.assertGreaterEqual(private.count("plunkApiKey: ''"), 3)
        self.assertGreaterEqual(private.count("plunkWebhookSecret: ''"), 1)
        self.assertNotIn("plunkApiKey", public)
        self.assertNotIn("plunkWebhookSecret", public)
        for example in (ROOT / ".env.example", ROOT / ".env.development.example", ROOT / ".env.production.example"):
            self.assertNotIn("NUXT_PUBLIC_", "\n".join(line for line in example.read_text(encoding="utf-8").splitlines() if "PLUNK" in line))


if __name__ == "__main__":
    unittest.main()
