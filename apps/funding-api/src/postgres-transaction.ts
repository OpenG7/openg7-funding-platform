import type { PoolClient } from 'pg';

interface PostgresConnectionSource {
  connect(): Promise<PoolClient>;
}

interface PostgresTransactionOptions<T> {
  /** Read all projections from one stable snapshot and reject database writes. */
  readonly readOnlySnapshot?: boolean;
  /** Keep related reads/writes on one stable snapshot; callers handle conflicts. */
  readonly repeatableRead?: boolean;
  /** Serialize before BEGIN. Even a SELECT waiting for an xact lock takes a snapshot. */
  readonly lockBeforeSnapshot?: string;
  /** Roll back a declined result, including any writes made before the decision. */
  readonly shouldCommit?: (result: T) => boolean;
  /** Keep the operation failure if its rollback also fails. */
  readonly preserveOriginalError?: boolean;
  /** Notify only after the server has acknowledged rollback on this connection. */
  readonly onRollbackConfirmed?: () => void;
}

/** Own one transaction and release its client before resolving the result. */
export const withPostgresTransaction = async <T>(
  pool: PostgresConnectionSource,
  operation: (client: PoolClient) => Promise<T>,
  options: PostgresTransactionOptions<T> = {}
): Promise<T> => {
  const client = await pool.connect();
  let rollbackAttempted = false;
  const lock = options.lockBeforeSnapshot;
  try {
    if (lock !== undefined)
      await client.query('SELECT pg_advisory_lock(hashtextextended($1,0))', [
        lock
      ]);
    await client.query(
      options.readOnlySnapshot
        ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY'
        : options.repeatableRead
          ? 'BEGIN ISOLATION LEVEL REPEATABLE READ'
          : 'BEGIN'
    );
    const result = await operation(client);
    if (options.shouldCommit?.(result) === false) {
      rollbackAttempted = true;
      await client.query('ROLLBACK');
      options.onRollbackConfirmed?.();
    } else {
      await client.query('COMMIT');
    }
    return result;
  } catch (error) {
    if (!rollbackAttempted) {
      if (options.preserveOriginalError) {
        await client
          .query('ROLLBACK')
          .then(() => options.onRollbackConfirmed?.())
          .catch(() => undefined);
      } else {
        await client.query('ROLLBACK');
        options.onRollbackConfirmed?.();
      }
    }
    throw error;
  } finally {
    if (lock === undefined) client.release();
    else {
      // Never return a connection with an unconfirmed session lock to the pool.
      const unlocked = await client
        .query<{ unlocked: boolean }>(
          'SELECT pg_advisory_unlock(hashtextextended($1,0)) AS unlocked',
          [lock]
        )
        .then((result) => result.rows[0]?.unlocked === true)
        .catch(() => false);
      client.release(!unlocked);
    }
  }
};
