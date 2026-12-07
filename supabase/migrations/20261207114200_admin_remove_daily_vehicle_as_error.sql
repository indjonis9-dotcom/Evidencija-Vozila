ALTER TABLE public.dnevna_vozila_status
  ADD COLUMN IF NOT EXISTS uklonjeno_greskom boolean NOT NULL DEFAULT false;

ALTER TABLE public.dnevna_vozila_status
  ADD COLUMN IF NOT EXISTS uklonjeno_greskom_vreme timestamptz;

ALTER TABLE public.dnevna_vozila_status
  ADD COLUMN IF NOT EXISTS uklonio_admin_id text;

CREATE OR REPLACE FUNCTION public.proveri_dnevno_vozilo_status_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_id text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.uklonjeno_greskom IS DISTINCT FROM OLD.uklonjeno_greskom
      OR NEW.uklonjeno_greskom_vreme IS DISTINCT FROM OLD.uklonjeno_greskom_vreme
      OR NEW.uklonio_admin_id IS DISTINCT FROM OLD.uklonio_admin_id
    THEN
      SELECT id::text
      INTO v_admin_id
      FROM public.korisnici
      WHERE auth_id = auth.uid()
        AND uloga = 'admin'
        AND COALESCE(aktivan, true) = true
      LIMIT 1;

      IF v_admin_id IS NULL THEN
        RAISE EXCEPTION 'Samo aktivni administratori mogu označiti vozilo kao grešku.'
          USING ERRCODE = '42501';
      END IF;

      IF NEW.uklonjeno_greskom THEN
        NEW.uklonjeno_greskom_vreme := COALESCE(NEW.uklonjeno_greskom_vreme, now());
        NEW.uklonio_admin_id := v_admin_id;
      ELSE
        NEW.uklonjeno_greskom_vreme := NULL;
        NEW.uklonio_admin_id := NULL;
      END IF;
    END IF;

    IF OLD.uklonjeno_greskom THEN
      IF NOT (
        NEW.prisutan
        AND NEW.vreme_poslednjeg_unosa > OLD.uklonjeno_greskom_vreme
      ) THEN
        NEW.prisutan := false;
        NEW.vreme_izlaska := COALESCE(OLD.vreme_izlaska, NEW.vreme_izlaska, now());
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.proveri_dnevno_vozilo_status_admin() FROM PUBLIC;

DROP TRIGGER IF EXISTS proveri_dnevno_vozilo_status_admin
  ON public.dnevna_vozila_status;
CREATE TRIGGER proveri_dnevno_vozilo_status_admin
BEFORE UPDATE ON public.dnevna_vozila_status
FOR EACH ROW
EXECUTE FUNCTION public.proveri_dnevno_vozilo_status_admin();

CREATE OR REPLACE FUNCTION public.oznaci_dnevno_vozilo_greskom(p_status_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_id text;
BEGIN
  SELECT id::text
  INTO v_admin_id
  FROM public.korisnici
  WHERE auth_id = auth.uid()
    AND uloga = 'admin'
    AND COALESCE(aktivan, true) = true
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Samo aktivni administratori mogu ukloniti vozilo kao grešku.'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.dnevna_vozila_status
  SET prisutan = false,
      vreme_izlaska = now(),
      uklonjeno_greskom = true,
      updated_at = now()
  WHERE id = p_status_id
    AND prisutan = true;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vozilo nije prisutno ili je već uklonjeno.'
      USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.oznaci_dnevno_vozilo_greskom(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.oznaci_dnevno_vozilo_greskom(bigint) TO authenticated;
