#!/usr/bin/env bash
set -Eeuo pipefail

repo_root="$(cd "$(dirname "$0")/.." && pwd -P)"
cd "$repo_root"

log() {
  printf '[deploy] %s\n' "$1"
}

fail() {
  printf '[deploy] ERROR: %s\n' "$1" >&2
  exit 1
}

require_command() {
  command -v "$1" >/dev/null 2>&1 || fail "Comanda lipsă: $1"
}

production_root="$(printenv PCS_PRODUCTION_ROOT 2>/dev/null || true)"
if [[ -z "$production_root" ]]; then production_root="/var/www/pcp-v2"; fi
production_root="$(realpath -e "$production_root" 2>/dev/null)" || fail "Rădăcina production nu există."
[[ "$production_root" != "$repo_root" ]] || fail "Sursa și rădăcina production trebuie să fie directoare distincte."
[[ "$production_root" != *" "* ]] || fail "Calea production nu poate conține spații."

release_id="$(date -u +%Y%m%dT%H%M%SZ)-$$"
client_release_dir="$production_root/.releases/client/$release_id"
server_release_dir="$production_root/.releases/server/$release_id"
api_port="$(printenv PCS_PRODUCTION_PORT 2>/dev/null || true)"
if [[ -z "$api_port" ]]; then
  api_port="$(node - "$production_root/server/.env" <<'NODE'
const fs = require("node:fs");
const { parse } = require("dotenv");
const values = parse(fs.readFileSync(process.argv[2], "utf8"));
const port = values.PORT || "4000";
if (!/^[0-9]{1,5}$/.test(port)) process.exit(2);
process.stdout.write(port);
NODE
  )" || fail "Nu pot determina portul API din server/.env."
fi
[[ "$api_port" =~ ^[0-9]{1,5}$ ]] || fail "PCS_PRODUCTION_PORT trebuie să fie un port numeric."
(( api_port > 0 && api_port <= 65535 )) || fail "Portul API este în afara intervalului permis."
api_url="http://127.0.0.1:$api_port"
dropin_name="zz-pcs-release.conf"

for command_name in cmp cp curl date docker head id install ln mkdir node npm realpath sed seq sleep sudo systemctl tr; do
  require_command "$command_name"
done
sudo -n true >/dev/null 2>&1 || fail "Deploy-ul systemd cere sudo fără prompt pentru systemctl și instalarea drop-in-urilor."
[[ -f "$production_root/server/.env" ]] || fail "Lipsește configurația production din $production_root/server/.env."
[[ -f "$production_root/docker-compose.yml" ]] || fail "Lipsește docker-compose.yml din rădăcina production."
[[ -d "$production_root/node_modules" ]] || fail "Lipsesc dependențele runtime din rădăcina production."
[[ -d "$production_root/server/node_modules" ]] || fail "Lipsesc dependențele workspace-ului server din rădăcina production."
cmp -s "$repo_root/package-lock.json" "$production_root/package-lock.json" || \
  fail "package-lock.json din workspace nu corespunde celui din rădăcina production."

service_user="$(systemctl show pcs-server.service --property=User --value --no-pager)"
current_user="$(id -un)"
[[ -n "$service_user" && "$current_user" == "$service_user" ]] || \
  fail "Rulează deploy-ul ca utilizatorul systemd al serviciului ($service_user), cu sudo configurat."

assert_systemd_unit() {
  local unit="$1"
  local entrypoint="$2"
  local load_state
  local active_state
  local working_directory
  local exec_start
  local executable_path
  local release_root

  load_state="$(systemctl show "$unit" --property=LoadState --value --no-pager)"
  active_state="$(systemctl show "$unit" --property=ActiveState --value --no-pager)"
  working_directory="$(systemctl show "$unit" --property=WorkingDirectory --value --no-pager)"
  exec_start="$(systemctl show "$unit" --property=ExecStart --value --no-pager)"
  executable_path="$(printf '%s\n' "$exec_start" | sed -nE 's/.*argv\[\]=[^ ]+ ([^ ;]+).*/\1/p')"
  release_root="$production_root/.releases/server/"

  [[ "$load_state" == "loaded" ]] || fail "$unit nu este încărcat în systemd."
  [[ "$active_state" == "active" ]] || fail "$unit nu este activ."
  [[ "$working_directory" == "$production_root" ]] || \
    fail "$unit are WorkingDirectory diferit de $production_root."
  [[ -n "$executable_path" && "$executable_path" == *"$release_root"* && "$executable_path" == *"$entrypoint" && -f "$executable_path" ]] || \
    fail "$unit nu pornește un release server din $production_root/.releases."
}

