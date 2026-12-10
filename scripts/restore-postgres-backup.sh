#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd -P)"
container_name="${PCS_POSTGRES_CONTAINER:-pcs-postgres}"
backup_path="${1:-}"
restore_database="${PCS_RESTORE_DATABASE:-}"

fail() {
  printf '[restore] ERROR: %s\n' "$1" >&2
  exit 1
}

[[ -n "$backup_path" && -f "$backup_path" ]] || fail "Utilizare: PCS_BACKUP_PASSPHRASE_FILE=... PCS_RESTORE_DATABASE=pcs_restore_drill PCS_RESTORE_CONFIRM=RESTORE_TO_ISOLATED_DATABASE bash scripts/restore-postgres-backup.sh <backup.gpg>"
[[ -n "${PCS_BACKUP_PASSPHRASE_FILE:-}" && -f "$PCS_BACKUP_PASSPHRASE_FILE" && -s "$PCS_BACKUP_PASSPHRASE_FILE" ]] || \
  fail "Setează PCS_BACKUP_PASSPHRASE_FILE către fișierul privat cu parola de backup."
[[ "${PCS_RESTORE_CONFIRM:-}" == "RESTORE_TO_ISOLATED_DATABASE" ]] || \
  fail "Restaurarea cere PCS_RESTORE_CONFIRM=RESTORE_TO_ISOLATED_DATABASE."
[[ "$restore_database" =~ ^[a-z0-9_]+$ ]] || fail "PCS_RESTORE_DATABASE trebuie să fie un nume PostgreSQL simplu, cu litere mici."
[[ "$restore_database" =~ (^|_)(restore|staging|test)(_|$) ]] || \
  fail "Baza țintă trebuie să conțină restore, staging sau test în nume."

for command_name in docker gpg sha256sum node; do
  command -v "$command_name" >/dev/null 2>&1 || fail "Lipsește comanda necesară: $command_name."
done
passphrase_mode="$(stat -c '%a' "$PCS_BACKUP_PASSPHRASE_FILE")"
[[ "$passphrase_mode" == "400" || "$passphrase_mode" == "600" ]] || \
  fail "Fișierul parolei trebuie să aibă permisiunile 0400 sau 0600."

container_running="$(docker inspect --format '{{.State.Running}}' "$container_name" 2>/dev/null || true)"
[[ "$container_running" == "true" ]] || fail "Containerul PostgreSQL '$container_name' nu rulează."
production_database="$(docker exec "$container_name" printenv POSTGRES_DB)"
[[ "$restore_database" != "$production_database" ]] || fail "Baza țintă coincide cu baza de producție."

backup_dir="$(cd "$(dirname "$backup_path")" && pwd -P)"
backup_name="$(basename "$backup_path")"
[[ -f "$backup_path.sha256" ]] || fail "Lipsește checksum-ul: $backup_path.sha256"
(
  cd "$backup_dir"
  sha256sum --check --status "$backup_name.sha256"
) || fail "Checksum-ul backupului nu corespunde."

gpg --batch --quiet --pinentry-mode loopback \
  --passphrase-file "$PCS_BACKUP_PASSPHRASE_FILE" --decrypt "$backup_path" \
  | docker exec -i "$container_name" pg_restore --list >/dev/null || \
  fail "Parola nu corespunde sau backupul nu este o arhivă PostgreSQL validă."

database_created=0
cleanup_failed_restore() {
  local exit_code=$?
  if [[ "$exit_code" -ne 0 && "$database_created" -eq 1 ]]; then
    docker exec "$container_name" sh -c \
      'PGPASSWORD="$POSTGRES_PASSWORD" exec dropdb --if-exists --username="$POSTGRES_USER" "$1"' \
      sh "$restore_database" >/dev/null 2>&1 || true
  fi
  exit "$exit_code"
}
trap cleanup_failed_restore EXIT

docker exec "$container_name" sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" exec createdb --username="$POSTGRES_USER" "$1"' \
  sh "$restore_database"
database_created=1

gpg --batch --quiet --pinentry-mode loopback \
  --passphrase-file "$PCS_BACKUP_PASSPHRASE_FILE" --decrypt "$backup_path" \
  | docker exec -i "$container_name" sh -c \
      'PGPASSWORD="$POSTGRES_PASSWORD" exec pg_restore --exit-on-error --no-owner --no-acl --username="$POSTGRES_USER" --dbname="$1"' \
      sh "$restore_database"

database_created=0
trap - EXIT
if ! PCS_OPS_STATUS_FILE="${PCS_OPS_STATUS_FILE:-/var/www/pcp-v2/.ops/backup-status.json}" \
  node "$repo_root/scripts/update-ops-status.mjs" restore "$backup_name"; then
  printf '[restore] WARNING: baza izolată a fost restaurată, dar starea operațională nu a putut fi actualizată.\n' >&2
fi
printf '[restore] Restaurare verificată în baza izolată %s.\n' "$restore_database"
