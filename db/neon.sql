-- Run as the owner of public.weiqi_tournaments_v1, after enabling the Neon Data API.
BEGIN;
SET LOCAL lock_timeout = '5s';
CREATE TABLE IF NOT EXISTS public.weiqi_tournaments_v1 (
  owner uuid NOT NULL,
  id uuid PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS weiqi_owner_recent_v1
  ON public.weiqi_tournaments_v1 (owner, updated_at DESC, id);

ALTER TABLE public.weiqi_tournaments_v1 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.weiqi_tournaments_v1 FROM PUBLIC, anonymous, authenticated;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, DELETE, INSERT (owner, id, data), UPDATE (data)
  ON public.weiqi_tournaments_v1 TO authenticated;

-- Even another permissive policy cannot override this ownership requirement.
DROP POLICY IF EXISTS weiqi_guard_v1 ON public.weiqi_tournaments_v1;
CREATE POLICY weiqi_guard_v1 ON public.weiqi_tournaments_v1 AS RESTRICTIVE
  FOR ALL TO PUBLIC
  USING (owner::text = (SELECT auth.user_id()))
  WITH CHECK (owner::text = (SELECT auth.user_id()));
DROP POLICY IF EXISTS weiqi_member_v1 ON public.weiqi_tournaments_v1;
CREATE POLICY weiqi_member_v1 ON public.weiqi_tournaments_v1
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- No elevated privileges. Only the API role uses this trigger, the Node server
-- already increments revision and updated_at in its own UPDATE statement.
CREATE OR REPLACE FUNCTION public.weiqi_revision_v1() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog AS $$
BEGIN
  IF current_user = 'authenticated' THEN
    IF (jsonb_typeof(NEW.data) = 'object'
        AND jsonb_typeof(NEW.data->'name') = 'string'
        AND jsonb_typeof(NEW.data->'group') = 'string'
        AND jsonb_typeof(NEW.data->'players') = 'array'
        AND jsonb_typeof(NEW.data->'rounds') = 'array'
        AND octet_length(NEW.data::text) <= 8000000) IS NOT TRUE THEN
      RAISE EXCEPTION 'Invalid tournament' USING ERRCODE = '22023';
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NEW.id <> OLD.id OR NEW.owner <> OLD.owner THEN
        RAISE EXCEPTION 'Immutable tournament identity' USING ERRCODE = '42501';
      END IF;
      NEW.revision := OLD.revision + 1;
    ELSE
      NEW.revision := 1;
    END IF;
    NEW.updated_at := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.weiqi_revision_v1() FROM PUBLIC, anonymous, authenticated;
DROP TRIGGER IF EXISTS weiqi_revision_v1 ON public.weiqi_tournaments_v1;
CREATE TRIGGER weiqi_revision_v1 BEFORE INSERT OR UPDATE ON public.weiqi_tournaments_v1
  FOR EACH ROW EXECUTE FUNCTION public.weiqi_revision_v1();

-- Reject clients without a mapped identity or active RLS before querying any events.
CREATE OR REPLACE VIEW public.weiqi_access_v1 AS
  SELECT auth.user_id() AS owner,
         current_user = 'authenticated' AND
         pg_catalog.row_security_active('public.weiqi_tournaments_v1'::regclass) AS secured;
REVOKE ALL ON public.weiqi_access_v1 FROM PUBLIC, anonymous, authenticated;
GRANT SELECT ON public.weiqi_access_v1 TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE oid = 'public.weiqi_tournaments_v1'::regclass AND relrowsecurity)
     OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('authenticated','anonymous') AND (rolsuper OR rolbypassrls))
     OR has_any_column_privilege('anonymous','public.weiqi_tournaments_v1','SELECT,INSERT,UPDATE')
     OR has_table_privilege('anonymous','public.weiqi_tournaments_v1','DELETE')
     OR has_column_privilege('authenticated','public.weiqi_tournaments_v1','owner','UPDATE') THEN
    RAISE EXCEPTION 'Check inherited role privileges';
  END IF;
END $$;
COMMIT;
