-- GitHub Actions only. Run on an empty disposable PostgreSQL instance.
\set ON_ERROR_STOP on
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE anonymous NOLOGIN;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA auth TO authenticated;
CREATE FUNCTION auth.user_id() RETURNS text LANGUAGE sql STABLE AS
  $$SELECT current_setting('test.subject', true)$$;
\ir neon.sql
\ir neon.sql
BEGIN;
SET LOCAL ROLE authenticated;
SET LOCAL test.subject = '11111111-1111-4111-8111-111111111111';
DO $$
DECLARE
  game jsonb := '{"name":"test","group":"A","players":[],"rounds":[]}';
  test_id uuid := gen_random_uuid();
  owner_a uuid := auth.user_id()::uuid;
  owner_b uuid := '22222222-2222-4222-8222-222222222222';
  rev integer;
BEGIN
  IF NOT EXISTS (SELECT FROM public.weiqi_access_v1 WHERE secured AND owner=owner_a::text)
    THEN RAISE EXCEPTION 'Missing RLS or subject'; END IF;
  INSERT INTO public.weiqi_tournaments_v1(owner,id,data) VALUES(owner_a,test_id,game) RETURNING revision INTO rev;
  IF rev IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'Invalid start'; END IF;
  UPDATE public.weiqi_tournaments_v1 SET data=game WHERE id=test_id AND revision=1 RETURNING revision INTO rev;
  IF rev IS DISTINCT FROM 2 THEN RAISE EXCEPTION 'Invalid update'; END IF;
  UPDATE public.weiqi_tournaments_v1 SET data=game WHERE id=test_id AND revision=1;
  IF FOUND THEN RAISE EXCEPTION 'Stale write'; END IF;
  BEGIN
    INSERT INTO public.weiqi_tournaments_v1(owner,id,data) VALUES(owner_b,gen_random_uuid(),game);
    RAISE EXCEPTION 'Owner spoofing';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN
    UPDATE public.weiqi_tournaments_v1 SET owner=owner_b WHERE id=test_id;
    RAISE EXCEPTION 'Owner change';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  PERFORM set_config('test.subject',owner_b::text,true);
  IF EXISTS (SELECT FROM public.weiqi_tournaments_v1) THEN RAISE EXCEPTION 'Foreign read'; END IF;
  UPDATE public.weiqi_tournaments_v1 SET data=game;
  IF FOUND THEN RAISE EXCEPTION 'Foreign write'; END IF;
  DELETE FROM public.weiqi_tournaments_v1;
  IF FOUND THEN RAISE EXCEPTION 'Foreign delete'; END IF;
  PERFORM set_config('test.subject',owner_a::text,true);
  DELETE FROM public.weiqi_tournaments_v1 WHERE revision=2 AND id=test_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Owner delete'; END IF;
END $$;
SET LOCAL ROLE anonymous;
DO $$
BEGIN
  BEGIN
    PERFORM 1 FROM public.weiqi_tournaments_v1;
    RAISE EXCEPTION 'Anonymous access';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
ROLLBACK;
