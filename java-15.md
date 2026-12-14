# RideShare — Java 15

## Çfarë ndërtova

Kjo javë nuk shton funksion të ri. Përgatita demonstrimin dhe mbrojtjen e projektit:

- `DEMO.md`: skenar 3–4 minuta (problemi → përdoruesi → rrjedha reale → rasti i vështirë → vendimi teknik → përmirësimi), me SQL për udhëtimin fiktiv `15` me 1 vend dhe rivendosjen para çdo prove.
- `MBROJTJA.md`: 12 pyetje të mundshme me përgjigje të shkurtra (NextAuth, Neon, `lib/kerkesa.ts`, dy kërkesa paralele, matjet, sekretet, CI, përmirësimet).
- **Rasti i vështirë:** dy kërkesa për vendin e fundit (nga Java 12). Funksioni `prano_kerkese` bllokon rreshtin e udhëtimit me `FOR UPDATE`. Në provën reale kundër Neon, dy pranime paralele dhanë `200` + `409`, me 1 pranim dhe 0 vende, në të dy rendet (`docs/java12-prova.txt`, `docs/java13-regresion.txt`).
- **Vendimi teknik:** statusi, vendet dhe njoftimi ndryshojnë brenda një funksioni PostgreSQL, jo me disa thirrje nga JavaScript. Driver-i HTTP i Neon nuk lejon `BEGIN`/`COMMIT` të ndara, dhe kontrolli i vendeve duhet të ndodhë nën bllokim.
- **Përmirësimi i planifikuar:** refuzimi i kërkesës nga shoferi, Web Push në vend të polling-ut, dhe testet e integrimit në CI me një degë Neon.

Projekti individual i biznesit (ArraJonë) prezantohet veçmas sipas udhëzimit të profesorit. Nuk është pjesë e këtij repository-ja.

## Provat që bëra
### Prova 1: Demoja ka një fillim, veprim dhe rezultat të qartë.

- Hapat: skenari te `DEMO.md`. Fillimi është lista. Veprimi: udhëtari kërkon dhe shoferi pranon. Rezultati: 0 vende, njoftim dhe statusi "U pranua".
- Rezultati i pritur: kolegu e kupton rrjedhën pa shpjegim shtesë, brenda 4 minutave.
- Çfarë ndodhi realisht: **Demoja me koleg nuk u krye ende.** Rrjedha u provua në Vercel më 14.12.2026, rreth 19:15–19:17, me dy llogaritë e mia (jo me koleg): iPhone = `Flandra8` (udhëtar), laptop = `flandra2ademi-svg` (shofer). Te udhëtimi `15` (Ferizaj → AAB, 08:30, 1 vend), kërkesa u shfaq "Në pritje" dhe pas pranimit nga laptopi telefoni tregoi, pa rifreskim, 0 vende, "U pranua", zilen 1 dhe toast-in "Shoferi e pranoi kërkesën tënde". Njoftimi `19` (kërkesa `38`) u hap dhe u shënua si i lexuar; zilja u kthye në 0. Detajet janë te `java-14.md` → Prova 2.
  - Koha reale e demos: Nuk u krye ende.
  - Çfarë nuk e kuptoi kolegu / ku ngeca: Nuk u krye ende testimi me koleg real.

### Prova 2: Mund të shpjegoj kontributin tim pa lexuar kodin e AI-së.

- Hapat: Kolegu më bën 3 pyetje nga `MBROJTJA.md` (ose të tijat) dhe unë përgjigjem pa hapur kodin.
- Rezultati i pritur: shpjegoj saktë pse `FOR UPDATE` parandalon pranimin e dyfishtë, nga vjen përdoruesi (sesioni) dhe nga vjen pronari (databaza).
- Çfarë ndodhi realisht: **Nuk u krye ende.**
  - Pyetjet që më bëri kolegu: Nuk u krye ende testimi me koleg real.
  - Ku u pengova: Nuk u krye ende.

### Prova 3: Raporti përmban linkun e demos dhe kufizimet e njohura.

- Lidhja e demos (Vercel): https://rideshare-mobile-hazel.vercel.app. Rrjedha kryesore u provua aty në iPhone më 14.12.2026 (shih `java-14.md` → Prova 2).
- Kufizimet e njohura:
  - Gjatë publikimit në Vercel hyrja kthente `500` dhe më pas `OAuthCallback`. U gjetën dhe u rregulluan dy probleme: (1) `NEXTAUTH_URL` mungonte; (2) `AUTH_GITHUB_SECRET` te Production kishte vlerë të gabuar. Pas rregullimit hyrja funksionon.
  - Prova në telefon u bë me dy llogaritë e mia, jo me koleg. Shfletuesi ishte Chrome në iPhone. Modeli i iPhone-it dhe koha deri te përditësimi nuk u shënuan.
  - Provat e sigurisë dhe të garës (dy kërkesa për vendin e fundit) u bënë me sesione JWT të nënshkruara lokalisht, jo me llogari reale në telefon.
  - Shoferi nuk mund ta refuzojë një kërkesë; ajo mbetet `pending`.
  - Njoftimet vijnë me polling çdo 5 sekonda, jo me Web Push.
  - Testet në CI nuk përdorin databazë; sjellja reale provohet vetëm me `npm run test:integration` lokalisht.
  - Nuk u provua offline/reconnect me telefon real (nga Java 11).
- Pritur vs. realisht nga testi me kolegun: Nuk u krye ende testimi me koleg real. Prita: kolegu ta ndjekë rrjedhën nga lista te pranimi pa shpjegim shtesë. Ndodhi: Nuk u krye ende.

## Ku gjendet puna

- `DEMO.md`, `MBROJTJA.md`, `java-15.md`
- Rasti i vështirë: `migrations/012-secure-accept.sql`, `lib/kerkesa.ts`, `app/api/udhetimet/[id]/kerkesa/route.ts`, `scripts/java12-prova.mjs`
- Raportet e javëve: `java-02.md` … `java-14.md`
- Lidhja e demonstrimit: https://rideshare-mobile-hazel.vercel.app

## Çfarë mbetet për përmirësim

Kufizimi më i madh: demoja dhe prova me një koleg real nuk janë bërë ende. Rrjedha u provua vetëm me dy llogaritë e mia. Hapi i ardhshëm është ta bëj me kolegun para Demo Day dhe t'i shënoj rezultatet këtu. Teknikisht, hapi i ardhshëm është refuzimi i kërkesës (status `rejected` + njoftim), me të njëjtin funksion të mbrojtur.

## Ndihma nga AI (Artificial Intelligence – inteligjencë artificiale)

Claude (Claude Code) shkroi draftin e `DEMO.md`, `MBROJTJA.md` dhe të këtij raporti, bazuar në kodin dhe provat e Java 12–14. Ekzekutoi vetëm një lexim të databazës për të parë udhëtimet ekzistuese. Gjatë publikimit në Vercel, Claude gjeti me `curl` gabimin `500` të hyrjes dhe sugjeroi të kontrolloheshin variablat e mjedisit dhe callback-u i GitHub OAuth. Pas rregullimit verifikoi që `/api/auth/session` kthen `200`. Rregullimin në Vercel dhe provën në telefon i bëra unë. Demoja, prova me kolegun dhe mbrojtja janë punë imja. Përgjigjet te `MBROJTJA.md` duhet t'i mësoj dhe t'i them me fjalët e mia.
