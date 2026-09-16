#!/usr/bin/env bash
set -euo pipefail

backup_root=/srv/backups/plunk
timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
temporary="$(mktemp -d "${backup_root}/.tmp.XXXXXX")"
target="${backup_root}/${timestamp}"

cleanup() {
  if [[ -d "$temporary" ]]; then
    rm -rf -- "$temporary"
  fi
}
trap cleanup EXIT

docker exec plunk-postgres pg_dump -U plunk -d plunk -Fc > "${temporary}/postgres.dump"
docker exec -i plunk-postgres pg_restore --list < "${temporary}/postgres.dump" > /dev/null
tar -C /srv/plunk/data -czf "${temporary}/application-data.tar.gz" app minio
tar -tzf "${temporary}/application-data.tar.gz" > /dev/null
(
  cd "$temporary"
  sha256sum postgres.dump application-data.tar.gz > SHA256SUMS
)
chmod 0700 "$temporary"
mv -- "$temporary" "$target"
trap - EXIT
find "$backup_root" -mindepth 1 -maxdepth 1 -type d -name '20??????T??????Z' -mtime +14 -exec rm -rf -- {} +
printf '%s\n' "$target"
