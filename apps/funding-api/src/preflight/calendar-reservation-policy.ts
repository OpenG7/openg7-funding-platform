/** Only native, empty, mutable recurrence slots can be reused by assisted confirmation. */
export const emptyCalendarRecurrenceSql = (
  slot = 's'
) => `(${slot}.status='open' AND EXISTS (
  SELECT 1 FROM sponsor_publication_batches empty_batch JOIN publication_recurrences recurrence ON recurrence.batch_id=empty_batch.id
  WHERE empty_batch.slot_id=${slot}.id AND empty_batch.status='open'
    AND NOT EXISTS(SELECT 1 FROM sponsor_publication_drafts member WHERE member.batch_id=empty_batch.id OR member.slot_id=${slot}.id)
    AND NOT EXISTS(SELECT 1 FROM publication_deliveries delivery WHERE delivery.batch_id=empty_batch.id AND delivery.status<>'cancelled')
    AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations reservation WHERE reservation.slot_id=${slot}.id)))`;

/** Only mutable assisted collective lots with a free place for a distinct partner may be joined. */
export const sharedCalendarSlotSql = (
  format: string,
  contribution: string,
  tenant: string,
  slot = 's'
) => `(${slot}.status='open' AND EXISTS (
  SELECT 1 FROM sponsor_publication_batches shared_batch WHERE shared_batch.slot_id=${slot}.id AND shared_batch.status='open'
    AND NOT EXISTS(SELECT 1 FROM publication_slots other_slot WHERE other_slot.feed_target=${slot}.feed_target AND other_slot.channel=${slot}.channel
      AND other_slot.starts_at=${slot}.starts_at AND other_slot.id<>${slot}.id AND other_slot.status<>'cancelled')
    AND shared_batch.publication_format=${format} AND shared_batch.publication_format IN ('collective_text','collective_composite','image_collection')
    AND EXISTS(SELECT 1 FROM calendar_ai_reservations r WHERE r.slot_id=${slot}.id)
    AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations r WHERE r.slot_id=${slot}.id AND r.tenant_id<>${tenant})
    AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations r WHERE r.slot_id=${slot}.id AND r.contribution_id=${contribution}::uuid)
    AND NOT EXISTS(SELECT 1 FROM sponsor_publication_drafts d WHERE d.batch_id=shared_batch.id AND d.contribution_id=${contribution}::uuid)
    AND NOT EXISTS(SELECT 1 FROM publication_deliveries delivery WHERE delivery.batch_id=shared_batch.id AND delivery.status<>'cancelled'
      AND NOT (delivery.status='draft' AND delivery.auto_managed))
    AND (SELECT count(DISTINCT obligation_id) FROM (
      SELECT r.obligation_id FROM calendar_ai_reservations r WHERE r.slot_id=${slot}.id
      UNION SELECT d.obligation_id FROM sponsor_publication_drafts d WHERE d.batch_id=shared_batch.id AND d.status NOT IN ('cancelled','rejected')
    ) members)<LEAST(${slot}.capacity,shared_batch.capacity)))`;
