CREATE TABLE publication_series (
  id UUID PRIMARY KEY,
  request JSONB NOT NULL,
  occurrences TIMESTAMPTZ[] NOT NULL,
  actor TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE publication_slots ADD COLUMN series_id UUID REFERENCES publication_series(id);
CREATE INDEX publication_slots_series_id ON publication_slots(series_id) WHERE series_id IS NOT NULL;

-- Legacy single-slot writers must respect reservations created by a series.
CREATE FUNCTION protect_publication_series_slot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status <> 'cancelled' AND EXISTS (
    SELECT 1 FROM publication_slots other
    WHERE other.id <> NEW.id AND other.feed_target=NEW.feed_target
      AND other.channel=NEW.channel AND other.starts_at=NEW.starts_at
      AND other.status <> 'cancelled'
      AND (other.series_id IS NOT NULL OR NEW.series_id IS NOT NULL)
  ) THEN
    RAISE EXCEPTION 'PUBLICATION_SERIES_SLOT_CONFLICT' USING ERRCODE='23505';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER publication_series_slot_guard BEFORE INSERT OR UPDATE ON publication_slots
FOR EACH ROW EXECUTE FUNCTION protect_publication_series_slot();
