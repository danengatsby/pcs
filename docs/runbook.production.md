# PCS Production Runbook

Acest runbook standardizeaza release-ul pentru productie cu aceeasi ordine folosita in CI: build predictibil, smoke compilat pe artefactul rezultat, apoi deploy + verificari post-release.

## 1) Pre-deploy checks

Preconditii:
- `/var/www/pcp-v2/server/.env` configurat pentru production; fișierul nu se copiază din workspace și nu este rescris de deploy
- formularul de aderare nu necesita chei CAPTCHA; limitarea cererilor si campul-capcana raman active pe server
- `NEWS_MEDIA_CLAMAV_ENABLED=1`, `NEWS_MEDIA_CLAMAV_MODE=clamd` si profilul Docker `production` pornit pentru serviciul ClamAV
- `server/.env.production.example` copiat ca `server/.env` și completat cu valori reale
- Chromium pentru Playwright instalat pe host (`npx playwright install --with-deps chromium`, o singura data sau dupa actualizari Playwright)
- `TEST_DATABASE_URL` exportat catre o baza dedicata, cu `test` sau `testing` in nume
- baza production are nume distinct de orice baza `test`, `demo` sau `seed`; preflight-ul refuza configuratiile amestecate
- backup DB criptat, verificat și copiat în afara hostului înaintea release-urilor cu migrări SQL

Ruleaza local sau in CI pe un mediu non-productie:

```bash
npm ci
npm run lint
npm run build
npm run test:smoke:compiled
npm run test:integration
```

Criterii minime:
- lint fara warnings/errors
- build client + server verde
- smoke compilat verde
- integration tests verzi

Note:
- `npm run test:smoke:compiled` ruleaza pe artefactul deja compilat din `server/dist` si valideaza inclusiv HTML-ul public, bundle-ul JavaScript referit de acesta, `health`, `auth basic`, `members` si `admin volunteers`.
- smoke-ul compilat creeaza date temporare de test; nu il rula pe baza de date de productie.

## 2) Structura production și build output

Host-ul folosește două rădăcini distincte:
- workspace-ul cu sursa și scripturile de deploy: `/var/www/pcp`
- rădăcina runtime folosită de systemd: `/var/www/pcp-v2`

Unitățile active sunt `pcs-server.service`, `pcs-email-outbox-worker.service` și `pcs-admin-audit-outbox-worker.service`. Toate trebuie să aibă `WorkingDirectory=/var/www/pcp-v2`, iar `ExecStart` trebuie să indice un artefact server din `/var/www/pcp-v2/.releases/server/<release-id>`. Configurația secretă rămâne în `/var/www/pcp-v2/server/.env`; fiecare release server leagă configurația și dependențele instalate din `/var/www/pcp-v2/server` fără să le copieze în release.

Reguli active in proiect:
- buildurile locale folosesc `client/dist`; deploy-ul de productie nu scrie in directorul servit
- fiecare deploy construiește frontend-ul și serverul în directoare noi `.releases/client/<release-id>` și `.releases/server/<release-id>`
- API-ul și workerii sunt activați și reporniți exclusiv prin systemd; scriptul instalează drop-in-uri systemd cu `ExecStart` și `CLIENT_DIST_PATH` explicite
- înainte de build și restart, scriptul verifică unitățile active, `WorkingDirectory`, calea release-ului curent, utilizatorul de deploy și concordanța `package-lock.json`
- scriptul nu pornește procese PM2 și nu folosește `/var/www/pcs`
- frontend nu publica source maps (`sourcemap: false`)
- backend curata `server/dist` inainte de compilare (`rm -rf dist && tsc`)

Scop: reducere artefacte stale, reducere expunere cod sursa si output determinist la release.

## 3) Deploy prin systemd

Rulează deploy-ul ca utilizatorul serviciilor systemd (`ubuntu` pe hostul curent), din workspace-ul sursă. Utilizatorul trebuie să aibă `sudo` fără prompt pentru instalarea drop-in-urilor și comenzile `systemctl` folosite de script. Nu lansa comanda cu `sudo npm`, deoarece build-ul trebuie să folosească workspace-ul utilizatorului.

```bash
cd /var/www/pcp
npm ci
npm run deploy:production
```

Scriptul folosește `/var/www/pcp-v2` drept rădăcină runtime. `PCS_PRODUCTION_ROOT` poate indica o altă cale numai dacă unitățile systemd active și release-urile lor folosesc deja acea rădăcină. Configurația production trebuie să existe la `/var/www/pcp-v2/server/.env`; nu o copia din workspace și nu o suprascrie în deploy.

