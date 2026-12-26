import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';

import type { Pool } from 'pg';

import { isValidUuid } from '../business-helpers/request-validation.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import type { SponsorMediaStorage } from '../sponsor-media-storage.js';

import { cohereAltAdapter, visionVersion } from './cohere.js';
import { requireAnalysis, type MediaAnalysisRow } from './shared.js';
import { startAnalysisRun } from './start.js';
import { tickSponsorMediaAnalysis } from './worker.js';

interface Grant {
  contributionId: string;
  authorizationId: string;
  locale: 'fr-CA' | 'en';
  from: string;
  until: string;
  cohereAltText: true;
}
export function activeGrants(value: unknown, now = Date.now()): Grant[] {
  requireAnalysis(
    Array.isArray(value) && value.length <= 100,
    'MEDIA_ANALYSIS_INVALID'
  );
  const seen = new Set<string>();
  return value.filter((g: Grant) => {
    requireAnalysis(
      g &&
        g.cohereAltText === true &&
        isValidUuid(g.contributionId) &&
        isValidUuid(g.authorizationId) &&
        (g.locale === 'fr-CA' || g.locale === 'en') &&
        typeof g.from === 'string' &&
        typeof g.until === 'string' &&
        Date.parse(g.from) < Date.parse(g.until) &&
        !seen.has(g.contributionId.toLowerCase()),
      'MEDIA_ANALYSIS_INVALID'
    );
    seen.add(g.contributionId.toLowerCase());
    return Date.parse(g.from) <= now && now < Date.parse(g.until);
  });
}
const eligible = `a.deleted_at IS NULL AND a.uploaded_by='sponsor' AND a.review_status='pending_review'
AND a.alt_text IS NULL AND a.public_url IS NULL AND a.created_at >= g."from" AND a.created_at < g."until"
AND clock_timestamp() >= g."from" AND clock_timestamp()<g."until"
AND c.status='paid' AND c.sponsor_review_status IS DISTINCT FROM 'rejected'
AND sponsor_media_effective_usage(a.id)->>'state'='confirmed'
AND COALESCE(sponsor_media_effective_usage(a.id)->>'restrictions','')=''
AND sponsor_media_current_usage_acceptance(a.id) IS NOT NULL`;
const source = `FROM jsonb_to_recordset($1::jsonb) AS g("contributionId" uuid,"authorizationId" uuid,"from" timestamptz,"until" timestamptz,locale text)
JOIN sponsor_media_assets a ON a.contribution_id=g."contributionId"
JOIN fund_contributions c ON c.id=a.contribution_id`;
async function enqueue(pool: Pool, grants: Grant[]) {
  await withPostgresTransaction(pool, async (db) => {
    const candidate = (
      await db.query<{
        assetId: string;
        contributionId: string;
        expectedVersion: string;
        actor: string;
      }>(
        `
SELECT a.id AS "assetId",a.contribution_id AS "contributionId",a.updated_at::text AS "expectedVersion",
'cohere-alt:'||g."authorizationId"::text AS actor ${source}
WHERE ${eligible}
AND NOT EXISTS (SELECT 1 FROM sponsor_media_analysis_runs r WHERE r.asset_id=a.id)
ORDER BY a.created_at,a.id LIMIT 1 FOR UPDATE OF a SKIP LOCKED`,
        [JSON.stringify(grants)]
      )
    ).rows[0];
    if (candidate)
      await startAnalysisRun(
        db,
        { ...candidate, requestId: randomUUID(), rerun: false },
        candidate.actor,
        visionVersion
      );
  });
}
export async function authorizeRun(
  pool: Pool,
  run: MediaAnalysisRow,
  grants: Grant[]
) {
  requireAnalysis(run.attempts === 1, 'MEDIA_ANALYSIS_STALE');
  const row = (
    await pool.query<{ locale: 'fr-CA' | 'en' }>(
      `SELECT g.locale ${source}
JOIN sponsor_media_analysis_runs r ON r.asset_id=a.id
WHERE ${eligible} AND r.id=$2 AND a.checksum_sha256=r.checksum AND r.state='processing'
AND r.lease_expires_at>clock_timestamp() AND r.attempts=1
AND r.requested_by='cohere-alt:'||g."authorizationId"::text`,
      [JSON.stringify(grants), run.id]
    )
  ).rows[0];
  requireAnalysis(row, 'MEDIA_ANALYSIS_STALE');
  return row.locale;
}
export function withCohereQueue(
  local: { tick(): Promise<void> },
  pool: Pool,
  storage: Pick<SponsorMediaStorage, 'readPrivateObject'>,
  env: NodeJS.ProcessEnv
) {
  const keyPath = env.FUNDING_MEDIA_COHERE_KEY_FILE,
    grantPath = env.FUNDING_MEDIA_COHERE_GRANTS_FILE;
  if (!keyPath || !grantPath) return local;
  const grants = async () =>
    activeGrants(JSON.parse(await readFile(grantPath, 'utf8')));
  let next = 0;
  return {
    async tick() {
      await local.tick();
      if (Date.now() < next) return;
      next = Date.now() + 30000;
      try {
        const list = await grants();
        if (!list.length) return;
        const key = (await readFile(keyPath, 'utf8')).trim();
        requireAnalysis(key && !/\s/.test(key), 'MEDIA_ANALYSIS_INVALID');
        await enqueue(pool, list);
        await tickSponsorMediaAnalysis(pool, storage, {
          version: visionVersion,
          forRun: (run) =>
            cohereAltAdapter(async () => ({
              key,
              locale: await authorizeRun(pool, run, await grants())
            }))
        });
      } catch {
        throw new Error('MEDIA_COHERE_QUEUE_UNAVAILABLE');
      }
    }
  };
}
