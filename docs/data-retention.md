# Retenția și drepturile persoanelor vizate

## Starea curentă

Aplicația nu șterge automat date pe baza unor durate presupuse. Politica juridică trebuie aprobată înainte de activarea oricărui job de ștergere sau anonimizare.

`data-retention-policy.template.json` enumeră clasele de date care trebuie decise. `data-retention-proposal.md` mapează modelele aplicației în categorii și pregătește întrebările pentru DPO/juridic. Propunerea nu este o politică aprobată. Copiază șablonul într-un fișier securizat separat, completează scopul, temeiul, evenimentul de început, durata sau ciclul de revizuire, dispoziția și procedura de hold legal, apoi obține aprobarea responsabilului desemnat.

Validatorul blochează politicile neaprobate sau incomplete:

```bash
npm run data:retention:validate -- /cale/securizata/data-retention-policy.json
```

Validatorul verifică numai completitudinea și aprobarea declarată; nu verifică validitatea juridică a politicii și nu execută ștergeri. Nu include politica completată în repository dacă ea conține identități, justificări confidențiale sau informații operaționale sensibile.

## Gate-uri înainte de automatizare

Înainte de a activa un job de retenție, trebuie să existe:

1. Politică aprobată pentru toate clasele din șablon, inclusiv temei, moment de început și tratamentul hold-urilor legale.
2. Inventar al relațiilor dintre înregistrări și reguli de anonimizare/ștergere care păstrează integritatea istoricului și a auditului.
3. Raport dry-run cu numărul de înregistrări candidate, excluse și amânate; nicio modificare de date în această etapă.
4. Aprobare explicită a unei execuții controlate, audit append-only, idempotency și procedură de recuperare.
5. Teste de integrare pe date sintetice și smoke GDPR non-distructiv în staging.

Portalul autentificat poate înregistra și retrage solicitări; formularul public permite intake pentru persoane fără cont. Sesiunea contului și simpla completare a formularului nu dovedesc controlul adresei de email, deci toate solicitările rămân în așteptarea unei verificări umane. Registrul administrativ impune verificarea înainte de analiză/soluționare, păstrează termenul inițial de o lună și auditează accesul, decizia, hold-ul, prelungirea declarată și pregătirea exportului. Prelungirea o singură dată până la trei luni de la primire este disponibilă înaintea termenului inițial; personalul trebuie să fi notificat deja persoana și confirmă manual acest lucru în interfață. Aplicația nu trimite și nu verifică notificarea. Exportul de acces are manifest versiunea 1 și checksum SHA-256 înregistrat în audit și în solicitare; accesul nu poate fi marcat soluționat până când nu există export pregătit. Este un pachet de lucru pentru verificare umană, nu este trimis automat persoanei. Închiderea oricărui caz cere consemnarea internă a surselor verificate și acțiunilor, un rezumat al răspunsului, canalul folosit și confirmarea manuală a transmiterii; actorul și momentul sunt auditate. Cererile de rectificare și ștergere necesită evaluare și executare manuală de către personal; endpoint-urile nu modifică sau șterg automat înregistrările operaționale.

## Statistici first-party ale vizitelor

Contorul public din `public_visit_totals` păstrează o dată calendaristică și un total pe zi, după ora României. Serverul numără încărcările reușite ale paginilor publice ale aplicației, inclusiv reîncărcările și accesările fără acord. Navigarea internă fără reîncărcare, resursele statice, rutele private, cererile API și preîncărcările semnalate de browser sunt excluse. Cererile automate pot fi incluse. Nu se citesc cookie-uri pentru contor și nu se păstrează IP-uri, căi, momente individuale sau opțiuni de consimțământ în acest tabel. Totalurile zilnice se cumulează de la activare, independent de filtrul de înscriere și de ștergerea sesiunilor. Ultimele 15 zile includ ziua curentă și cele 14 zile calendaristice anterioare.

Colectarea detaliilor de sesiune este oprită până când vizitatorul acceptă explicit în interfață. După opt-in, aplicația înregistrează în baza activă IP-ul, paginile publice (fără query string sau fragment), țara aproximativă furnizată de proxy-ul de încredere și legătura cu înscrierea trimisă în aceeași sesiune de navigare. Nu se apelează un serviciu extern de geolocalizare. Cookie-ul cu identificator aleator este de sesiune și stochează numai hash-ul în baza de date; asocierea cu utilizatorul creat este folosită pentru marcarea înscrierii și exportul drepturilor. Sesiunile se șterg la 15 zile de la prima vizită; retragerea opt-in-ului șterge sesiunea curentă. Backupurile urmează regula separată de retenție și nu sunt curățate de acest job. Accesul la tabel este limitat prin capability și auditat. Durata de 15 zile este specifică acestei funcții; confirmarea ei în politica generală de retenție rămâne necesară.

Fluxul actual oferă intake public și autentificat, dar nu verificare prin email. Nu include notificare automată a prelungirii termenului, trimiterea efectivă a rezultatului sau rectificare/ștergere efectuată direct din caz. Canalul și transmiterea sunt atestate manual de operator, nu verificate tehnic de aplicație. Acestea trebuie închise înainte de a declara procesarea drepturilor complet automatizată.

## Backupurile

Backupurile bazei de date conțin date personale și trebuie criptate, păstrate separat de hostul aplicației și acoperite de o regulă de retenție aprobată. Backupul nu trebuie șters automat înainte de expirarea perioadei aprobate sau cât timp există un hold legal.