`npm run predeploy` este o verificare de host production, nu un pas CI generic. Rulată separat, indică explicit configurația și rădăcina runtime:

```bash
PCS_PRODUCTION_ROOT=/var/www/pcp-v2 npm run predeploy -- /var/www/pcp-v2/server/.env
```

Verificarea validează configurația fără a afișa valorile secrete, cele trei unități systemd active și răspunsul `PONG` al `clamd`. Scriptul de deploy refuză să continue dacă serviciile nu rulează din rădăcina și release-urile așteptate.

Ordine importanta:
- migrarea ruleaza dupa build si inainte de restart
- dupa migrare, deploy-ul cere inventar zero de date demo; curățarea este o operație explicită separată, fără ștergeri automate în deploy
- scriptul de migrari este forward-only si executa smoke checks DB dupa aplicare
- `npm run db:seed` functioneaza numai cu `NODE_ENV=test`, `DEMO_DATA_ALLOWED=1` si un `TEST_DATABASE_URL` al carui nume contine `test`/`testing`
- Acces nominal: configurează `AUTH_MFA_ENCRYPTION_KEY`, aplică migrarea 039 și înrolează administratorii înainte de restart. Datele demo sunt interzise în producție. Vezi `docs/admin-security.md`.
- `pcs-server`, `pcs-email-outbox-worker` și `pcs-admin-audit-outbox-worker` sunt unități systemd separate; workerii nu rulează în procesul API
- deploy-ul refolosește containerul existent `pcs-clamav`; dacă lipsește, îl pornește din Compose-ul rădăcinii production, nu din workspace-ul sursă
- build-ul frontend nu citeste secretele din `server/.env` si nu necesita chei de verificare externe
- `npm run deploy:production` execută: ClamAV, preflight, build în release-uri imutabile, migrații, actualizare drop-in-uri, restart systemd și smoke checks
- dupa smoke-ul bundle-ului, deploy-ul ruleaza Playwright contra instantei repornite si cere titlul public plus CTA-ul principal
- nu rula `npm run build --workspace client` direct peste directorul indicat de `CLIENT_DIST_PATH`
- drop-in-urile setează explicit `NODE_ENV=production`; aplicația trebuie să pornească fail-closed dacă lipsesc configurația obligatorie de autentificare sau protecțiile de producție
- API-ul refuza pornirea in production daca exista orice rand `is_demo=true`

Publicarea este separata de starea operationala:

- directorul public de voluntari si agregarea pe judete sunt eliminate (`GET /api/volunteers` si `GET /api/volunteers/by-county` raspund 404); inscrierea prin POST si lista oficiala de judete raman disponibile;
- `/api/stats` publica doar snapshot-ul national aprobat: totalul de voluntari este `null` sub 10 persoane (inclusiv zero) sau fara aprobare, iar peste prag se rotunjeste in jos la zeci (17 devine 10, 1264 devine 1260). Valoarea este un prag inferior, nu un total exact;
- nu sunt acceptate filtre teritoriale, pe rol/status sau pe date. Raspunsul nu include distributii, numaratori brute ori identificatori de persoane; metadatele descriu doar politica de publicare. Totalurile exacte raman in administrarea autentificata;

- salvarea unei stiri ca `published`/`scheduled`, a unei organizatii ca `active` sau a unui mandat ca `active` inregistreaza aprobatorul si momentul aprobarii;
- orice editare partiala care nu reconfirma starea publica revoca aprobarea, fail-closed;
- indicatorii sunt snapshot-uri, nu numaratori live. Dupa verificarea cifrelor, un presedinte real aproba explicit valorile dorite:

```bash
PUBLICATION_APPROVER_EMAIL=presedinte@example.ro \
PUBLIC_INDICATORS=volunteers,news,mobilization_responses \
PUBLICATION_APPROVAL_CONFIRM=APPROVE_REVIEWED_INDICATORS \
npm run publication:approve-indicators --workspace server
```

## 4) Smoke test post-deploy

Capacitatea actiunilor (migrarea `037_mobilization_waitlist.sql`):

