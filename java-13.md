# RideShare · Java 13

## Pika e nisjes

- Faqja dhe skenari fiktiv: Lista e udhëtimeve `/` (Udhëtimet për AAB), me udhëtimet fiktive nga Neon. Pa hyrje, që kushtet të jenë të njëjta në çdo auditim.
- Pajisja ose emulimi, gjerësia, shfletuesi dhe versioni: Lighthouse 13.8.0 nga CLI (`npx lighthouse`), Chrome 158 headless, form factor **mobile**, ekran i emuluar **412 px**.
- Mënyra e nisjes, profili i rrjetit dhe gjendja e cache-it: `npm run build` + `next start -p 3100` lokalisht (i njëjti kompjuter dhe e njëjta bazë Neon për të gjitha matjet). Throttling `simulate`, profili i parazgjedhur mobile i Lighthouse. Storage pastrohet nga Lighthouse para çdo matjeje (`disableStorageReset: false`).
- Problemi që pashë dhe çfarë parashikova: Në auditimin e parë, `color-contrast` dështoi për **5** butonat "Shiko detajet". Teksti i bardhë mbi `#6788ff` ka kontrast **3.2:1**, ndërsa minimumi është 4.5:1. Në diell, në telefon, ky tekst lexohet keq. Parashikova që pas ndryshimit të ngjyrës Accessibility të shkojë nga 95 në 100 dhe që performanca të mos ndryshojë, sepse ndryshon vetëm një vlerë CSS.

## Matjet

Përdor të njëjtën metrikë me të njëjtën njësi dhe kushtet e mësipërme.

| Versioni | Commit | Metrika / njësia | Matja 1 | Matja 2 | Matja 3 | Mediana |
| --- | --- | --- | --- | --- | --- | --- |
| Para | `49b0274` | Accessibility (pikë /100) | 95 | 95 | 95 | 95 |
| Pas | commit-i i Java 13 (mbi `49b0274`) | Accessibility (pikë /100) | 100 | 100 | 100 | 100 |
| Para | `49b0274` | `color-contrast`: elemente që dështojnë | 5 | 5 | 5 | 5 |
| Pas | commit-i i Java 13 | `color-contrast`: elemente që dështojnë | 0 | 0 | 0 | 0 |

Kontroll që performanca nuk u prish (të njëjtat auditime):

| Versioni | Metrika | Matja 1 | Matja 2 | Matja 3 | Mediana |
| --- | --- | --- | --- | --- | --- |
| Para | Performance (pikë) | 90 | 86 | 86 | 86 |
| Pas | Performance (pikë) | 95 | 85 | 99 | 95 |
| Para | LCP (s) | 0.62 | 0.62 | 0.69 | 0.62 |
| Pas | LCP (s) | 0.71 | 0.62 | 0.74 | 0.71 |
| Para | CLS | 0 | 0 | 0 | 0 |
| Pas | CLS | 0 | 0 | 0 | 0 |
| Para | TBT (ms) | 416 | 543 | 551 | 543 |
| Pas | TBT (ms) | 271 | 594 | 109 | 271 |

## Ndryshimi

- Çfarë ndryshova dhe në cilin skedar: Vetëm `app/globals.css`, ku `--accent` u ndryshua nga `#6788ff` në `#4361ee` (5.02:1 me tekst të bardhë). Ngjyra e hover-it `--accent-hover` u ndryshua nga `#88a2ff` në `#3b5bdb` (5.67:1), që butoni të mos e humbë kontrastin kur preket ose kalohet me maus.
- Çfarë tregojnë matjet dhe çfarë mund të ketë ndikuar në to: Mediana e Accessibility u rrit **nga 95 në 100** dhe elementet me kontrast të dobët ranë **nga 5 në 0**, njësoj në të tri matjet. Performanca luhatet nga 85 në 99 edhe brenda të njëjtit version. TBT dhe LCP ndryshojnë nga matja në matje sepse matjet bëhen në kompjuterin tim, me procese të tjera në sfond, dhe me throttling të simuluar. Ndryshimi i një ngjyre nuk ndikon në kohë. Prandaj ndryshimin e medianës së Performance (86 → 95) **nuk** e shpjegoj me ndryshimin tim; është zhurmë e matjes. LCP dhe CLS mbetën praktikisht të njëjta.
- Lidhja e provës ose e pamjes pa të dhëna personale: Raportet e plota JSON dhe HTML janë në `docs/performance/para-1…3.report.*` dhe `pas-1…3.report.*`. Tabela gjenerohet me `node scripts/java13-matjet.mjs`.

