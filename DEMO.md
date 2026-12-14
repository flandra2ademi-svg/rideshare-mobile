# RideShare — skenari i demos (3–4 minuta)

Demo Day · 24.12.2026, 16:30. Të dhënat janë fiktive.

## Përgatitja (një ditë më parë)

1. Krijo udhëtimin e demos me **1 vend** te Neon SQL Editor. Shoferi je ti (pronari i udhëtimit 10):

   ```sql
   INSERT INTO udhetimet (id, nisja, destinacioni, ora, vendtakimi, vende, shofer_id)
   VALUES ('15', 'Ferizaj', 'AAB', '08:30', 'Demo · stacioni i trenit', 1,
           (SELECT shofer_id FROM udhetimet WHERE id = '10'))
   ON CONFLICT (id) DO UPDATE SET vende = 1;
   DELETE FROM kerkesa_udhetimeve WHERE udhetimi_id = '15';  -- rivendos para çdo prove
   ```

2. Telefoni A (yti): hyr me GitHub si shofer. Telefoni B (i kolegut, ose dritare private): hyr me llogarinë e kolegut si udhëtar.
3. Hap lidhjen publike të Vercel-it në të dy telefonat dhe kontrollo që `/udhetimi/15` shfaqet.
4. Rezervë: nëse rrjeti bie, ki gati `docs/java12-prova.txt` dhe një video të shkurtër të rrjedhës.

## Skenari

| Koha | Çfarë them | Çfarë bëj |
| --- | --- | --- |
| 0:00–0:30 | **Problemi:** studentët nga Ferizaj, Gjilani etj. udhëtojnë çdo ditë në AAB me vende të lira në makinë, por nuk kanë një vend ku të koordinohen. **Përdoruesi:** studenti shofer me vende të lira dhe studenti udhëtar. | Telefoni A: lista `/` me udhëtimet. |
| 0:30–1:30 | **Rrjedha e udhëtarit.** | Telefoni B: hap *Ferizaj → AAB 08:30* → "Kërko një vend". Statusi bëhet "Në pritje të pranimit nga shoferi". |
| 1:30–2:15 | **Rrjedha e shoferit.** | Telefoni A: hap kërkesat e udhëtimit 15 → "Prano kërkesën". Vendet bëhen **0**. Te telefoni B shfaqet njoftimi 🔔 dhe statusi "U pranua". |
| 2:15–3:00 | **Rasti i vështirë:** "Çka ndodh nëse dy udhëtarë kërkojnë vendin e fundit dhe shoferi i pranon njëkohësisht?" | Trego te laptopi `docs/java12-prova.txt`, rasti 3: dy thirrje paralele, njëra `200`, tjetra `409 Nuk ka më vende të lira`, dhe në databazë 1 pranim dhe 0 vende. Shpjego `FOR UPDATE` te `migrations/012-secure-accept.sql`. |
| 3:00–3:30 | **Vendimi teknik:** kontrolli i vendeve bëhet në një funksion PostgreSQL me bllokim rreshti, jo në JavaScript, sepse Neon HTTP nuk lejon `BEGIN/COMMIT` të ndara. | Hap `prano_kerkese` (vetëm 10 rreshtat kryesorë). |
| 3:30–4:00 | **Çfarë do të përmirësoja:** refuzimi i kërkesës nga shoferi, Web Push në vend të polling-ut, dhe testet e integrimit në CI me një degë Neon. | Pyetje. |

## Rezultati që duhet të shihet

- Para: udhëtimi 15 ka 1 vend dhe 0 kërkesa.
- Pas: 1 kërkesë `accepted`, 0 vende, 1 njoftim te udhëtari. "Kërko një vend" është i çaktivizuar për të tjerët.
