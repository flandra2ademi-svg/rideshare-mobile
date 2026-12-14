# RideShare — Java 12 · Validimi dhe siguria mobile

## Çfarë ndërtova

Forcova rrugën ekzistuese të pranimit nga Java 10/11 (`POST /api/udhetimet/[id]/kerkesa`); nuk ndërtova rrugë të dytë. Ndryshimet:

- **Kërkesa duhet t'i përkasë udhëtimit të URL-së.** Migrimi `migrations/012-secure-accept.sql` shton `prano_kerkese(kerkesa, shofer, udhetimi)`. Funksioni bllokon kërkesën me `FOR UPDATE` vetëm nëse `udhetimi_id` përputhet, pastaj bllokon rreshtin e udhëtimit. Pas kësaj kontrollon pronarin, përsëritjen dhe vendet. Statusi `accepted`, `vende - 1` dhe njoftimi ruhen në të njëjtin transaksion, ose nuk ruhet asnjëri.
- **Validim i hyrjes para databazës.** ID-të pranohen vetëm si tekst me 1–18 shifra, pa zero në fillim, që të mos dalë jashtë `BIGINT` (më parë një ID me 20 shifra jepte 500). Kërkohet `Content-Type: application/json`, trupi duhet të jetë objekt dhe jo më i madh se 1 KB, dhe lejohen vetëm veprimet `create`/`accept`. Çdo gabim ka mesazh në shqip.
- **403 për shoferin pronar që kërkon vend në udhëtimin e vet** (më parë kthehej 404). Gjithashtu 409 kur udhëtimi nuk ka vende (më parë 404).
- **Përdoruesi merret vetëm nga sesioni NextAuth; pronari dhe vendet vetëm nga databaza.** Nga trupi lexohen vetëm `action` dhe `requestId`. Fushat `role`, `ownerId` ose `vende` të dërguara nga telefoni injorohen.

Fshehja e butonit "Prano" nuk mjafton, sepse kushdo mund ta thërrasë API-n drejtpërdrejt me `fetch` ose `curl`. Prandaj kontrolli bëhet në server dhe në databazë.

## Përgatitja

Provat i ekzekuton skripti `scripts/java12-prova.mjs` kundër Neon PostgreSQL (`DATABASE_URL` nga `.env.local`, që nuk publikohet) dhe kundër aplikacionit lokal `npm run build` + `next start -p 3100`. Migrimi 012 u aplikua në Neon me `node scripts/java12-prova.mjs --migrate`. Pas aplikimit ekzistojnë `prano_kerkese(bigint,text)` (e vjetra, për deploy-n aktual në Vercel) dhe `prano_kerkese(bigint,text,text)`.

Të dhënat fiktive (krijohen nga skripti dhe fshihen në fund):

| Roli | ID e profilit | Emri |
| --- | --- | --- |
| Shofer pronar | `990000001201` | Dritoni (test J12) |
| Udhëtare 1 | `990000001202` | Arta (test J12) |
| Udhëtare 2 | `990000001203` | Lira (test J12) |

- Udhëtimi `1201`: Ferizaj → AAB, 08:15, **2 vende** (rastet 1 dhe 2).
- Udhëtimi `1202`: Gjilan → AAB, 08:00, **1 vend** (rasti 3, rivendoset para çdo rendi).

**Sesionet:** tre sesionet e ndara janë cookie JWT të NextAuth që skripti i nënshkruan lokalisht me `AUTH_SECRET` të aplikacionit, një për secilin profil fiktiv. Serveri i lexon me `getServerSession` si çdo sesion tjetër. **Nuk janë hyrje reale me GitHub** dhe as dy dritare browser-i. Asnjë cookie, token ose sekret nuk printohet. Dalja e plotë është në `docs/java12-prova.txt`.

## Provat që bëra

### Rasti 1 · Pranimi i vlefshëm
- ID e udhëtimit dhe kërkesës, vendet para/pas: Udhëtimi `1201`, kërkesa `K-6` e Artës. Vendet: `2` para, `1` pas.
- Veprimi, përgjigjja reale dhe gjendja e ruajtur: Shoferi dërgoi `{"action":"accept","requestId":"6"}` dhe mori `200` me `{"kerkesa_id":"6","udhetimi_id":"1201","vende":1,"status":"accepted"}`. Në DB: kërkesa 6 `accepted`, `vende = 1`, `1` njoftim.
- Çfarë pa udhëtari pas rileximit: `GET` nga sesioni i Artës ktheu `vende: 1` dhe `kerkesaIme: {"id":"6","status":"accepted"}`.
- Përsëritja me të njëjtën ID dhe numri i vendeve: Pranimi i dytë i `K-6` ktheu `200` me të njëjtin rezultat (`vende: 1`). Në DB vendet mbetën `1` dhe njoftimet `1`. Nuk u konsumua vend i dytë.

