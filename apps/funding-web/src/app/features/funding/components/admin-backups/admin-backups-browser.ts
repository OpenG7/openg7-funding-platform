export interface AdminBackupsBrowser {
  now(): number;
  randomUUID(): string;
  readPendingId(): string | null;
  readLegacyId(): string | null;
  clearLegacyId(id: string): void;
  writePendingId(id: string | null): void;
}

const legacyKey = 'openg7-backup-request';

function readId(key: string): string | null {
  try {
    const id = sessionStorage.getItem(key);
    return id &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        id
      )
      ? id
      : null;
  } catch {
    return null;
  }
}

/** Browser recovery is optional; creating the adapter reads no browser globals. */
export function createAdminBackupsBrowser(
  actorId?: string
): AdminBackupsBrowser {
  const storageKey = actorId ? legacyKey + ':' + actorId : legacyKey;
  return {
    now: () => Date.now(),
    randomUUID: () => crypto.randomUUID(),
    readPendingId: () => readId(storageKey),
    readLegacyId: () => (actorId ? readId(legacyKey) : null),
    clearLegacyId: (id) => {
      try {
        if (actorId && readId(legacyKey) === id)
          sessionStorage.removeItem(legacyKey);
      } catch {
        // A future read can safely verify the same receipt again.
      }
    },
    writePendingId: (id) => {
      try {
        if (id) sessionStorage.setItem(storageKey, id);
        else sessionStorage.removeItem(storageKey);
      } catch {
        /* The server still deduplicates requests when storage is unavailable. */
      }
    }
  };
}
