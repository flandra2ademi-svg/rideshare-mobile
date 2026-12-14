# RideShare — Java 14

## Çfarë ndërtova

Përgatita projektin për publikim dhe për kontroll automatik:

- **Teste për tri rastet e kërkuara** te `tests/java14.test.mjs`: (1) kërkesë e suksesshme (201/200 dhe vendet nga serveri), (2) pa vende të lira (409, kontrolli para shkrimit), (3) veprim pa leje (401 pa sesion, 403 për jo-pronarin dhe për pronarin që kërkon vend). Këto teste nuk kanë nevojë për databazë, që të ekzekutohen edhe në CI. Sjellja reale provohet me `npm run test:integration` (`scripts/java12-prova.mjs`) kundër Neon dhe `next start`.
- **CI** te `.github/workflows/ci.yml`: `npm ci` → `npm run lint` → `npm test` → `npm run build` në çdo push në `main` dhe pull request. Nuk përdor asnjë sekret.
- **`.env.example`** me emrat e variablave dhe vlera bosh. `.gitignore` vazhdon të injorojë `.env*`, me përjashtim të `.env.example`.
- **`README.md`** i ri në shqip, pa tekstin e `create-next-app`: nisja lokale, variablat, rendi i skemave dhe migrimeve, komandat, CI dhe publikimi në Vercel.

## Provat që bëra
### Prova 1: Testet dhe ndërtimi përfundojnë me sukses.

- Hapat: `npm test`, `npm run lint`, `npm run build` dhe `npm run test:integration`, lokalisht në Windows me Node 24.21.0.
- Rezultati i pritur: të gjitha kalojnë.
- Çfarë ndodhi realisht:
  - Build-i i parë dështoi: `Turbopack is not supported on this platform… Only WebAssembly (WASM) bindings were loaded`. Pastaj dështoi edhe me `SyntaxError` te `app-page-turbo.runtime.prod.js`. Shkaku ishin skedarë të dëmtuar në `node_modules` (dosja është në OneDrive), jo kodi. Pas `npm ci` nga `package-lock.json`, build-i kaloi.
  - `npm test`: **54 teste, 54 kaluan, 0 dështuan** (para shkrimit të këtij raporti testi i strukturës dështoi vetëm sepse `java-14.md` mungonte).
  - `npm run lint`: pa gabime.
  - `npm run build`: kaloi, edhe me `DATABASE_URL`, `AUTH_SECRET`, `AUTH_GITHUB_ID` dhe `AUTH_GITHUB_SECRET` bosh. Kjo simulon CI pa sekrete.
  - `npm run test:integration`: "TË GJITHA PROVAT KALUAN" (pranim 200, përsëritje pa vend të dytë, 403/401/400/404/413/415, gara 200 + 409 në të dy rendet).
  - CI në GitHub: ekzekutimi **CI #2** për commit-in `46629cf` **kaloi** (install, lint, test, build): https://github.com/flandra2ademi-svg/rideshare-mobile/actions/runs/49326061297. Ekzekutimi i parë, CI #1 për `1344f60` (i njëjti kod para heqjes së rreshtave Co-Authored-By nga mesazhet), kaloi gjithashtu.

### Prova 2: Demoja publike hapet dhe rrjedha kryesore funksionon.

- Lidhja publike: https://rideshare-mobile-hazel.vercel.app (lidhja e vendosur si "homepage" e repository-t në GitHub).
- Çfarë prita: lista hapet, hyrja me GitHub funksionon, vendet ulen me 1 pas pranimit.
- Kontrolli i parë (14.12.2026, me `curl` nga kompjuteri, pa hyrje): faqet `/`, `/udhetimi/1` dhe `/panel` kthenin `200`, dhe CSS-i kishte `--accent:#4361ee` (ndryshimi i Java 13). Por `/api/auth/session` dhe API-të kthenin `500` ("There is a problem with the server configuration"), pra hyrja nuk punonte.
- Çfarë u gjet dhe u rregullua në Vercel:
  1. `NEXTAUTH_URL` mungonte.
  2. `AUTH_GITHUB_SECRET` te mjedisi Production kishte vlerë të gabuar, që jepte gabimin `OAuthCallback` gjatë hyrjes.
  Pas rregullimit, `/api/auth/session` dhe `/api/auth/providers` kthejnë `200`.