### Rasti 2 · Serveri refuzon veprimin e palejuar
- Si e thirre veprimin nga sesioni i udhëtarit në projektin tënd: Lira krijoi kërkesën `K-7` te udhëtimi `1201`. Pastaj, me sesionin e Artës (udhëtare), skripti thirri `POST /api/udhetimet/1201/kerkesa` me `{"action":"accept","requestId":"7"}`. Thirrja u përsërit duke shtuar `role: "shofer"`, `ownerId: "990000001201"`, `vende: 99`.
- Kodi/mesazhi real, statusi dhe vendet e pandryshuara: Të dyja thirrjet morën `403` "Vetëm shoferi pronar i këtij udhëtimi mund ta pranojë kërkesën." Pas të gjitha provave, në DB `K-7` mbeti `pending` dhe vendet mbetën `1`.
- Prova pa sesion dhe me ID të pavlefshme; çfarë ndryshove:

  | Hyrja | Statusi real |
  | --- | --- |
  | Pa sesion | `401` "Duhet të jesh i kyçur." |
  | `requestId: "abc"` | `400` "ID-ja e kërkesës nuk është e vlefshme (vetëm shifra, 1–18)." |
  | `requestId: 5` (numër, jo tekst) | `400` (i njëjti mesazh) |
  | `requestId` me 20 shifra | `400` (më parë do të jepte 500 nga overflow i `BIGINT`) |
  | `K-7` me URL të udhëtimit `1202` | `404` "Kërkesa nuk u gjet në këtë udhëtim." |
  | `action: "delete"` | `400` |
  | JSON i prishur | `400` |
  | Trup > 1 KB | `413` |
  | `Content-Type: text/plain` | `415` |
  | Shoferi pronar kërkon vend te `1201` | `403` "Je shoferi i këtij udhëtimi; nuk mund të kërkosh vend në udhëtimin tënd." |

  Ndryshova validimin e ID-së (kufiri `BIGINT`), kontrollin e udhëtimit të kërkesës në SQL, kufirin e madhësisë/tipit të trupit dhe 403 për pronarin.

### Rasti 3 · Vendi i fundit, vetëm një fitues
- Udhëtim i ri me 1 vend dhe dy ID kërkesash në pritje: Udhëtimi `1202` me `1` vend. Rendi i parë: `K-8` (Arta) dhe `K-9` (Lira). Rendi i dytë, pas rivendosjes: `K-10` (Lira) dhe `K-11` (Arta).
- Si nise dy thirrje pa pritur përfundimin e së parës dhe ku verifikove mbivendosjen: Me sesionin e shoferit, `Promise.all` nisi dy `POST accept` njëkohësisht. Skripti ruan kohën e nisjes dhe të përfundimit të secilës thirrje dhe verifikon që intervalet mbivendosen. Rendi 1: `[10760, 10964]` ms dhe `[10761, 11374]` ms. Rendi 2: `[16289, 16499]` dhe `[16289, 16504]`. Rezultati ishte `mbivendosje: true` në të dyja.
- Dy përgjigjet reale, kërkesat e pranuara dhe vendet e ruajtura:
  - Rendi 1: `K-8` → `200` (`vende: 0`); `K-9` → `409` "Nuk ka më vende të lira. Rifresko faqen për gjendjen e re." DB: vetëm `K-8` `accepted`, `vende = 0`, `1` njoftim.
  - Rendi 2: `K-10` → `200`; `K-11` → `409`. DB: vetëm `K-10` `accepted`, `vende = 0`, `1` njoftim.
- Çfarë panë të dy udhëtarët pas rileximit; prova me rend të kundërt: Pas rileximit, fituesja pa `vende: 0` dhe kërkesën `accepted`. Humbësja pa `vende: 0` dhe kërkesën `pending`. Riprovimi i humbëses me 0 vende ktheu përsëri `409`. Në të dy rendet fitoi kërkesa e nisur e para. Kjo nuk garantohet, por numri i pranimeve ishte gjithmonë `1`.

Pse funksionon: thirrja e dytë pret te `SELECT … FROM udhetimet … FOR UPDATE` derisa e para të bëjë commit. Pastaj PostgreSQL ia jep rreshtin me `vende = 0`, prandaj ajo ngre `NUK_KA_VENDE`.

## Ku gjendet puna

- `app/api/udhetimet/[id]/kerkesa/route.ts`: leximi i sesionit (`identiteti(await auth())`), validimi i trupit dhe i ID-ve, dhe përkthimi i gabimeve në 400/401/403/404/409/413/415.
- `lib/kerkesa.ts`: `validoKerkeseId`, `krijoKerkese` (403 për pronarin, 409 pa vende) dhe `pranoKerkesen(kerkesaId, shoferId, udhetimiId)`.
- `migrations/012-secure-accept.sql`: funksioni `prano_kerkese` me tre argumente. Bllokon kërkesën dhe udhëtimin, kontrollon pronarin nga `udhetimet.shofer_id` dhe ndryshon statusin, vendet dhe njoftimin në një transaksion. `CHECK (vende >= 0)` ekzistonte tashmë (`udhetimet_vende_check`) dhe migrimi e shton vetëm nëse mungon.
- `tests/java12.test.mjs`: validimi i ID-së dhe kontrolle strukturore të rrugës dhe të migrimit.
- `scripts/java12-prova.mjs` dhe `docs/java12-prova.txt`: prova reale kundër Neon dhe dalja e saj.
- Lidhja publike e aplikacionit: https://rideshare-mobile-hazel.vercel.app

