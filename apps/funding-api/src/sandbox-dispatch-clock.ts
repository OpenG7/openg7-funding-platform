import type { Pool } from 'pg';

import {
  assemblyLeadSeconds,
  pendingSoloSql,
  prepareClosingGroups
} from './publication-automation/sandbox-collective.js';

/** Hints only. All claims and authorization remain in the normal worker. */
export function sandboxDispatchClock(
  pool: Pool,
  worker: {
    tick(): Promise<void>;
    heartbeat(): Promise<void>;
  },
  reconcile?: () => Promise<void>
) {
  let timer: NodeJS.Timeout | undefined;
  let running = false;
  let pending = false;
  function schedule(ms: number) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      void tick().catch(() =>
        console.error('Sandbox dispatch interrupted; awaiting reconciliation.')
      );
    }, ms);
    timer.unref();
  }
  function wake() {
    if (pending) return;
    pending = true;
    if (!running) schedule(100);
  }
  async function tick() {
    if (running) return wake();
    clearTimeout(timer);
    running = true;
    pending = false;
    const start = new Date();
    try {
      if (reconcile)
        await prepareClosingGroups(pool).catch(() =>
          console.warn('Collective preparation delayed.')
        );
      await worker.tick();
      if (reconcile)
        await reconcile().catch(() =>
          console.warn('Collective recovery delayed.')
        );
      // Include deadlines crossed during this cycle. Never spin on blocked overdue rows.
      const result = await pool.query<{ due: Date | null }>(
        `
        SELECT min(deadline) AS due FROM (
        SELECT greatest(scheduled_at,next_attempt_at) AS deadline
        FROM publication_deliveries
        WHERE mode='mock' AND status='approved'
          AND greatest(scheduled_at,next_attempt_at)>$1
        UNION ALL SELECT s.starts_at - interval '${assemblyLeadSeconds} seconds' ${pendingSoloSql}
          AND s.starts_at - interval '${assemblyLeadSeconds} seconds'>$1
        UNION ALL SELECT s.starts_at ${pendingSoloSql} AND s.starts_at>$1) deadlines`,
        [start]
      );
      const due = result.rows[0]?.due;
      if (due)
        schedule(Math.max(1, Math.min(2147483647, due.getTime() - Date.now())));
    } finally {
      running = false;
      if (pending) schedule(100);
    }
  }
  return { tick, wake, heartbeat: () => worker.heartbeat() };
}