Kontrolle të tjera nga i njëjti auditim (pas): `meta-viewport` kaloi (nuk ka `maximum-scale` ose `user-scalable=no`, pra nuk bllokohet zoom-i). `target-size` kaloi (butonat kanë `min-height: 44px`). `link-name` kaloi. Butonat kanë `:focus-visible` me kornizë të bardhë 3 px.

## Rasti 1 · Lista mbërrin më shpejt

- Filtri që provova dhe detajet që u hapën: Aplikacioni im nuk ka filtër qyteti. Lista `/` shfaq të gjitha udhëtimet. Matja ishte për accessibility, jo për shpejtësi. LCP mbeti afërsisht 0.6–0.7 s para dhe pas. **Nuk u krye ende:** hapja e detajeve në telefon pas ndryshimit.

## Rasti 2 · Pamja mbetet e qëndrueshme

- Pamja në telefon dhe çfarë ndodhi me butonin gjatë ngarkimit: CLS ishte `0` në të gjashtë matjet, pra butoni nuk lëviz gjatë ngarkimit. Faqja nuk ka imazhe. **Nuk u krye ende:** kontrolli në telefonin tim real dhe kalimi me tastierë (Tab) në ekran 360 px. Lighthouse i shënon këto si kontrolle manuale (`focusable-controls`, `logical-tab-order`).

## Rasti 3 · Optimizimi ruan saktësinë

- Kërkesa fiktive dhe numri i vendeve para/pas pranimit: Pas ndryshimit, `scripts/java12-prova.mjs` u ekzekutua sërish kundër serverit të ri. Kërkesa `K-18` te udhëtimi fiktiv `1201` u pranua dhe vendet shkuan nga `2` në `1`. Dalja e plotë është te `docs/java13-regresion.txt`.
- Çfarë ndodhi kur riprovova veprimin dhe kur hapa një llogari tjetër: Përsëritja e pranimit të `K-18` ktheu të njëjtin rezultat dhe vendet mbetën `1`. Udhëtarja tjetër (sesion i veçantë, fiktiv) mori `403` kur provoi të pranonte. Te gara për vendin e fundit (`1202`, 1 vend), herën e parë fitoi `K-21` (e nisura e dyta) dhe `K-20` mori `409`. Herën e dytë fitoi `K-22` dhe `K-23` mori `409`. Në të dyja rastet mbeti 1 pranim, 0 vende dhe 1 njoftim.
- Çfarë dështoi ose mbeti pa provuar: Provat u bënë me sesione të nënshkruara lokalisht (jo me hyrje reale GitHub) dhe pa telefon. Nuk u provua që kërkesa private nuk shfaqet te një llogari tjetër në UI. API-ja e kthen vetëm `kerkesaIme` për sesionin aktual, por këtë e di nga kodi dhe jo nga pamja.

## Dorëzimi

- Lidhja e Issue-t, pasi ta hapësh: https://github.com/arbenl/arbenl-mobile-assignments-2026-2027/issues/1277
- Çfarë korrigjova, nëse kërkoi korrigjim kontrolli: Asgjë. Kontrolli automatik ("Kontrolli automatik i dorëzimit") dha **2/2 kontrolle teknike kaluan** për versionin `996735a`, pra nuk kërkoi korrigjim.

Ndihma nga AI: Claude (Claude Code) ekzekutoi Lighthouse CLI, gjeti problemin e kontrastit në raport, propozoi ngjyrën dhe llogariti kontrastin. Bëri ndryshimin, rimatjen, skriptin e tabelës dhe draftin e raportit. Të gjithë numrat janë nga raportet JSON në `docs/performance/`.
