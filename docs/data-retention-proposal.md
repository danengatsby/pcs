# Inventar și propunere pentru aprobarea retenției

**Stare: propunere de lucru, neaprobată.** Nu autorizează ștergeri, anonimizări sau modificări în producție. Responsabilul juridic/DPO și conducerea trebuie să confirme scopul, temeiul, evenimentul de început, durata, dispoziția și excepțiile pentru fiecare clasă înainte ca politica să devină `approved`.

Duratele sunt lăsate intenționat necompletate. Pentru fiecare categorie trebuie verificată legislația română aplicabilă, statutul organizației, obligațiile contabile/arhivistice, litigiile și drepturile terților. O perioadă generală pentru toate înregistrările ar fi nepotrivită.

| Clasă din șablon | Date și tabele identificate | Scopuri de verificat | Eveniment de început propus | Decizie necesară |
| --- | --- | --- | --- | --- |
| `user_accounts` | `users` (nume, email, rol, hash parolă) | autentificare și administrarea contului | închiderea contului sau ultima activitate relevantă | temei, perioadă după închidere, eliminarea contului și păstrarea relațiilor istorice |
| `authentication_security_events` | `auth_refresh_tokens`, `auth_revoked_tokens`, `auth_password_reset_tokens`, sesiuni MFA, `rate_limit_entries` | securitatea contului, prevenirea abuzului și investigarea incidentelor | expirarea/revocarea tokenului sau închiderea incidentului | ferestre tehnice distincte; IP-urile și user-agent-urile sunt date personale |
| `volunteer_applications` | `volunteers` (contact, județ/localitate, competențe, motivație, note, etichete și urmărire) | recrutare, selecție și coordonarea voluntarilor | închiderea candidaturii sau încetarea activității | perioade distincte pentru cereri respinse, active și note interne |
| `membership_records_and_events` | `membership_records`, `membership_events`, identificatori și istoric de statut/organizație | cerere, validare, calitatea de membru și guvernanță | retragere/respingere ori încetarea calității de membru | obligații din statut și lege, apărarea drepturilor și păstrarea unei evidențe minime |
| `political_activity_and_interests` | `mobilization_responses`, `mobilization_participants`, `congress_delegates`, candidaturi și jurnale de activitate | organizare, participare și administrarea activităților politice | încheierea activității sau revocarea participării | analiză Art. 9 GDPR: aceste date pot dezvălui opinii politice; justificare separată și acces limitat |
| `membership_financial_records` | `membership_dues` și documente/înregistrări financiare asociate unui membru | administrarea cotizațiilor și contabilitate | închiderea exercițiului financiar sau stingerea obligației | confirmarea termenelor de contabilitate/arhivare și separarea datelor ce pot fi eliminate |
| `communication_consents_and_dispatches` | `communication_consents`, `communication_dispatches`, destinatari și `mobilization_responses` cu preferințe | dovedirea și aplicarea opțiunilor de comunicare | retragerea consimțământului sau ultimul mesaj relevant | păstrarea minimă a dovezii retragerii; eliminarea intereselor și datelor de contact ne-necesare |
| `member_documents` | catalogul `member_documents`; fișiere individuale de caz pot fi stocate separat | publicarea documentelor și furnizarea de materiale membrilor | expirarea/retragerea documentului | separarea documentelor generale de atașamentele care conțin date despre persoane |
| `arbitration_records` | dosare, părți, probe, conflicte, decizii și apeluri | proceduri interne și constatarea/exercitarea/apărarea drepturilor | închiderea definitivă a dosarului | perioade și hold-uri specifice; analiză umană pentru date ale terților |
| `administrative_audit` | `admin_audit_log`, `admin_audit_outbox` | responsabilitate, securitate și investigarea accesului | data evenimentului sau încheierea investigației | retenție limitată și acces restricționat; nu copia payload-uri cu date inutile |
| `notification_outbox` | `notification_email_outbox` | livrarea mesajelor și tratarea erorilor | livrare finală/eșec definitiv | eliminarea payload-ului și erorilor după ce nu mai sunt necesare |
| `media_assets` | `news_media_assets`, fișiere publicate și metadate | ilustrarea știrilor și administrarea bibliotecii media | retragerea fișierului sau a articolului | identificarea fișierelor cu persoane; legături publice, copii și backupuri |
| `rights_requests` | `data_subject_requests` (inclusiv rezumatul intern al verificărilor, canalul/timpul transmiterii și checksum-ul exportului) și auditul aferent | primirea, verificarea, soluționarea și demonstrarea răspunsului la cereri | închiderea cererii și expirarea unui eventual hold | minimizarea identificatorilor și a notelor după închidere; perioada pentru dovada răspunsului poate diferi de datele operaționale |
| `website_analytics_visits` | `website_visit_sessions` (IP, țară aproximativă, pagini publice, sesiune pseudonimizată, consimțământ și indicator de înscriere) | statistici first-party ale vizitelor și evaluarea formularului public de înscriere | prima vizită din sesiunea de consimțământ | 15 zile alese pentru această funcție; verificarea informării, temeiului și compatibilității cu politica generală rămâne în sarcina responsabilului/DPO |
| `backups` | dumpuri, snapshoturi, copii externe și arhive de restaurare | continuitate și recuperare în caz de dezastru | crearea fiecărei copii | frecvență/rotație, criptare, locație, ștergere verificabilă și efectul restaurării asupra ștergerilor |

## Verificări înainte de aprobare

1. Confirmați că inventarul include toate bazele, fișierele, atașamentele, serviciile externe și copiile de backup.
2. Pentru fiecare scop, indicați temeiul Art. 6 și, unde datele dezvăluie opinii politice sau altă categorie specială, condiția separată din Art. 9.
3. Stabiliți evenimentul de început, perioada, dispoziția și excepțiile/Hold pentru fiecare flux, cu responsabil și calendar de revizuire.
4. Verificați compatibilitatea cu statutul organizației, cerințele contabile/arhivistice, procedurile de arbitraj și obligațiile legale românești.
5. Aprobați versiunea finală prin persoana competentă și înregistrați aprobarea; abia apoi definiți un dry-run separat pentru automatizare.

Șablonul și validatorul verifică doar completitudinea formală și existența unei aprobări declarate; ele nu certifică temeiul juridic.
