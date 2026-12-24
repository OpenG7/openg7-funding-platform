-- Project worker changes even when the payment journey summary stays identical.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $migration$
DECLARE
  target text;
BEGIN
  IF current_database() <> 'acceptance' OR current_user <> 'acceptance' THEN
    RAISE EXCEPTION 'Sandbox database required';
  END IF;
  FOREACH target IN ARRAY ARRAY[
    'preflight_workshop_missions', 'preflight_workshop_proposals',
    'preflight_workshop_adoptions', 'calendar_ai_jobs', 'calendar_ai_reservations'
  ] LOOP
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
