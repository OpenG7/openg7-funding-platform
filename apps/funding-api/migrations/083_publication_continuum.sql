-- Zero keeps a destination on its scheduled recurrences only.
ALTER TABLE publication_feeds ADD COLUMN continuous_interval_minutes INTEGER NOT NULL DEFAULT 6
  CHECK (continuous_interval_minutes BETWEEN 0 AND 1440);

-- A social approval never implies permission to announce it on the website.
ALTER TABLE publication_deliveries ADD COLUMN public_schedule BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX calendar_flow_batch ON calendar_ai_reservations(batch_id) WHERE option_id LIKE 'flow-%';
CREATE INDEX publication_last_effective ON publication_deliveries(feed_id, published_at) WHERE status='published';
