-- Keep the last reviewed proposal intact until its replacement passes validation.
ALTER TABLE calendar_ai_jobs ADD COLUMN replan_payload JSONB;

-- Immutable snapshot at confirmation. Historical receipts have no verified provenance.
ALTER TABLE calendar_ai_reservations ADD COLUMN provenance JSONB;