assert_systemd_unit pcs-server.service "dist/index.js"
assert_systemd_unit pcs-email-outbox-worker.service "dist/scripts/emailOutboxWorker.js"
assert_systemd_unit pcs-admin-audit-outbox-worker.service "dist/scripts/adminAuditOutboxWorker.js"

start_clamav() {
  local container_state
  if docker inspect pcs-clamav >/dev/null 2>&1; then
    container_state="$(docker inspect --format '{{.State.Status}}' pcs-clamav)"
    if [[ "$container_state" == "running" ]]; then
      log "Refolosesc containerul ClamAV existent."
      return
    fi
    if [[ "$container_state" == "created" || "$container_state" == "exited" ]]; then
      log "Pornesc containerul ClamAV existent."
      docker start pcs-clamav >/dev/null
      return
    fi
    fail "Containerul pcs-clamav există, dar starea sa este $container_state."
  fi

  if docker compose version >/dev/null 2>&1; then
    log "Pornesc ClamAV din compose-ul production."
    docker compose --project-directory "$production_root" -f "$production_root/docker-compose.yml" --profile production up -d clamav
    return
  fi

  if command -v docker-compose >/dev/null 2>&1; then
    log "Pornesc ClamAV din compose-ul production."
    docker-compose -f "$production_root/docker-compose.yml" --profile production up -d clamav
    return
  fi

  fail "Docker Compose este necesar pentru a porni ClamAV din rădăcina production."
}

wait_for_clamav() {
  log "Aștept ClamAV healthy."
  for attempt in $(seq 1 60); do
    local status
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}running{{end}}' pcs-clamav 2>/dev/null || true)"
    if [[ "$status" == "healthy" || "$status" == "running" ]]; then return; fi
    if [[ "$status" == "unhealthy" ]]; then fail "ClamAV este unhealthy."; fi
    sleep 5
  done
  fail "Timeout la pornirea ClamAV."
}

smoke_check() {
  curl --fail --silent --show-error --max-time 10 "$api_url$1" >/dev/null
}

extract_frontend_entry() {
  sed -nE 's@.*src="(/assets/[^"]+\.js)".*@\1@p' | head -n 1
}

validate_client_release() {
  local entry_asset
  [[ -f "$client_release_dir/index.html" ]] || fail "Release-ul client nu conține index.html."
  entry_asset="$(extract_frontend_entry < "$client_release_dir/index.html")"
  [[ -n "$entry_asset" ]] || fail "index.html nu indică bundle-ul JavaScript principal."
  [[ -f "$client_release_dir$entry_asset" ]] || fail "Bundle absent din release: $entry_asset"
}

smoke_check_frontend() {
  local frontend_html
  local entry_asset
  local content_type
  local missing_asset_result
  local missing_asset_status
  local missing_asset_content_type
  local normalized_content_type
  local normalized_missing_content_type

  frontend_html="$(curl --fail --silent --show-error --max-time 10 "$api_url/")"
  entry_asset="$(printf '%s' "$frontend_html" | extract_frontend_entry)"
  [[ -n "$entry_asset" ]] || fail "HTML-ul public nu indică bundle-ul JavaScript principal."

  content_type="$(curl --fail --silent --show-error --max-time 10 --output /dev/null --write-out '%{content_type}' "$api_url$entry_asset")"
  normalized_content_type="$(printf '%s' "$content_type" | tr '[:upper:]' '[:lower:]')"
  [[ "$normalized_content_type" == application/javascript* ]] || \
    fail "Bundle-ul $entry_asset are Content-Type '$content_type', nu application/javascript."

  missing_asset_result="$(curl --silent --show-error --max-time 10 --output /dev/null --write-out '%{http_code} %{content_type}' "$api_url/assets/__pcs_missing_$release_id.js")"
  read -r missing_asset_status missing_asset_content_type <<< "$missing_asset_result"
  [[ "$missing_asset_status" == "404" ]] || \
    fail "Un asset inexistent a răspuns cu HTTP $missing_asset_status, nu 404."
  normalized_missing_content_type="$(printf '%s' "$missing_asset_content_type" | tr '[:upper:]' '[:lower:]')"
  [[ "$normalized_missing_content_type" != text/html* ]] || \
    fail "Un asset inexistent a primit eronat fallback-ul HTML al aplicației."
}

wait_for_api() {
  log "Aștept API ready."
  for attempt in $(seq 1 30); do
    if smoke_check "/api/health/ready"; then return; fi
    sleep 2
  done
  fail "API-ul systemd nu a devenit ready."
}

