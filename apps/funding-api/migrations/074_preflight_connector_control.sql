-- No activation, mission creation or historical backfill.
ALTER TABLE preflight_worker_heartbeats ADD COLUMN administrative_control BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE preflight_connector_settings (
  tenant_id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL,
  version INTEGER NOT NULL CHECK (version > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE preflight_connector_commands (
  request_id UUID PRIMARY KEY,
  actor TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  enabled BOOLEAN NOT NULL,
  expected_version INTEGER NOT NULL CHECK (expected_version >= 0),
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE FUNCTION preflight_connector_command_immutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'preflight connector commands are immutable' USING ERRCODE='23514';
END;
$$;
CREATE TRIGGER preflight_connector_commands_immutable BEFORE UPDATE OR DELETE ON preflight_connector_commands
  FOR EACH ROW EXECUTE FUNCTION preflight_connector_command_immutable();
