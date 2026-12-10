#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd -P)"
container_name="${PCS_POSTGRES_CONTAINER:-pcs-postgres}"

fail() {
  printf '[backup] ERROR: %s\n' "$1" >&2
  exit 1
}

[[ -n "${PCS_BACKUP_DIR:-}" ]] || fail "Setează PCS_BACKUP_DIR către un director securizat din afara aplicației."
[[ -n "${PCS_BACKUP_PASSPHRASE_FILE:-}" ]] || fail "Setează PCS_BACKUP_PASSPHRASE_FILE către fișierul privat cu parola de criptare."
[[ -f "$PCS_BACKUP_PASSPHRASE_FILE" && -s "$PCS_BACKUP_PASSPHRASE_FILE" ]] || fail "Fișierul parolei de backup lipsește sau este gol."

for command_name in docker gpg sha256sum realpath node; do
  command -v "$command_name" >/dev/null 2>&1 || fail "Lipsește comanda necesară: $command_name."
done

passphrase_mode="$(stat -c '%a' "$PCS_BACKUP_PASSPHRASE_FILE")"
[[ "$passphrase_mode" == "400" || "$passphrase_mode" == "600" ]] || \
  fail "Fișierul parolei trebuie să aibă permisiunile 0400 sau 0600."

backup_dir="$(realpath -m "$PCS_BACKUP_DIR")"
case "$backup_dir/" in
  "$repo_root/"*) fail "Directorul backup trebuie să fie în afara workspace-ului aplicației." ;;
esac
mkdir -p "$backup_dir"
chmod 700 "$backup_dir"

container_running="$(docker inspect --format '{{.State.Running}}' "$container_name" 2>/dev/null || true)"
[[ "$container_running" == "true" ]] || fail "Containerul PostgreSQL '$container_name' nu rulează."

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
archive_name="pcs-postgres-$timestamp.dump.gpg"
archive_path="$backup_dir/$archive_name"
temporary_path="$(mktemp "$backup_dir/.pcs-postgres-$timestamp.XXXXXX")"
cleanup() { rm -f "$temporary_path"; }
trap cleanup EXIT

[[ ! -e "$archive_path" ]] || fail "Backupul există deja: $archive_path"

docker exec "$container_name" sh -c \
  'PGPASSWORD="$POSTGRES_PASSWORD" exec pg_dump --format=custom --no-owner --no-acl --username="$POSTGRES_USER" --dbname="$POSTGRES_DB"' \
  | gpg --batch --yes --quiet --pinentry-mode loopback \
      --passphrase-file "$PCS_BACKUP_PASSPHRASE_FILE" \
      --symmetric --cipher-algo AES256 --output "$temporary_path"

# Decrypt and inspect the archive before publishing it under its final name.
gpg --batch --quiet --pinentry-mode loopback \
  --passphrase-file "$PCS_BACKUP_PASSPHRASE_FILE" --decrypt "$temporary_path" \
  | docker exec -i "$container_name" pg_restore --list >/dev/null

chmod 600 "$temporary_path"
mv "$temporary_path" "$archive_path"
trap - EXIT
(
  cd "$backup_dir"
  sha256sum "$archive_name" > "$archive_name.sha256"
)
chmod 600 "$archive_path" "$archive_path.sha256"
if ! PCS_OPS_STATUS_FILE="${PCS_OPS_STATUS_FILE:-/var/www/pcp-v2/.ops/backup-status.json}" \
  node "$repo_root/scripts/update-ops-status.mjs" backup "$archive_name"; then
  printf '[backup] WARNING: backupul verificat a fost creat, dar starea operațională nu a putut fi actualizată.\n' >&2
fi
printf '[backup] Backup criptat și verificat: %s\n' "$archive_path"