- locurile sunt ocupate de participantii `confirmed`, `active`, `in_progress`, `reported` si `completed`; invitatiile, retragerile si lista de asteptare nu ocupa locuri;
- `availableSpots` reflecta disponibilitatea curenta, separat de snapshot-ul editorial `responseCount`; capacitatea `null` inseamna fara limita;
- inscrierea publica, confirmarile administrative si raspunsurile din portal blocheaza aceeasi actiune pe durata tranzactiei;
- la epuizarea locurilor, API-ul raspunde `409 MOBILIZATION_ACTION_FULL`; `joinWaitlist=true` permite salvarea unei participari `waitlisted`, numai la solicitarea persoanei;
- in administrare, persoanele in asteptare apar primele, in ordinea inscrierii. Dupa contactare, `Confirma locul` verifica din nou capacitatea. Retragerea/anularea elibereaza un loc; promovarea este manuala.

Verificari API:

```bash
curl -fsS http://127.0.0.1:4000/api/health/live
curl -fsS http://127.0.0.1:4000/api/health/ready
curl -fsSI http://127.0.0.1:4000/api-docs/
curl -fsS http://127.0.0.1:4000/api-docs.json | head -c 200
```

Verificari frontend public:

```bash
html="$(curl -fsS https://pcsen.online/)"
bundle="$(printf '%s' "$html" | sed -nE 's@.*src="(/assets/[^"]+\.js)".*@\1@p' | head -n 1)"
curl -fsS -o /dev/null -w '%{content_type}\n' "https://pcsen.online$bundle"
curl -fsS -o /dev/null -w '%{http_code}\n' https://pcsen.online/assets/does-not-exist.js
curl -fsSI https://pcsen.online/manifest_pcs.html
curl -fsSI https://pcsen.online/admin/volunteers
```

Bundle-ul trebuie sa raspunda cu `application/javascript`, iar asset-ul inexistent cu `404`, niciodata cu HTML-ul SPA.

Verificarea browser poate fi reluata separat cu:

```bash
TMPDIR=/var/tmp PCS_SMOKE_BASE_URL=https://pcsen.online npm run test:synthetic:public
```

Verificari functionale manuale:
- login admin
- admin members: cautare / filtre de baza
- admin volunteers: filtre (`county/locality/skills`), `Incarca mai multi`, `Edit`, `Salveaza`, `Export CSV`
- signup aderenti (flux complet + mesaj succes)

## 5) Observability checks

```bash
curl -fsS http://127.0.0.1:4000/api/metrics -H "Authorization: Bearer <METRICS_BEARER_TOKEN>" | head
```

Verifica in Grafana dashboard:
- p95 latency
- auth failures
- refresh failures
- email failures

Verifică și în Prometheus că serviciul este pregătit, regulile de alertare sunt încărcate și API-ul este scrape-uit:

```bash
curl -fsS http://127.0.0.1:9090/-/ready
curl -fsS 'http://127.0.0.1:9090/api/v1/rules?type=alert' \
  | jq -e '.data.groups[].rules[] | select(.type == "alerting")' >/dev/null
curl -fsS 'http://127.0.0.1:9090/api/v1/targets?state=active' \
  | jq -e '.data.activeTargets[] | select(.labels.job == "pcs-api" and .health == "up")' >/dev/null
```

Decizia operațională curentă este ca alertele să fie urmărite în Prometheus; nu este configurată livrarea lor către email sau webhook. Interfața Prometheus și dashboardul Grafana trebuie incluse în rutina de verificare a operatorului.

## 6) Backup criptat și exercițiu de restaurare

Pregătește în afara workspace-ului un director de backup pe un volum securizat și păstrează parola GPG într-un secret manager ori într-un fișier separat cu permisiuni `0400`/`0600`. Nu păstra parola lângă arhive.

```bash
PCS_BACKUP_DIR=/mnt/secure-backups/pcs \
PCS_BACKUP_PASSPHRASE_FILE=/etc/pcs-secrets/db-backup-passphrase \
npm run db:backup
```

Comanda folosește `pg_dump` din containerul PostgreSQL, criptează arhiva cu AES-256, verifică arhiva prin `pg_restore --list` și scrie un checksum SHA-256. Scriptul refuză directoare din workspace și fișiere de parolă cu permisiuni prea largi. Copiază apoi arhiva și checksum-ul pe stocarea off-site; păstrarea numai pe hostul aplicației nu protejează împotriva pierderii hostului.

