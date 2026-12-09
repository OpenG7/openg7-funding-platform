CREATE TABLE calendar_ai_jobs (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 tenant_id TEXT NOT NULL, parent_mission_id UUID NOT NULL,
 contribution_id UUID NOT NULL REFERENCES fund_contributions(id),
 source_version INTEGER NOT NULL CHECK(source_version>0), source_digest TEXT NOT NULL,
 origin TEXT NOT NULL CHECK(origin IN ('connector','workshop')),
 state TEXT NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','processing','waiting','review_ready','blocked','obsolete')),
 payload JSONB, plan JSONB, simulated BOOLEAN,
 attempts INTEGER NOT NULL DEFAULT 0, claim_token UUID, lease_until TIMESTAMPTZ,
 next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), error_code TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(tenant_id,parent_mission_id)
);
CREATE INDEX calendar_ai_pending ON calendar_ai_jobs(tenant_id,next_attempt_at) WHERE state IN ('queued','processing','waiting');
CREATE INDEX calendar_ai_contribution ON calendar_ai_jobs(tenant_id,contribution_id,created_at);
