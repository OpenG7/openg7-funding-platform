-- Fixed global aggregate: no process IDs, hosts, secrets or growing per-instance log.
CREATE TABLE publication_worker_activity (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  last_seen_at TIMESTAMPTZ,
  last_cycle_started_at TIMESTAMPTZ,
  last_cycle_completed_at TIMESTAMPTZ,
  last_paused_at TIMESTAMPTZ,
  last_error_at TIMESTAMPTZ,
  last_error_code TEXT CHECK (last_error_code IS NULL OR last_error_code='WORKER_CYCLE_FAILED')
);
-- No initial heartbeat: only an actual process signal or cycle writes observations.
