-- Existing row triggers share this function. Only fixed topics leave the DB.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $guard$
BEGIN
  IF current_database() <> 'acceptance' OR current_user <> 'acceptance' THEN
    RAISE EXCEPTION 'Sandbox database required';
  END IF;
END $guard$;

CREATE OR REPLACE FUNCTION public.og7_sandbox_stream_v1() RETURNS trigger
LANGUAGE plpgsql AS $body$
DECLARE
  topic text;
BEGIN
  topic := CASE
    WHEN TG_TABLE_NAME = 'publication_worker_activity' THEN 'worker'
    WHEN TG_TABLE_NAME IN ('calendar_ai_jobs', 'calendar_ai_reservations', 'publication_slots') THEN 'calendar'
    WHEN TG_TABLE_NAME IN ('publication_worker_settings', 'publication_feeds',
      'sponsor_publication_batches', 'sponsor_publication_drafts', 'publication_deliveries') THEN 'publication'
    ELSE 'journey'
  END;
  PERFORM pg_catalog.pg_notify('og7_sandbox_change', topic);
  IF TG_TABLE_NAME IN ('calendar_ai_reservations', 'publication_worker_settings') THEN
    PERFORM pg_catalog.pg_notify('og7_sandbox_change', 'dispatch');
  ELSIF TG_TABLE_NAME = 'publication_deliveries' AND TG_OP <> 'DELETE' THEN
    IF NEW.status IN ('draft','approved') AND NEW.mode='mock' THEN
      PERFORM pg_catalog.pg_notify('og7_sandbox_change', 'dispatch');
    END IF;
  END IF;
  RETURN NULL;
END $body$;
COMMIT;