- Çfarë ndodhi në telefon (14.12.2026, rreth 19:15–19:17; iPhone, shfletuesi Chrome; modeli nuk u shënua):
  - Prova u bë me dy llogaritë e mia, jo me koleg: telefoni = `Flandra8` (udhëtar), laptopi = `flandra2ademi-svg` (shofer).
  - Udhëtimi `15` (Ferizaj → AAB, 08:30, 1 vend). Udhëtari dërgoi kërkesën nga telefoni dhe telefoni tregoi "Në pritje".
  - Shoferi e pranoi kërkesën nga laptopi. Pa e rifreskuar faqen, telefoni tregoi 0 vende, "U pranua", zilja 1 dhe toast-in "Shoferi e pranoi kërkesën tënde".
  - Hapja e njoftimit `19` (kërkesa `38`) tregoi "U pranua", 0 vende dhe "Njoftimi u shënua si i lexuar nga serveri". Zilja u kthye në 0.
  - Koha deri te përditësimi në telefon: nuk u mat.
  - **Rezultati: rrjedha kryesore funksionon në Vercel dhe në telefon.**

### Prova 3: README shpjegon nisjen lokale pa publikuar sekrete.

- Hapat: Lexova README-në e re dhe ndoqa komandat `npm ci` → `.env.local` nga `.env.example` → `npm run dev`/`build`. Kontrollova historikun:
  - `git log --all -p` (31 commit-e) me kërkim për `postgres://…@`, `npg_…`, `ghp_/gho_…`, `AUTH_SECRET=<vlerë>`, `AUTH_GITHUB_SECRET=<vlerë>` dhe JWT `eyJhbGciOi…`. Rezultati: **0 ndeshje**.
  - Vlerat reale të katër variablave nga `.env.local` u kërkuan si tekst i saktë në të gjithë historikun dhe në skedarët e gjurmuar. Rezultati: **0 ndeshje** për secilën (vlerat nuk u printuan).
  - `git ls-files` nuk përmban asnjë `.env*` përveç `.env.example`, që ka vetëm emra me vlera bosh. Testi `tests/java14.test.mjs` e kontrollon këtë.
- Rezultati i pritur: asnjë sekret në repo. **Ndodhi realisht: asnjë sekret nuk u gjet.**
- Prova me kolegun (ai/ajo e nis projektin vetëm nga README): Nuk u krye ende testimi me koleg real.

## Ku gjendet puna

- `.github/workflows/ci.yml`: CI (install, lint, test, build).
- `.env.example`, `.gitignore`: variablat pa sekrete.
- `README.md`: nisja lokale dhe publikimi.
- `tests/java14.test.mjs`: tri rastet dhe kontrolli i CI/README/`.env.example`.
- `package.json`: `test:integration`.
- Lidhja e demonstrimit: https://rideshare-mobile-hazel.vercel.app

## Çfarë mbetet për përmirësim

- Testet në CI kontrollojnë kontratën e kodit (statuset, rendin e kontrolleve në SQL), jo sjelljen kundër një databaze. Sjellja reale provohet vetëm lokalisht me `test:integration`. Hapi i ardhshëm: një degë Neon për CI (branch databaze) dhe ekzekutimi i `test:integration` në GitHub Actions me secret të repos.
- `node_modules` brenda OneDrive u dëmtua. Më mirë projekti të mbahet jashtë dosjes që sinkronizohet.
- Funksioni i vjetër `prano_kerkese(bigint,text)` mbetet në Neon derisa versioni i ri të jetë në Vercel. Pas deploy-it mund të fshihet.

## Ndihma nga AI (Artificial Intelligence – inteligjencë artificiale)

Claude (Claude Code) shkroi `ci.yml`, `.env.example`, README-në, `tests/java14.test.mjs` dhe draftin e raportit. Rregulloi `node_modules` me `npm ci` dhe ekzekutoi testet, lint-in, build-in (edhe pa sekrete) dhe provat kundër Neon. Kontrolloi gjithashtu historikun git për sekrete. Gjatë publikimit, Claude kontrolloi me `curl` lidhjen në Vercel, gjeti që hyrja dhe API-të kthenin `500` dhe sugjeroi të kontrolloheshin variablat e mjedisit dhe callback-u i GitHub OAuth. Pas rregullimit verifikoi që `/api/auth/session` kthen `200`. Claude nuk ka akses në Vercel: variablat (`NEXTAUTH_URL`, `AUTH_GITHUB_SECRET`) i rregullova unë, dhe provën në telefon e bëra unë. Prova me kolegun nuk është bërë ende.
