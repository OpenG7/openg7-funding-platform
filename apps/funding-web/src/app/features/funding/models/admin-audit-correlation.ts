import type { AdminAuditLogEntry } from '@openg7/funding-core';

/** Only an explicit correlation UUID belongs in the journal. Never search arbitrary metadata. */
export function auditCorrelation(entry: AdminAuditLogEntry): string | null {
  const id = entry.metadata?.['correlationId'];
  return typeof id === 'string' &&
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)
    ? id
    : null;
}
