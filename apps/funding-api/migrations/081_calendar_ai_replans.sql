ALTER TABLE calendar_ai_jobs ADD COLUMN remote_mission_id UUID;
ALTER TABLE calendar_ai_jobs ADD COLUMN replan_request_id UUID;
ALTER TABLE calendar_ai_jobs ADD COLUMN replan_obligation_id UUID;
ALTER TABLE calendar_ai_jobs ADD COLUMN replan_excluded_starts_at TIMESTAMPTZ;

CREATE UNIQUE INDEX calendar_ai_remote_mission_unique
  ON calendar_ai_jobs(tenant_id,remote_mission_id)
  WHERE remote_mission_id IS NOT NULL;

ALTER TABLE preflight_workshop_requests
  DROP CONSTRAINT preflight_workshop_requests_action_check;
ALTER TABLE preflight_workshop_requests
  ADD CONSTRAINT preflight_workshop_requests_action_check
  CHECK (action IN ('prepare','adopt','calendar_replan'));
