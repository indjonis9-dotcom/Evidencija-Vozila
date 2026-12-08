CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.auto_zavrsi_istekle_smene()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  WITH smene_za_zatvaranje AS (
    SELECT
      id,
      tip_smene,
      COALESCE(
        datum::date,
        CASE
          WHEN tip_smene = 'nocna'
            AND lokalni_pocetak::time < time '08:00'
          THEN lokalni_pocetak::date - 1
          ELSE lokalni_pocetak::date
        END
      ) AS datum_smene
    FROM (
      SELECT
        id,
        datum,
        vreme_pocetka AT TIME ZONE 'Europe/Belgrade' AS lokalni_pocetak,
        CASE
          WHEN tip_smene IN ('dnevna', 'nocna') THEN tip_smene
          WHEN (vreme_pocetka AT TIME ZONE 'Europe/Belgrade')::time < time '08:00'
            OR (vreme_pocetka AT TIME ZONE 'Europe/Belgrade')::time >= time '20:00'
          THEN 'nocna'
          ELSE 'dnevna'
        END AS tip_smene
      FROM public.smene
      WHERE status = 'u_toku'
    ) AS aktivne_smene
  )
  UPDATE public.smene AS smena
  SET status = 'zavrsena',
      vreme_kraja = CASE
        WHEN smene_za_zatvaranje.tip_smene = 'dnevna'
          THEN (smene_za_zatvaranje.datum_smene + time '20:00') AT TIME ZONE 'Europe/Belgrade'
        ELSE (smene_za_zatvaranje.datum_smene + 1 + time '08:00') AT TIME ZONE 'Europe/Belgrade'
      END
  FROM smene_za_zatvaranje
  WHERE smena.id = smene_za_zatvaranje.id
    AND now() >= CASE
      WHEN smene_za_zatvaranje.tip_smene = 'dnevna'
        THEN (smene_za_zatvaranje.datum_smene + time '20:00') AT TIME ZONE 'Europe/Belgrade'
      ELSE (smene_za_zatvaranje.datum_smene + 1 + time '08:00') AT TIME ZONE 'Europe/Belgrade'
    END;
END;
$$;

REVOKE ALL ON FUNCTION public.auto_zavrsi_istekle_smene() FROM PUBLIC;

DO $$
DECLARE
  v_job_id bigint;
BEGIN
  FOR v_job_id IN
    SELECT jobid
    FROM cron.job
    WHERE jobname = 'auto-zavrsi-istekle-smene'
  LOOP
    PERFORM cron.unschedule(v_job_id);
  END LOOP;

  PERFORM cron.schedule(
    'auto-zavrsi-istekle-smene',
    '* * * * *',
    'SELECT public.auto_zavrsi_istekle_smene();'
  );
END;
$$;
