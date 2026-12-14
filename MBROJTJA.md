# Mbrojtja individuale — pyetje të mundshme

Kjo është listë për përgatitje. Përgjigjet janë draft. I mësoj dhe i them me fjalët e mia, pa lexuar kodin.

**1. Çfarë bën aplikacioni dhe për kë?**
Lidh studentët e AAB që kanë vende të lira në makinë me ata që kanë nevojë për udhëtim. Shoferi publikon udhëtimin, udhëtari kërkon vend, shoferi pranon.

**2. Pse Next.js me App Router?**
Faqja dhe API-ja janë në një projekt. Route Handlers (`app/api/...`) ekzekutohen në server, kështu që sekretet dhe kontrollet nuk shkojnë kurrë në telefon. Vercel e publikon direkt nga GitHub.

**3. Pse NextAuth me GitHub?**
Nuk ruaj fjalëkalime vetë. GitHub jep një ID të qëndrueshme. Unë e ruaj në JWT dhe serveri e lexon me `getServerSession` (`lib/auth.ts`). ID-ja e përdoruesit nuk vjen kurrë nga browser-i.

**4. Pse Neon PostgreSQL?**
Është PostgreSQL i vërtetë: transaksione, `FOR UPDATE`, `CHECK`, foreign keys. Ka plan falas dhe driver HTTP që punon në Vercel. Kufizimi: me HTTP nuk mund të bëj `BEGIN` dhe `COMMIT` si kërkesa të ndara. Prandaj logjikën kritike e vendosa në një funksion SQL.

**5. Çfarë bën `lib/kerkesa.ts`?**
Validon ID-të (1–18 shifra, që të mos kalojë kufirin e `BIGINT`), lexon gjendjen e udhëtimit për përdoruesin aktual, krijon kërkesën dhe thërret `prano_kerkese` për pranimin.

**6. Si mbrohet aplikacioni nga dy kërkesa paralele për vendin e fundit? (Java 12)**
Funksioni `prano_kerkese` bllokon rreshtin e udhëtimit me `SELECT … FOR UPDATE`. Pranimi i dytë pret derisa i pari të bëjë commit. Pastaj e lexon vendin si `0` dhe kthen `NUK_KA_VENDE`, që bëhet `409`. Në provë, nga dy thirrje paralele njëra mori `200` dhe tjetra `409`, me 1 pranim dhe 0 vende në databazë. Kjo ndodhi në të dy rendet e nisjes.

**7. Çfarë ndodh nëse shoferi klikon "Prano" dy herë?**
Funksioni sheh që kërkesa është tashmë `accepted` dhe kthen gjendjen ekzistuese pa zbritur vend tjetër. Njoftimi ka `UNIQUE (kerkesa_id, lloji)`, pra nuk dyfishohet.

**8. Pse nuk mjafton ta fsheh butonin "Prano" për udhëtarin?**
Kushdo mund ta thërrasë API-n me `fetch`. Serveri e merr përdoruesin nga sesioni dhe pronarin nga `udhetimet.shofer_id`, pastaj kthen `403`. Edhe nëse udhëtari dërgon `role: "shofer"` ose `vende: 99`, ato injorohen.

**9. Çfarë mate në Java 13 dhe çfarë ndryshove?**
Lighthouse mobile në listë. Butonat kishin kontrast 3.2:1. Ndërrova vetëm ngjyrën `--accent` dhe Accessibility shkoi nga 95 në 100 në të tri matjet. Performanca luhatej (85–99), por kjo vinte nga zhurma e matjes, jo nga ndryshimi im.

**10. Si e di që nuk ke publikuar sekrete? (Java 14)**
`.env.local` është në `.gitignore` dhe `.env.example` ka vetëm emrat e variablave. Kërkova vlerat reale në të gjithë historikun git dhe gjeta 0 ndeshje. CI ndërton pa asnjë sekret.

**11. Çfarë bën CI?**
Në çdo push: `npm ci`, lint, testet dhe build. Nëse dështon diçka, e shoh te GitHub Actions para se ta publikojë Vercel-i.

**12. Çfarë do të përmirësoje?**
Refuzimin e kërkesës nga shoferi, Web Push në vend të polling-ut çdo 5 sekonda, dhe testet e integrimit në CI kundër një dege Neon. Do të kisha mbajtur edhe projektin jashtë OneDrive, sepse më dëmtoi `node_modules`.

**Çfarë bëra unë dhe çfarë AI?** _(plotësoje vetë, ndershmërisht)_
