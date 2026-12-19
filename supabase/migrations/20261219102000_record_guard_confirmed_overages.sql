ALTER TABLE public.evidencija
  ADD COLUMN IF NOT EXISTS prekoracenje_potvrdjeno boolean NOT NULL DEFAULT false;

UPDATE public.evidencija
SET prekoracenje_potvrdjeno = true
WHERE COALESCE(napomena, '') LIKE '%PREKORAČENJE POTVRĐENO%'
  AND prekoracenje_potvrdjeno = false;
