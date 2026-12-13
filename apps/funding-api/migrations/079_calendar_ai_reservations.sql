-- New assisted preparations require a confirmed calendar choice. Existing jobs keep their policy.
ALTER TABLE calendar_ai_jobs ADD COLUMN source_basis JSONB;
ALTER TABLE calendar_ai_jobs ADD COLUMN basis_digest TEXT;
ALTER TABLE calendar_ai_jobs ADD COLUMN requires_confirmation BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE calendar_ai_reservations (
 request_id UUID PRIMARY KEY,
 tenant_id TEXT NOT NULL,
 job_id UUID NOT NULL REFERENCES calendar_ai_jobs(id),
 contribution_id UUID NOT NULL REFERENCES fund_contributions(id),
 obligation_id UUID NOT NULL REFERENCES sponsorship_obligations(id),
 option_id TEXT NOT NULL,
 plan_digest TEXT NOT NULL,
 request_hash TEXT NOT NULL,
 slot_id UUID NOT NULL REFERENCES publication_slots(id),
 batch_id UUID NOT NULL REFERENCES sponsor_publication_batches(id),
 actor TEXT NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(job_id,obligation_id)
);
CREATE INDEX calendar_ai_reservations_obligation ON calendar_ai_reservations(tenant_id,obligation_id,created_at DESC);
