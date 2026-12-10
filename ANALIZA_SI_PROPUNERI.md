# Analiza aplicației PCS și propuneri

**Data revizuirii:** 9 decembrie 2026<br>
**Domeniu:** analiză statică a codului și documentației din workspace<br>
**Verificări rulate după remedieri:** build server, sintaxă pentru scripturile noi, validatorul configurației de producție și readiness local au trecut. Testele nu au fost rerulate în această etapă.

## Rezumat

PCS este o aplicație full-stack pentru administrarea și publicarea funcționalităților platformei: client React și TypeScript, server Node.js cu adaptoare Express și Fastify, PostgreSQL prin Prisma și servicii opționale de infrastructură. Rutele API folosesc un registry comun pentru ambele adaptoare.

Documentația și codul arată că proiectul are deja controale consistente pentru autentificare, securizarea uploadurilor, deployment, observabilitate și teste. Au fost aplicate remedieri pentru compresie, backup/restore și validarea politicii de retenție. Rămân dependente de decizii sau verificări de operare:

1. Definirea și implementarea fluxurilor de retenție, export, rectificare și ștergere a datelor personale.
2. Obținerea aprobării pentru duratele și temeiurile de retenție; până atunci nu rulează ștergeri automate.
3. Executarea unui backup și a unui restore drill pe stocare și bază izolată în mediul de operare.
4. Pornirea/verificarea Prometheus în mediul țintă și confirmarea vizibilității regulilor și țintei PCS.

Nu atribui un scor general: workspace-ul nu oferă măsurători uniforme care să susțină o notă numerică de tipul celei din raportul precedent.

## Actualizare operațională — 10 decembrie 2026

Producția verificată rulează cele trei servicii PCS prin systemd din `/var/www/pcp-v2`, cu artefacte sub `.releases`. Scriptul `deploy:production`, validatorul, README-ul și runbook-ul au fost aliniate la acest model; referințele PM2 din verificarea de mai jos descriu starea observată la analiza din 9 decembrie și sunt istorice. Sintaxa scripturilor a fost verificată, iar verificarea read-only a confirmat că unitățile active corespund tiparului de cale așteptat. Nu s-a rulat deploy și nu s-au repornit servicii.

## Constatări confirmate

### Arhitectură și livrare

- Endpoint-urile API sunt declarate în `server/src/appCore/apiRouteRegistry.ts` și folosite de adaptoarele Express și Fastify. Ghidul este în [docs/api-routing.md](docs/api-routing.md).
- Proiectul separă clientul și serverul în workspaces npm. Clientul folosește React, TypeScript, Vite și TanStack Query; serverul folosește Node.js, TypeScript, Prisma și PostgreSQL.
- Scriptul de producție construiește clientul într-un director de release, aplică migrările și rulează verificări post-deploy. Runbook-ul documentează și limitele rollbackului pentru migrări forward-only: [docs/runbook.production.md](docs/runbook.production.md).

### Securitate

- Codul include autentificare cu refresh tokens, politici de acces, rate limiting, logare structurată și headere de securitate.
- Configurația HSTS și upgrade-ul cererilor la HTTPS depind de `forceHttpsUpgrade`; valoarea efectivă trebuie verificată în configurația mediului de producție.
- Validatorul de pre-deploy cere acum explicit `FORCE_HTTPS_UPGRADE=true` în production, astfel încât release-ul să eșueze dacă HSTS/upgrade-ul HTTPS sunt dezactivate.
- Configurația de producție verifică secretele obligatorii, limitează `TRUST_PROXY`, validează baza de date și cere ClamAV activ pentru uploadurile media.
- Roadmap-ul de conformitate spune explicit că retenția, exportul GDPR și ștergerea/rectificarea datelor nu constituie încă un flux complet. Acesta este un risc de produs și guvernanță care merită tratat separat de controalele tehnice deja existente: [docs/security-compliance-roadmap-p1.md](docs/security-compliance-roadmap-p1.md).

### Testare

- La inventarierea fișierelor din `server/src/tests` și `client/src` au rezultat **61 de fișiere de test pentru server** și **50 pentru client**. Acesta este numărul fișierelor, nu o măsură a acoperirii codului sau a calității testelor.
- Există teste client pentru pagini, hook-uri și componente, precum și teste server de unitate, integrare și compatibilitate între adaptoare.
- `npm run test:client`: **50 fișiere trecute, 258 teste trecute**.
- `npm run test:unit`: **57 teste trecute**; comanda a generat Prisma Client și a compilat serverul înainte de rularea testelor.
- Testele de integrare, E2E și browser full-stack nu au fost rulate în această verificare.

### Performanță și date

