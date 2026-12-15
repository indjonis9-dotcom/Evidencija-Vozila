CREATE OR REPLACE FUNCTION public.proveri_mesecnu_firmu_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_id text;
BEGIN
  IF NEW.kategorija IS DISTINCT FROM 'mesecni' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.kategorija = 'mesecni' THEN
    RETURN NEW;
  END IF;

  SELECT id::text
  INTO v_admin_id
  FROM public.korisnici
  WHERE auth_id = auth.uid()
    AND uloga = 'admin'
    AND COALESCE(aktivan, true) = true
  LIMIT 1;

  IF v_admin_id IS NULL THEN
    RAISE EXCEPTION 'Samo aktivni administratori mogu kreirati mesečne firme.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.proveri_mesecnu_firmu_admin() FROM PUBLIC;

DROP TRIGGER IF EXISTS proveri_mesecnu_firmu_admin ON public.firme;
CREATE TRIGGER proveri_mesecnu_firmu_admin
BEFORE INSERT OR UPDATE OF kategorija ON public.firme
FOR EACH ROW
EXECUTE FUNCTION public.proveri_mesecnu_firmu_admin();
