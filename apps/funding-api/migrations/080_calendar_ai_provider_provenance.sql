ALTER TABLE calendar_ai_jobs ADD COLUMN provider TEXT;
ALTER TABLE calendar_ai_jobs ADD COLUMN model TEXT;
ALTER TABLE calendar_ai_jobs ADD COLUMN estimated_cost_usd NUMERIC;

ALTER TABLE calendar_ai_jobs
  ADD CONSTRAINT calendar_ai_estimated_cost_nonnegative
  CHECK (estimated_cost_usd IS NULL OR estimated_cost_usd >= 0);