- Express folosește middleware-ul `compression` cu prag de dimensiune. Fastify activează acum compresia globală `gzip` pentru răspunsuri de cel puțin 1 KB, cu nivelul 6 și decomprimarea cererilor păstrată. Pluginul a fost actualizat de la `@fastify/compress` 8.3.1 la 9.3.1, care include corecții ulterioare pentru fluxurile de compresie.
- Există o strategie de indexare și migrări SQL pentru căutări, sortări, filtre și joburi de mentenanță. Prin urmare, recomandarea generică anterioară de a adăuga indexuri de bază nu mai este justificată fără măsurători sau planuri de execuție noi: [DATABASE_INDEXING_STRATEGY.md](DATABASE_INDEXING_STRATEGY.md).
- Nu există în acest raport măsurători de latență, throughput, dimensiune de bundle sau utilizare a bazei de date. Optimizările suplimentare ar trebui conduse de metrici și profiling.

### Observabilitate și operare

- Sunt prezente integrarea OpenTelemetry, exportul de trace-uri OTLP și o configurație Jaeger. Documentația implementării avertizează că referințele istorice la detectarea N+1 nu mai descriu comportamentul actual: [OTEL_IMPLEMENTATION_SUMMARY.md](OTEL_IMPLEMENTATION_SUMMARY.md).
- Există dashboard Grafana și reguli Prometheus pentru latență, eșecuri de autentificare, refresh și email: [monitoring/prometheus/alerts.pcs.yml](monitoring/prometheus/alerts.pcs.yml).
- Runbook-ul și README-ul Prometheus documentează acum verificarea readiness, a regulilor încărcate și a țintei PCS. Decizia este ca alertele să fie vizibile în Prometheus; nu se trimite email/webhook. Prometheus nu rula pe `127.0.0.1:9090` în mediul acestei verificări, deci vizibilitatea efectivă nu a putut fi confirmată.
- Sunt disponibile comenzi de backup criptat și restore izolat, plus procedura operațională. Nu a fost creat niciun backup real și nu a fost rulat restore-ul, deoarece acestea ating date și necesită o parolă/țintă de backup stabilite de operator.

### Verificare configurație și disponibilitate

- `NODE_ENV=production node scripts/validate-production-config.mjs` a trecut. Validatorul a acceptat configurația din `server/.env`, a verificat alinierea variabilelor PM2/Docker și a primit răspunsul așteptat de la ClamAV.
- `GET http://127.0.0.1:4000/api/health/ready` a răspuns **HTTP 200** în mediul curent.
- PM2 **7.1.4** este instalat global. La verificare, lista PM2 era goală, deci nu existau procese gestionate ale căror variabile active să poată fi inspectate. Endpoint-ul local nu demonstrează singur că instanța publică folosește aceeași configurație sau același release.

## Remedieri aplicate

- **Compresie Fastify:** actualizat `@fastify/compress` la 9.3.1 și activat gzip global pentru răspunsuri de cel puțin 1 KB. Versiunea upstream include corecții ulterioare pentru premature close pe fluxuri comprimate; schimbarea a fost compilată, dar suita de teste nu a fost rerulată.
- **HTTPS în production:** preflight-ul refuză acum configurațiile cu `FORCE_HTTPS_UPGRADE` dezactivat.
- **Backup/restore:** `npm run db:backup` produce arhivă pg_dump criptată cu GPG/AES-256, verifică formatul și scrie checksum; `npm run db:restore:isolated` verifică arhiva și o restaurează numai într-o bază nouă cu nume de test/staging/restore, diferită de baza production. Am adăugat instrucțiuni în runbook.
- **Politică de retenție:** am adăugat un șablon de politică și validator fail-closed. Duratele sunt necompletate; scriptul nu șterge date și nu activează joburi. Până la aprobarea politicii rămân neimplementate fluxurile complete de export, rectificare și ștergere solicitată.
- **Prometheus:** documentația include verificarea regulilor/țintei și notează opțiunea fără notificări externe. Serviciul Prometheus nu era pornit local, deci verificarea operațională finală rămâne de făcut în mediul țintă.

## Propuneri prioritizate

### P1 — Date personale și conformitate (parțial remediat)

**Obiectiv:** reguli previzibile, auditate și aplicabile pentru datele membrilor, voluntarilor, consimțămintelor, documentelor și jurnalelor.

1. Stabiliți cu responsabilul de protecția datelor scopul și perioada de retenție pentru fiecare categorie de date.
2. Implementați un job idempotent care identifică înregistrările eligibile, respectă eventualele suspendări legale și înregistrează rezultatul fără a expune date inutile în loguri.
3. Definiți fluxurile de export, rectificare și ștergere/anonimizare, cu autorizare, audit și confirmare pentru operațiile sensibile.
4. Completați auditul accesului la date sensibile și al operațiilor refuzate, acolo unde analiza de risc și regulile aplicabile o cer.
5. Adăugați teste de integrare pentru eligibilitate, excluderi, idempotency, audit și păstrarea integrității referențiale.