log "Verific runtime-ul systemd existent, calea production și dependențele."
log "Pornesc ClamAV."
start_clamav
wait_for_clamav

log "Rulez preflight-ul pe configurația production și unitățile systemd."
PCS_PRODUCTION_ROOT="$production_root" FORCE_HTTPS_UPGRADE=1 \
  npm run predeploy -- "$production_root/server/.env"

[[ ! -e "$server_release_dir" && ! -e "$client_release_dir" ]] || fail "Identificatorul release există deja."
mkdir -p "$server_release_dir" "$client_release_dir"

log "Construiesc serverul din workspace."
npm run build --workspace server
cp -a "$repo_root/server/dist" "$server_release_dir/dist"
cp "$repo_root/server/package.json" "$server_release_dir/package.json"
cp -a "$repo_root/server/sql" "$server_release_dir/sql"
ln -s "$production_root/server/.env" "$server_release_dir/.env"
ln -s "$production_root/server/node_modules" "$server_release_dir/node_modules"

log "Construiesc clientul în release-ul production: $client_release_dir"
npm run build:client:production -- --outDir "$client_release_dir" --emptyOutDir
validate_client_release

log "Aplic migrațiile din artefactul release."
(
  cd "$production_root"
  NODE_ENV=production FORCE_HTTPS_UPGRADE=1 node "$server_release_dir/dist/scripts/migrateDb.js"
)

log "Verific integritatea datelor production."
(
  cd "$production_root"
  NODE_ENV=production FORCE_HTTPS_UPGRADE=1 node "$server_release_dir/dist/scripts/assertProductionDataIntegrity.js"
)

mkdir -p "$server_release_dir/systemd"
cat > "$server_release_dir/systemd/pcs-server.conf" <<UNIT
[Service]
WorkingDirectory=$production_root
Environment=NODE_ENV=production
Environment=FORCE_HTTPS_UPGRADE=1
Environment=APP_RELEASE=$release_id
Environment=CLIENT_DIST_PATH=$client_release_dir
ExecStart=
ExecStart=/usr/local/bin/node $server_release_dir/dist/index.js
UNIT
cat > "$server_release_dir/systemd/pcs-email-outbox-worker.conf" <<UNIT
[Service]
WorkingDirectory=$production_root
Environment=NODE_ENV=production
Environment=APP_RELEASE=$release_id
ExecStart=
ExecStart=/usr/local/bin/node $server_release_dir/dist/scripts/emailOutboxWorker.js
UNIT
cat > "$server_release_dir/systemd/pcs-admin-audit-outbox-worker.conf" <<UNIT
[Service]
WorkingDirectory=$production_root
Environment=NODE_ENV=production
Environment=APP_RELEASE=$release_id
ExecStart=
ExecStart=/usr/local/bin/node $server_release_dir/dist/scripts/adminAuditOutboxWorker.js
UNIT

log "Activez release-ul prin drop-in-uri systemd."
sudo install -D -m 0644 "$server_release_dir/systemd/pcs-server.conf" \
  "/etc/systemd/system/pcs-server.service.d/$dropin_name"
sudo install -D -m 0644 "$server_release_dir/systemd/pcs-email-outbox-worker.conf" \
  "/etc/systemd/system/pcs-email-outbox-worker.service.d/$dropin_name"
sudo install -D -m 0644 "$server_release_dir/systemd/pcs-admin-audit-outbox-worker.conf" \
  "/etc/systemd/system/pcs-admin-audit-outbox-worker.service.d/$dropin_name"
sudo systemctl daemon-reload

log "Reporneasc workerii și API-ul prin systemd."
sudo systemctl restart pcs-email-outbox-worker.service
sudo systemctl restart pcs-admin-audit-outbox-worker.service
sudo systemctl restart pcs-server.service

assert_systemd_unit pcs-server.service "$server_release_dir/dist/index.js"
assert_systemd_unit pcs-email-outbox-worker.service "$server_release_dir/dist/scripts/emailOutboxWorker.js"
assert_systemd_unit pcs-admin-audit-outbox-worker.service "$server_release_dir/dist/scripts/adminAuditOutboxWorker.js"

log "Rulez smoke checks pe API și frontend."
wait_for_api
for path in /api/health/live /api/health/ready /api-docs.json; do smoke_check "$path"; done
smoke_check_frontend

log "Rulez verificarea sintetică a interfeței publice."
TMPDIR="${PCS_SMOKE_TMPDIR:-/var/tmp}" PCS_SMOKE_BASE_URL="$api_url" npm run test:synthetic:public

log "Deploy production systemd finalizat: $release_id"
