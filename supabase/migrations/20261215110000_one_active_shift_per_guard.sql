-- Sprečava paralelne smene za istog portira.
-- Ako baza već ima duplikate u statusu u_toku, migraciju treba prvo očistiti
-- tako što se stariji zapis završi.
DO $$
BEGIN
  IF EXISTS (
    SELECT portir_id
    FROM public.smene
    WHERE status = 'u_toku'
      AND portir_id IS NOT NULL
    GROUP BY portir_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Postoje duple aktivne smene. Završite višak pre primene migracije.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS smene_jedna_aktivna_po_portiru
  ON public.smene (portir_id)
  WHERE status = 'u_toku';
