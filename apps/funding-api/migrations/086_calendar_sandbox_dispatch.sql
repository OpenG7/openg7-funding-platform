-- Only new, explicitly authorized mock reservations carry a dispatch scope.
ALTER TABLE calendar_ai_reservations
  ADD COLUMN sandbox_dispatch_digest TEXT
  CHECK (sandbox_dispatch_digest IS NULL OR sandbox_dispatch_digest ~ '^[a-f0-9]{64}$');
