-- Hosted schema candidate only. No remote application is authorized.
BEGIN;

CREATE TABLE public.tovenza_demo_records (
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

CREATE POLICY demo_select_own ON public.tovenza_demo_records
  FOR SELECT TO authenticated USING (owner_id = (SELECT auth.uid()));
CREATE POLICY demo_insert_own ON public.tovenza_demo_records
  FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY demo_update_own ON public.tovenza_demo_records
  FOR UPDATE TO authenticated USING (owner_id = (SELECT auth.uid()))
  WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY demo_delete_own ON public.tovenza_demo_records
  FOR DELETE TO authenticated USING (owner_id = (SELECT auth.uid()));

CREATE FUNCTION public.tovenza_demo_record_updated()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := statement_timestamp();
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.tovenza_demo_record_updated() FROM PUBLIC;
CREATE TRIGGER demo_record_updated BEFORE UPDATE ON public.tovenza_demo_records
  FOR EACH ROW EXECUTE FUNCTION public.tovenza_demo_record_updated();
COMMIT;
