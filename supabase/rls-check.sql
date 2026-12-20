-- Hosted schema candidate only. No remote application is authorized.
BEGIN;

CREATE TABLE IF NOT EXISTS public.tovenza_demo_records (
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  kind text NOT NULL CHECK (kind IN ('career','draft','astrology','report','learning')),
  payload jsonb NOT NULL CHECK (jsonb_typeof(payload) = 'object' AND octet_length(payload::text) <= 256),
  consented_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  PRIMARY KEY (owner_id, kind)
);
ALTER TABLE public.tovenza_demo_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tovenza_demo_records FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.tovenza_demo_records FROM PUBLIC, anon, authenticated;
GRANT SELECT, DELETE ON public.tovenza_demo_records TO authenticated;
GRANT INSERT (kind, payload), UPDATE (payload) ON public.tovenza_demo_records TO authenticated;

DROP POLICY IF EXISTS demo_select_own ON public.tovenza_demo_records;
CREATE POLICY demo_select_own ON public.tovenza_demo_records
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS demo_insert_own ON public.tovenza_demo_records;
CREATE POLICY demo_insert_own ON public.tovenza_demo_records
  FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS demo_update_own ON public.tovenza_demo_records;
CREATE POLICY demo_update_own ON public.tovenza_demo_records
  FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS demo_delete_own ON public.tovenza_demo_records;
CREATE POLICY demo_delete_own ON public.tovenza_demo_records
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.tovenza_demo_record_updated()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := statement_timestamp();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.tovenza_demo_record_updated() FROM PUBLIC;
DROP TRIGGER IF EXISTS demo_record_updated ON public.tovenza_demo_records;
CREATE TRIGGER demo_record_updated BEFORE UPDATE ON public.tovenza_demo_records
  FOR EACH ROW EXECUTE FUNCTION public.tovenza_demo_record_updated();
COMMIT;


-- Local synthetic verification only. All fixture writes roll back.
BEGIN;
INSERT INTO auth.users(id) VALUES ('bb006000-0000-4000-8000-000000000001'), ('bb006000-0000-4000-8000-000000000002');
INSERT INTO public.tovenza_demo_records(owner_id,kind,payload)
VALUES ('bb006000-0000-4000-8000-000000000001','career','{"fixture":"A"}'),
       ('bb006000-0000-4000-8000-000000000002','astrology','{"fixture":"B"}');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','bb006000-0000-4000-8000-000000000001',true);
DO $verify$
BEGIN
  IF (SELECT count(*) FROM public.tovenza_demo_records) <> 1
     OR NOT EXISTS (SELECT 1 FROM public.tovenza_demo_records WHERE kind='career') THEN
    RAISE EXCEPTION 'Owner read isolation failed';
  END IF;
  UPDATE public.tovenza_demo_records SET payload='{}' WHERE kind='astrology';
  IF FOUND THEN RAISE EXCEPTION 'Cross-account update was allowed'; END IF;
  DELETE FROM public.tovenza_demo_records WHERE kind='astrology';
  IF FOUND THEN RAISE EXCEPTION 'Cross-account delete was allowed'; END IF;
END
$verify$;
SELECT set_config('request.jwt.claim.sub','bb006000-0000-4000-8000-000000000002',true);
DO $verify$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.tovenza_demo_records WHERE kind='astrology' AND payload='{"fixture":"B"}')
     OR EXISTS (SELECT 1 FROM public.tovenza_demo_records WHERE kind='career') THEN
    RAISE EXCEPTION 'Second owner read or retention failed';
  END IF;
END
$verify$;
ROLLBACK;
