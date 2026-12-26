BEGIN;
SET LOCAL lock_timeout = '5s';
DO $migration$
DECLARE
  target text;
BEGIN
  IF current_database() <> 'acceptance' OR current_user <> 'acceptance' THEN
    RAISE EXCEPTION 'Sandbox database required';
  END IF;
  CREATE OR REPLACE FUNCTION public.og7_supervision_v1() RETURNS trigger
  LANGUAGE plpgsql AS $body$
  BEGIN
    PERFORM pg_catalog.pg_notify('og7_sandbox_change', TG_ARGV[0]);
    RETURN NULL;
  END $body$;
  FOREACH target IN ARRAY ARRAY['fund_contributions','contribution_activity',
    'fund_transactions','fund_allocations','database_backup_jobs','database_backup_worker']
  LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid=format('public.%I',target)::regclass
      AND tgname='og7_supervision_v1') THEN
      EXECUTE format('CREATE TRIGGER og7_supervision_v1 AFTER INSERT OR UPDATE OR DELETE ON public.%I
        FOR EACH ROW EXECUTE FUNCTION public.og7_supervision_v1(%L)',target,
        CASE WHEN target LIKE 'database_backup_%' THEN 'backup'
             WHEN target IN ('fund_transactions','fund_allocations') THEN 'projection'
             ELSE 'contribution' END);
    END IF;
  END LOOP;
END $migration$;
COMMIT;
