-- Only the isolated Preflight sandbox launcher runs this additive migration.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
  IF current_database() <> 'acceptance' OR current_user <> 'acceptance' THEN
    RAISE EXCEPTION 'Sandbox database required';
  END IF;
END $guard$;

DO $migration$
DECLARE
  target text;
BEGIN
  IF to_regprocedure('public.og7_sandbox_stream_v1()') IS NOT NULL THEN
    RETURN;
  END IF;
  CREATE FUNCTION public.og7_sandbox_stream_v1() RETURNS trigger
    LANGUAGE plpgsql AS $body$
    BEGIN
      PERFORM pg_catalog.pg_notify('og7_sandbox_change', '');
      RETURN NULL;
    END $body$;
  FOREACH target IN ARRAY ARRAY[
    'fund_contributions', 'email_messages', 'contribution_activity',
    'contribution_sms_deliveries', 'sponsor_media_assets', 'sponsor_media_workspaces',
    'sponsor_media_analysis_runs', 'preparation_assistance_runs',
    'preflight_preparations', 'preflight_missions', 'sponsor_publication_drafts',
    'sponsor_publication_batches', 'publication_deliveries', 'publication_slots',
    'sponsorship_obligations', 'sponsorship_fulfilment_evidence',
    'sponsorship_public_visibility_observations'
  ] LOOP
    EXECUTE format('CREATE TRIGGER og7_sandbox_stream_v1
      AFTER INSERT OR UPDATE OR DELETE ON public.%I
      FOR EACH ROW EXECUTE FUNCTION public.og7_sandbox_stream_v1()', target);
  END LOOP;
END $migration$;
COMMIT;
