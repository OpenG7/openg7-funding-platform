/** Only native, empty, mutable recurrence slots can be reused by assisted confirmation. */
export const emptyCalendarRecurrenceSql = (
  slot = 's'
) => `(${slot}.status='open' AND EXISTS (
  SELECT 1 FROM sponsor_publication_batches empty_batch JOIN publication_recurrences recurrence ON recurrence.batch_id=empty_batch.id
  WHERE empty_batch.slot_id=${slot}.id AND empty_batch.status='open'
    AND NOT EXISTS(SELECT 1 FROM sponsor_publication_drafts member WHERE member.batch_id=empty_batch.id OR member.slot_id=${slot}.id)
    AND NOT EXISTS(SELECT 1 FROM publication_deliveries delivery WHERE delivery.batch_id=empty_batch.id AND delivery.status<>'cancelled')
    AND NOT EXISTS(SELECT 1 FROM calendar_ai_reservations reservation WHERE reservation.slot_id=${slot}.id)))`;
