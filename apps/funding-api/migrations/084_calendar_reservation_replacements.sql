-- A receipt stays immutable. A later confirmation can only extend the same
-- job and obligation once, never create two initial receipts or fork the chain.
ALTER TABLE calendar_ai_reservations
  ADD COLUMN replaces_request_id UUID,
  ADD CONSTRAINT calendar_receipt_identity UNIQUE (job_id, obligation_id, request_id),
  ADD CONSTRAINT calendar_receipt_successor UNIQUE NULLS NOT DISTINCT (job_id, obligation_id, replaces_request_id),
  ADD CONSTRAINT calendar_receipt_no_self_reference CHECK (request_id <> replaces_request_id);

ALTER TABLE calendar_ai_reservations
  ADD CONSTRAINT calendar_receipt_predecessor FOREIGN KEY (job_id, obligation_id, replaces_request_id)
  REFERENCES calendar_ai_reservations (job_id, obligation_id, request_id),
  DROP CONSTRAINT calendar_ai_reservations_job_id_obligation_id_key;
