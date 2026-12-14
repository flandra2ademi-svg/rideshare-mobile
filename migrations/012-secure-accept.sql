-- Java 12: pranimi i sigurt — kërkesa duhet t'i përkasë udhëtimit të URL-së.
-- Run after migrations/011-notifications.sql.
-- Funksioni 2-argumentësh i Java 11 mbetet për versionin e vjetër në Vercel
-- deri në deploy-n e ri; kodi i ri thërret vetëm versionin 3-argumentësh.
BEGIN;

-- Kufizimi ekziston nga schema.sql; e sigurojmë edhe për bazat e krijuara ndryshe.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'udhetimet'::regclass AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%vende >= 0%'
  ) THEN
    ALTER TABLE udhetimet ADD CONSTRAINT udhetimet_vende_jo_negative CHECK (vende >= 0);
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION prano_kerkese(
  p_kerkesa_id BIGINT,
  p_shofer_id TEXT,
  p_udhetimi_id TEXT
) RETURNS TABLE (kerkesa_id BIGINT, udhetimi_id TEXT, vende INTEGER, status TEXT)
LANGUAGE plpgsql
AS $$
DECLARE
  k kerkesa_udhetimeve%ROWTYPE;
  u udhetimet%ROWTYPE;
BEGIN
  -- Rendi i bllokimeve: kërkesa, pastaj udhëtimi. Dy pranime për të njëjtin
  -- udhëtim presin njëri-tjetrin te rreshti i udhëtimit dhe lexojnë vendet e reja.
  SELECT * INTO k
  FROM kerkesa_udhetimeve AS kr
  WHERE kr.id = p_kerkesa_id AND kr.udhetimi_id = p_udhetimi_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'KERKESA_NUK_EKZISTON' USING ERRCODE = 'P0001';
  END IF;

  SELECT * INTO u
  FROM udhetimet AS ur
  WHERE ur.id = k.udhetimi_id
  FOR UPDATE;
  IF u.shofer_id IS DISTINCT FROM p_shofer_id THEN
    RAISE EXCEPTION 'NUK_JE_PRONAR' USING ERRCODE = 'P0001';
  END IF;
  IF k.status = 'accepted' THEN
    RETURN QUERY SELECT k.id, u.id, u.vende, k.status;
    RETURN;
  END IF;
  IF u.vende <= 0 THEN
    RAISE EXCEPTION 'NUK_KA_VENDE' USING ERRCODE = 'P0001';
  END IF;

  UPDATE kerkesa_udhetimeve AS k_update
  SET status = 'accepted', pranuar_me = NOW()
  WHERE k_update.id = k.id AND k_update.status = 'pending';

  UPDATE udhetimet AS ud
  SET vende = ud.vende - 1
  WHERE ud.id = u.id;

  INSERT INTO njoftimet (perdoruesi_id, kerkesa_id, lloji)
  VALUES (k.udhetari_id, k.id, 'accepted')
  ON CONFLICT ON CONSTRAINT njoftim_kerkesa_lloj_unique
  DO NOTHING;

  RETURN QUERY SELECT k.id, u.id, u.vende - 1, 'accepted'::TEXT;
END;
$$;

COMMIT;