**Criteriu de finalizare:** există politică aprobată, fluxuri implementate și testate, iar fiecare execuție de retenție poate fi explicată printr-un audit controlat.

### P1 — Backup și recuperare (scripturi implementate; exercițiu operațional restant)

**Obiectiv:** demonstrarea recuperării bazei de date, nu doar existența unui backup.

1. Documentați metoda și frecvența backupurilor, criptarea, locația, accesul, retenția și monitorizarea eșecurilor.
2. Stabiliți țintele RPO/RTO împreună cu proprietarul operațional al serviciului.
3. Adăugați o procedură de restaurare într-un mediu izolat, inclusiv validări de integritate și verificări funcționale minimale.
4. Programați exerciții de restore și consemnați data, durata, rezultatul și problemele întâlnite.
5. Corelați procedura cu migrările forward-only și pașii de rollback din runbook.

**Criteriu de finalizare:** o restaurare recentă este demonstrată și poate fi repetată de cel puțin o altă persoană decât autorul procedurii.

### P2 — Compresie și paritate între adaptoare (schimbare aplicată; test de regresie restant)

**Obiectiv:** înțelegerea impactului diferenței actuale dintre Express și Fastify.

1. Reproduceți problema documentată pentru răspunsurile Fastify comprimate și identificați dacă afectează o anumită rută, payload sau versiune runtime.
2. Măsurați payloadurile reprezentative cu și fără compresie: dimensiune transmisă, CPU și latență.
3. Dacă problema poate fi rezolvată fără efecte secundare, activați compresia și adăugați verificări de contract pentru corp, status, headere și encoding în ambele adaptoare.
4. Dacă nu, documentați decizia și configurați proxy-ul de producție să comprime răspunsurile unde este potrivit.

**Criteriu de finalizare:** comportamentul este măsurat și documentat, iar răspunsurile JSON rămân intacte în ambele adaptoare.

### P2 — Verificarea observabilității în producție (procedură adăugată; runtime neconfirmat)

**Obiectiv:** confirmarea faptului că semnalele configurate sunt colectate și acționabile.

1. Verificați dacă metricile și trace-urile ajung la colectoarele configurate și dacă datele sensibile sunt excluse sau redactate.
2. Confirmați că regulile Prometheus sunt încărcate și că alertele sunt livrate unei destinații urmărite de o persoană responsabilă.
3. Adăugați o verificare periodică a stării workerilor și a cozilor outbox, inclusiv vechimea celui mai vechi element restant.
4. Documentați pentru fiecare alertă severă cine răspunde și ce primă verificare trebuie făcută.
5. Evitați alerte bazate doar pe CPU sau praguri generice dacă nu există metrici și praguri calibrate pentru deploymentul real.

**Criteriu de finalizare:** un incident simulat produce o alertă vizibilă, iar responsabilul poate urma un runbook până la diagnostic.

## Recomandări vechi care nu mai sunt priorități noi

- **Creșterea inițială a testelor client:** există deja 50 de fișiere de test client. Următorul pas este măsurarea golurilor relevante și a fiabilității suitei, nu pornirea de la presupunerea unei acoperiri de circa 5%.
- **Adăugarea compresiei Express:** este deja configurată. Investigația rămasă privește Fastify și eventual compresia la proxy.
- **Introducerea OpenTelemetry/Jaeger:** integrarea și documentația există. Trebuie verificată funcționarea efectivă în mediul țintă.
- **Adăugarea indexurilor de bază:** proiectul are migrări și o strategie dedicată. Indexurile noi trebuie justificate de query-uri măsurate și planuri de execuție.
- **Adăugarea alertelor Prometheus:** există reguli de alertare. Rămâne de verificat încărcarea lor și livrarea alertelor.
- **Adăugarea documentației OpenAPI:** există ghiduri și o rută pentru documentația API în runbook. Calitatea și completitudinea contractului OpenAPI trebuie evaluate separat dacă devin o problemă concretă.

## Limitări

- Analiza este bazată pe fișierele prezente în workspace. Validatorul a verificat configurația locală din `server/.env`; lista PM2 era goală, iar mediul public de producție nu a fost verificat.
- Au fost rulate testele client și unitare ale serverului, precum și validatorul de producție. Nu au fost rulate testele de integrare, E2E sau browser full-stack, scanări de securitate, verificări separate ale schemelor SQL ori benchmarkuri.
- Numărul fișierelor de test nu este code coverage.
- Recomandările legale și perioadele de retenție trebuie aprobate de responsabilii organizației; raportul nu stabilește obligații juridice.