## Prova me kolegun

- ID/rendi që zgjodhi kolegu: Nuk u krye ende testimi me koleg real.
- Parashikimi im: Nuk u krye ende testimi me koleg real.
- Rezultati real: Nuk u krye ende testimi me koleg real.
- Funksioni që e shpjegon: `prano_kerkese` te `migrations/012-secure-accept.sql` (`FOR UPDATE` mbi udhëtimin).

### Testim i simuluar i konkurrencës

Ky **nuk** është testi me kolegun dhe nuk përfshin persona realë. "Arta" dhe "Lira" janë dy profile fiktive (`990000001202`, `990000001203`) me sesione të nënshkruara lokalisht nga skripti `scripts/java12-prova.mjs`. Thirrjet i nisi i njëjti skript kundër `next start` lokal dhe Neon. Rezultatet më poshtë janë kopjuar nga `docs/java12-prova.txt`.

| Rendi i nisjes | Kërkesat (udhëtimi `1202`, 1 vend) | Përgjigjet | Intervalet (ms) | Gjendja në DB pas garës | Riprovimi i humbëses |
| --- | --- | --- | --- | --- | --- |
| K-8 → K-9 | K-8, K-9 | K-8 `200`, K-9 `409` | `[10760, 10964]`, `[10761, 11374]` (mbivendosje: `true`) | `vende = 0`; K-8 `accepted`, K-9 `pending`; 1 njoftim | `409` |
| K-10 → K-11 | K-10, K-11 | K-10 `200`, K-11 `409` | `[16289, 16499]`, `[16289, 16504]` (mbivendosje: `true`) | `vende = 0`; K-10 `accepted`, K-11 `pending`; 1 njoftim | `409` |

Në të dy rendet u pranua vetëm një kërkesë dhe vendet nuk ranë nën 0. Kjo provon mbrojtjen në server dhe në databazë. Nuk provon se si sillet aplikacioni kur dy persona realë e përdorin nga pajisje të ndryshme.

## Kufizimi dhe përmirësimi

- **Testi me koleg real mbetet për t'u kryer.** Deri atëherë seksioni "Prova me kolegun" mbetet i shënuar si i pakryer.
- Provat e mësipërme (Rastet 1–3 dhe testimi i simuluar) u bënë kundër `next start` lokal. Funksioni i vjetër 2-argumentësh nuk u fshi nga Neon.
- **Prova në prodhim (14.12.2026):** në https://rideshare-mobile-hazel.vercel.app, në telefon, u provua rrjedha e pranimit me dy llogari reale GitHub: `Flandra8` si udhëtar dhe `flandra2ademi-svg` si shofer. Kërkesa u dërgua, shoferi e pranoi, vendet ranë nga 1 në 0 dhe udhëtari mori njoftimin (detajet te `java-14.md` → Prova 2). **Gara për vendin e fundit nuk u provua me llogari reale**; ajo u provua vetëm me sesione të nënshkruara lokalisht.
- Gara u provua me 2 thirrje paralele për 2 rende, jo me ngarkesë të madhe.
- Nuk u provua skenari "gabim i databazës gjatë ruajtjes". Kodi e kthen si 500 pa sukses, por këtë e tregon vetëm leximi i kodit, jo një provë.

## Ndihma nga AI (Artificial Intelligence – inteligjencë artificiale)

Claude (Claude Code) lexoi udhëzimet e Javës 12 dhe kodin e Java 10/11. Shkroi migrimin 012, ndryshimet në `lib/kerkesa.ts` dhe në route, testin `tests/java12.test.mjs`, skriptin e provës dhe draftin e këtij raporti. Ai ekzekutoi migrimin dhe provat kundër Neon dhe `next start` lokal. Numrat në këtë raport janë kopjuar nga `docs/java12-prova.txt`. Prova me kolegun dhe prova me llogari reale nuk janë bërë nga AI. Unë duhet t'i bëj dhe t'i shënoj vetë.

## Pas dorëzimit të parë

Ky seksion mund të mbetet kështu fillimisht. Më pas shto linkun e Issue-t, commit-in e kontrolluar dhe çfarë përmirësove. Përgjigjja 2/2 kontrollon strukturën e raportit dhe package.json; nuk teston automatikisht sigurinë, databazën apo garën mes shkrimeve dhe nuk është notë.
