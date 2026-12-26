-- Notify the local engine room only after worker or feed changes commit.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $migration$
DECLARE
  target text;
BEGIN
  IF current_database() <> 'acceptance' OR current_user <> 'acceptance' THEN
    RAISE EXCEPTION 'Sandbox database required';
  END IF;
  FOREACH target IN ARRAY ARRAY['publication_worker_activity', 'publication_worker_settings', 'publication_feeds'] LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_trigger
      WHERE tgrelid = format('public.%I', target)::regclass
        AND tgname = 'og7_sandbox_stream_v1'
    ) THEN
      EXECUTE format('CREATE TRIGGER og7_sandbox_stream_v1
        AFTER INSERT OR UPDATE OR DELETE ON public.%I
        FOR EACH ROW EXECUTE FUNCTION public.og7_sandbox_stream_v1()', target);
    END IF;
  END LOOP;
END $migration$;
COMMIT;