După un backup local verificat, scriptul actualizează atomic starea operațională în `/var/www/pcp-v2/.ops/backup-status.json` (permisiuni `0600`). Restaurarea izolată actualizează aceeași stare numai după ce `pg_restore` s-a încheiat cu succes. Serviciul web citește doar momentele acestor două operații; nu citește arhivele sau parola. Dacă locația diferă, configurează `PCS_OPS_STATUS_FILE` atât pentru serviciu, cât și pentru comenzile de backup/restaurare. Copierea off-site nu este confirmată automat și rămâne de verificat separat.

Exersează restaurarea numai într-o bază izolată nouă, cu nume care include `restore`, `staging` sau `test`:

```bash
PCS_BACKUP_PASSPHRASE_FILE=/etc/pcs-secrets/db-backup-passphrase \
PCS_RESTORE_DATABASE=pcs_restore_drill \
PCS_RESTORE_CONFIRM=RESTORE_TO_ISOLATED_DATABASE \
npm run db:restore:isolated -- /mnt/secure-backups/pcs/<backup>.dump.gpg
```

Restaurarea verifică checksum-ul și formatul arhivei, refuză baza PostgreSQL de producție și creează baza izolată înainte de încărcarea datelor. După verificarea integrității și a duratei restaurării, elimină baza de exercițiu prin procedura DBA aprobată. Înregistrează rezultatul și actualizează țintele RPO/RTO.

## 7) Rollback

Atentie:
- migrarile SQL sunt forward-only; un rollback doar de cod este sigur numai daca versiunea anterioara ramane compatibila cu schema deja migrata
- daca release-ul a introdus schema incompatibila, rollback-ul real cere restore din backup/snapshot DB sau un forward-fix rapid

Rollback minim (schema compatibilă), pentru deploy-uri create de scriptul systemd:
1. Identifică `<release-id>` stabil din `.releases/server` și verifică existența perechii `.releases/client/<release-id>`.
2. Aplică drop-in-urile acelui release și repornește toate cele trei unități:

```bash
release_id=<release-id>
root=/var/www/pcp-v2
sudo install -D -m 0644 "$root/.releases/server/$release_id/systemd/pcs-server.conf" \
  /etc/systemd/system/pcs-server.service.d/zz-pcs-release.conf
sudo install -D -m 0644 "$root/.releases/server/$release_id/systemd/pcs-email-outbox-worker.conf" \
  /etc/systemd/system/pcs-email-outbox-worker.service.d/zz-pcs-release.conf
sudo install -D -m 0644 "$root/.releases/server/$release_id/systemd/pcs-admin-audit-outbox-worker.conf" \
  /etc/systemd/system/pcs-admin-audit-outbox-worker.service.d/zz-pcs-release.conf
sudo systemctl daemon-reload
sudo systemctl restart pcs-email-outbox-worker.service pcs-admin-audit-outbox-worker.service pcs-server.service
```

3. Confirmă că `systemctl show <unit> --property=ExecStart --value` indică release-ul ales și rulează smoke checks din secțiunea 4.

Pentru rollback-ul primei publicări prin acest script, release-ul anterior poate să nu aibă fișiere `systemd/*.conf`. În acest caz, elimină numai drop-in-urile `zz-pcs-release.conf` create de deploy, rulează `sudo systemctl daemon-reload` și repornește unitățile; systemd revine la configurația anterioară păstrată în celelalte drop-in-uri. Nu șterge drop-in-urile preexistente.

```bash
sudo rm -f /etc/systemd/system/pcs-server.service.d/zz-pcs-release.conf \
  /etc/systemd/system/pcs-email-outbox-worker.service.d/zz-pcs-release.conf \
  /etc/systemd/system/pcs-admin-audit-outbox-worker.service.d/zz-pcs-release.conf
sudo systemctl daemon-reload
sudo systemctl restart pcs-email-outbox-worker.service pcs-admin-audit-outbox-worker.service pcs-server.service
```

Rollback complet (schema incompatibila):
1. opreste traficul sau blocheaza write-urile
2. restaureaza snapshot-ul DB corespunzator release-ului anterior
3. redeployeaza artefactul anterior
4. reruleaza smoke tests din sectiunea 4

Nota:
- `server/.env` trebuie sa respecte validarile de productie pentru autentificare, baza de date si antivirus; variabilele istorice `CAPTCHA_*` / `VITE_CAPTCHA_*` nu mai sunt utilizate

## 8) Incident notes

La incident, documenteaza minim:
- timestamp UTC
- commit/release (`APP_RELEASE`, `APP_COMMIT_SHA`)
- simptom
- endpoint afectat
- actiune de mitigare
