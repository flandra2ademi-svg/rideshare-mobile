# RideShare — udhëtime të përbashkëta për studentët e AAB

Projekt i lëndës "Programimi për Pajisje Mobile" (AAB, 2026/27). Shoferi publikon një udhëtim, udhëtari kërkon një vend dhe shoferi pronar e pranon. Vendet dhe statusi ndryshojnë së bashku në server. Të gjitha të dhënat janë fiktive.

Teknologjia: Next.js 16 (App Router), NextAuth me GitHub, Neon PostgreSQL dhe Vercel.

## Nisja lokale

Kërkohet Node.js 24 dhe një bazë falas në Neon.

```bash
npm ci
cp .env.example .env.local   # plotëso vlerat e tua; .env.local nuk commit-ohet
npm run dev                  # http://localhost:3000
```

Variablat (shih `.env.example`):

| Variabla | Nga merret |
| --- | --- |
| `DATABASE_URL` | Neon → Connection string |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | GitHub → Settings → Developer settings → OAuth Apps. Callback: `http://localhost:3000/api/auth/callback/github` |
| `AUTH_SECRET` | varg i rastësishëm, p.sh. `openssl rand -base64 32` |

### Databaza

Në Neon SQL Editor, ekzekuto me këtë rend:

1. `schema.sql`: udhëtimet fiktive
2. `schema-java05.sql`: profilet dhe pronari i udhëtimit
3. `migrations/009-favorites.sql`
4. `migrations/010-live-ride-requests.sql`
5. `migrations/011-notifications.sql`
6. `migrations/012-secure-accept.sql`

## Komandat

| Komanda | Çfarë bën |
| --- | --- |
| `npm run lint` | ESLint |
| `npm test` | testet në `tests/` (pa databazë) |
| `npm run build` | build për prodhim (nuk kërkon sekrete) |
| `npm run test:integration` | provat reale të Java 12 kundër Neon dhe `next start -p 3100`. Kërkon `.env.local`, krijon dhe fshin të dhëna fiktive |

CI (`.github/workflows/ci.yml`) ekzekuton `npm ci`, lint, test dhe build në çdo push në `main`, pa sekrete.

## Publikimi në Vercel

1. Vercel → Add New Project → importo këtë repository.
2. Te Settings → Environment Variables (Production) shto `DATABASE_URL`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `AUTH_SECRET`. Vlerat nuk shkruhen kurrë në repo.
3. Në GitHub OAuth App shto callback-un e prodhimit: `https://<projekti>.vercel.app/api/auth/callback/github`.
4. Deploy. Pas çdo push në `main`, Vercel publikon automatikisht.

## Raportet javore

`java-02.md` … `java-15.md` në rrënjë të repos. Matjet e Lighthouse janë te `docs/performance/`, dhe provat e databazës te `docs/`.
