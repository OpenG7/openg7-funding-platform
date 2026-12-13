import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';

import type { Pool, PoolClient } from 'pg';
import type {
  CalendarAiContext,
  CalendarAiOption,
  CalendarAiPlan,
  CalendarAiObservation,
  PublicationFeedSettings
} from '@openg7/funding-core';

import { recurrenceTimes } from '../publication-automation/policy.js';
import { withPostgresTransaction } from '../postgres-transaction.js';

import { loadWorkshopSource, workshopDigest } from './workshop-source.js';
import {
  calendarObligationMatches,
  calendarSourceBasis,
  loadCalendarSource,
  type CalendarSourceBasis
} from './calendar-basis.js';
import {
  emptyCalendarRecurrenceSql,
  sharedCalendarSlotSql
} from './calendar-reservation-policy.js';
import { readFundingSource } from './repository.js';
import { snapshotHash } from './source.js';
import { parseValidatedPreparation } from './result-import.js';
import { PreflightClientError } from './client.js';
import type { PreflightMission } from './contracts.js';
import type { EnabledPreflightConfig } from './config.js';
import type { PreflightTransport } from './worker.js';

type Db = Pick<PoolClient, 'query'>;
export interface CalendarJob {
  id: string;
  tenant_id: string;
  parent_mission_id: string;
  contribution_id: string;
  source_version: number;
  source_digest: string;
  origin: 'connector' | 'workshop';
  state: string;
  payload: PreflightMission | null;
  plan: CalendarAiPlan | null;
  simulated: boolean | null;
  attempts: number;
  claim_token: string;
  error_code: string | null;
  basis_digest?: string | null;
  source_basis?: CalendarSourceBasis | null;
  requires_confirmation?: boolean;
  updated_at?: Date;
}
type Job = CalendarJob;
export const calendarPlanDigest = (job: CalendarJob): string =>
  workshopDigest({
    id: job.id,
    basis: job.basis_digest ?? job.source_digest,
    plan: job.plan,
    settings: job.payload?.input.calendarFeedDigest
  });
class CalendarError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}
const requireCalendar = (value: unknown, code: string): void => {
  if (!value) throw new CalendarError(code);
};

export function validateCalendarPlan(
  raw: unknown,
  context: CalendarAiContext
): CalendarAiPlan {
  requireCalendar(
    !!raw && typeof raw === 'object' && !Array.isArray(raw),
    'CALENDAR_OUTPUT_INVALID'
  );
  const selections = (raw as CalendarAiPlan).selections;
  requireCalendar(
    Object.keys(raw as object).length === 1 &&
      Array.isArray(selections) &&
      selections.length === context.items.length,
    'CALENDAR_OUTPUT_INVALID'
  );
  const seen = new Set<string>();
  for (const choice of selections) {
    requireCalendar(
      choice &&
        Object.keys(choice).length === 3 &&
        typeof choice.itemId === 'string' &&
        !seen.has(choice.itemId) &&
        typeof choice.reason === 'string' &&
        choice.reason.length > 0 &&
        choice.reason.length <= 500,
      'CALENDAR_OUTPUT_INVALID'
    );
    requireCalendar(
      context.items.some(
        (item) =>
          item.id === choice.itemId &&
          item.options.some((option) => option.id === choice.optionId)
      ),
      'CALENDAR_OPTION_NOT_ALLOWED'
    );
    seen.add(choice.itemId);
  }
  return {
    selections: selections.map((s) => ({
      itemId: s.itemId,
      optionId: s.optionId,
      reason: s.reason
    }))
  };
}
export async function currentCalendarSource(
  db: Db,
  job: Job,
  obligationId?: string
) {
  const source = await loadCalendarSource(db, job.contribution_id);
  requireCalendar(
    source.active && source.publicConsent,
    'CALENDAR_SOURCE_OBSOLETE'
  );
  if (job.basis_digest) {
    const current = calendarSourceBasis(source);
    const eligible = source.destinations.filter((d) =>
      calendarObligationMatches(job.source_basis, current, d.obligationId)
    );
    requireCalendar(
      obligationId
        ? eligible.some((d) => d.obligationId === obligationId)
        : eligible.length > 0,
      'CALENDAR_SOURCE_OBSOLETE'
    );
    const imported =
      job.origin === 'workshop'
        ? await db.query(
            `SELECT id FROM preflight_workshop_proposals WHERE tenant_id=$1 AND mission_id=$2::uuid AND contribution_id=$3::uuid LIMIT 1`,
            [job.tenant_id, job.parent_mission_id, job.contribution_id]
          )
        : await db.query(
            `SELECT mission_id FROM preflight_preparations WHERE tenant_id=$1 AND mission_id=$2::uuid LIMIT 1`,
            [job.tenant_id, job.parent_mission_id]
          );
    requireCalendar(imported.rowCount, 'CALENDAR_SOURCE_OBSOLETE');
    return { ...source, destinations: eligible };
  }
  if (job.origin === 'workshop') {
    requireCalendar(
      source.digest === job.source_digest,
      'CALENDAR_SOURCE_OBSOLETE'
    );
    const parent = await db.query(
      `SELECT id FROM preflight_workshop_missions WHERE id=$1 AND tenant_id=$2 AND contribution_id=$3 AND snapshot_digest=$4 AND mission_status IN ('review_ready','completed')`,
      [
        job.parent_mission_id,
        job.tenant_id,
        job.contribution_id,
        job.source_digest
      ]
    );
    requireCalendar(parent.rowCount, 'CALENDAR_SOURCE_OBSOLETE');
  } else {
    const parent = (
      await db.query<{ commitment_id: string }>(
        `SELECT commitment_id FROM preflight_missions WHERE mission_id=$1 AND tenant_id=$2 AND current AND source_hash=$3`,
        [job.parent_mission_id, job.tenant_id, job.source_digest]
      )
    ).rows[0];
    requireCalendar(parent, 'CALENDAR_SOURCE_OBSOLETE');
    const facts = await readFundingSource(db, parent!.commitment_id);
    requireCalendar(
      facts && facts.eligible && snapshotHash(facts) === job.source_digest,
      'CALENDAR_SOURCE_OBSOLETE'
    );
  }
  return {
    ...source,
    destinations: (
      await loadWorkshopSource(db, job.contribution_id)
    ).destinations.map((d) => ({
      ...d,
      publicationFormat: source.destinations.find(
        (s) => s.obligationId === d.obligationId
      )?.publicationFormat
    }))
  };
}
const currentSource = currentCalendarSource;
export async function calendarFeedSettings(db: Db) {
  return (
    await db.query<
      PublicationFeedSettings & { id: CalendarAiOption['feedId'] }
    >(
      `SELECT id,paused,auto_prepare AS "autoPrepare",timezone,weekdays,to_char(local_time,'HH24:MI') AS "localTime",capacity,horizon_days AS "horizonDays" FROM publication_feeds ORDER BY id`
    )
  ).rows;
}
const feedSettings = calendarFeedSettings;

/** One dossier cannot promise two incompatible passages at the same feed/date. Keep at least one authoritative option per item. */
export function allocateCalendarOptions(
  items: CalendarAiContext['items']
): CalendarAiContext['items'] {
  const owners = new Map<string, string>();
  const key = (option: CalendarAiOption) =>
    option.feedId + '@' + option.startsAt;
  const visit = (id: string, seen: Set<string>): boolean => {
    const item = items.find((i) => i.id === id)!;
    for (const option of item.options) {
      const at = key(option);
      if (seen.has(at)) continue;
      seen.add(at);
      const previous = owners.get(at);
      if (!previous || visit(previous, seen)) {
        owners.set(at, id);
        return true;
      }
    }
    return false;
  };
  for (const item of [...items].sort(
    (a, b) => a.options.length - b.options.length
  ))
    requireCalendar(visit(item.id, new Set()), 'CALENDAR_NO_AVAILABLE_SLOT');
  for (const item of items)
    for (const option of item.options)
      if (!owners.has(key(option))) owners.set(key(option), item.id);
  return items.map((item) => ({
    ...item,
    options: item.options.filter(
      (option) => owners.get(key(option)) === item.id
    )
  }));
}
async function prepareRequest(
  db: Db,
  job: Job,
  config: EnabledPreflightConfig
): Promise<PreflightMission> {
  const source = await currentSource(db, job);
  const feeds = await feedSettings(db);
  const occupied = (
    await db.query<{ feed_target: string; channel: string; starts_at: Date }>(
      `SELECT feed_target,channel,starts_at FROM publication_slots s WHERE status<>'cancelled' AND starts_at>NOW() AND starts_at<NOW()+INTERVAL '29 days' AND NOT ${emptyCalendarRecurrenceSql()}`
    )
  ).rows;
  const used = (
    await db.query<{ feed_id: string; scheduled_at: Date }>(
      `SELECT feed_id,scheduled_at FROM publication_deliveries WHERE status NOT IN ('cancelled','failed') AND scheduled_at>NOW() AND scheduled_at<NOW()+INTERVAL '29 days'`
    )
  ).rows;
  const items: { id: string; options: CalendarAiOption[] }[] = [];
  for (const destination of source.destinations.filter(
    (d) => d.destination !== 'website'
  )) {
    const feedId = (destination.target +
      ':' +
      destination.destination) as CalendarAiOption['feedId'];
    const feed = feeds.find((f) => f.id === feedId);
    requireCalendar(feed, 'CALENDAR_FEED_MISSING');
    const fixed = (
      await db.query<{ id: string; starts_at: Date; timezone: string }>(
        `SELECT s.id,s.starts_at,s.timezone FROM sponsor_publication_drafts d LEFT JOIN sponsor_publication_batches b ON b.id=d.batch_id JOIN publication_slots s ON s.id=COALESCE(d.slot_id,b.slot_id) WHERE d.obligation_id=$1 AND s.feed_target=$2 AND s.channel=$3 AND s.status<>'cancelled'`,
        [destination.obligationId, destination.target, destination.destination]
      )
    ).rows;
    requireCalendar(fixed.length <= 1, 'CALENDAR_FIXED_SLOT_AMBIGUOUS');
    const deadline = (
      await db.query<{ due_at: Date | null }>(
        'SELECT due_at FROM sponsorship_obligation_timing WHERE obligation_id=$1::uuid',
        [destination.obligationId]
      )
    ).rows[0]?.due_at;
    const shared = (
      await db.query<{ id: string; starts_at: Date; timezone: string }>(
        `SELECT s.id,s.starts_at,s.timezone FROM publication_slots s WHERE s.feed_target=$1 AND s.channel=$2 AND s.starts_at>NOW() AND s.starts_at<NOW()+INTERVAL '29 days'
       AND ${sharedCalendarSlotSql('$3', '$4')} ORDER BY s.starts_at,s.id LIMIT 4`,
        [
          destination.target,
          destination.destination,
          destination.publicationFormat ??
            (destination.format === 'individual'
              ? 'individual_text'
              : 'collective_text'),
          job.contribution_id
        ]
      )
    ).rows;
    const options: CalendarAiOption[] = fixed.length
      ? fixed.map((s) => ({
          id: 'fixed-' + s.id,
          startsAt: s.starts_at.toISOString(),
          feedId,
          timezone: s.timezone
        }))
      : [
          ...shared.map((s) => ({
            id: 'shared-' + s.id,
            startsAt: s.starts_at.toISOString(),
            feedId,
            timezone: s.timezone
          })),
          ...recurrenceTimes(feed!, new Date())
            .filter(
              (at) =>
                !occupied.some(
                  (s) =>
                    s.feed_target === destination.target &&
                    s.channel === destination.destination &&
                    s.starts_at.toISOString() === at
                ) &&
                !used.some(
                  (d) =>
                    d.feed_id === feedId && d.scheduled_at.toISOString() === at
                )
            )
            .map((at) => ({
              id: workshopDigest({ feedId, at }).slice(0, 32),
              startsAt: at,
              feedId,
              timezone: feed!.timezone
            }))
        ].slice(0, 4);
    if (deadline)
      options.splice(
        0,
        options.length,
        ...options.filter((o) => Date.parse(o.startsAt) <= deadline.getTime())
      );
    requireCalendar(
      options.length &&
        options.every((o) => Date.parse(o.startsAt) > Date.now()),
      'CALENDAR_NO_AVAILABLE_SLOT'
    );
    items.push({ id: destination.obligationId, options });
  }
  requireCalendar(
    items.length > 0 && items.length <= 20,
    'CALENDAR_NO_SOCIAL_DESTINATIONS'
  );
  const calendarContext: CalendarAiContext = {
    items: allocateCalendarOptions(items)
  };
  return {
    schemaVersion: '1.0',
    missionId: job.id,
    eventId: job.id,
    tenantId: job.tenant_id,
    source: {
      application: 'funding-platform',
      subjectType: 'publication-calendar',
      subjectId: job.parent_mission_id,
      version: job.source_version
    },
    workflow: { type: 'publication-calendar-preparation-v1', version: '1.0' },
    constraints: {
      humanApprovalRequired: true,
      maxCostUsd: config.maxCostUsd,
      maxAttempts: 3,
      timeoutMs: 30000
    },
    input: {
      calendarContext,
      calendarFeedDigest: workshopDigest(feeds),
      sourceSnapshotDigest: workshopDigest(calendarContext)
    }
  };
}
/** One persistent, fenced job per imported Preflight mission. No reservation or delivery port. */
export function createCalendarAiRelay(
  pool: Pool,
  config: EnabledPreflightConfig,
  client: PreflightTransport
) {
  return {
    async tick(): Promise<void> {
      const token = randomUUID();
      await pool.query(
        `UPDATE calendar_ai_jobs SET state='blocked',error_code='CALENDAR_ATTEMPTS_EXHAUSTED',claim_token=NULL,lease_until=NULL WHERE tenant_id=$1 AND attempts>=5 AND state IN ('queued','waiting','processing') AND (state<>'processing' OR lease_until<NOW())`,
        [config.tenantId]
      );
      const job = (
        await pool.query<Job>(
          `UPDATE calendar_ai_jobs SET state='processing',claim_token=$2::uuid,lease_until=NOW()+INTERVAL '120 seconds',attempts=attempts+1,updated_at=NOW() WHERE id=(SELECT id FROM calendar_ai_jobs WHERE tenant_id=$1 AND attempts<5 AND next_attempt_at<=NOW() AND (state IN ('queued','waiting') OR (state='processing' AND lease_until<NOW())) ORDER BY created_at,id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING *`,
          [config.tenantId, token]
        )
      ).rows[0];
      if (!job) return;
      try {
        const payload = await withPostgresTransaction(pool, async (db) => {
          await currentSource(db, job);
          const request =
            job.payload ?? (await prepareRequest(db, job, config));
          const update = await db.query(
            `UPDATE calendar_ai_jobs SET payload=$3::jsonb WHERE id=$1 AND claim_token=$2 AND state='processing'`,
            [job.id, token, JSON.stringify(request)]
          );
          requireCalendar(update.rowCount, 'CALENDAR_STALE_CLAIM');
          return request;
        });
        // Re-submit with exactly the same mission/event IDs after an uncertain response.
        await client.submit(payload);
        const detail = await client.getMission(job.id);
        requireCalendar(
          isDeepStrictEqual(detail.mission.input, payload.input) &&
            detail.mission.id === job.id &&
            detail.mission.workflow.type ===
              'publication-calendar-preparation-v1',
          'CALENDAR_RESPONSE_MISMATCH'
        );
        requireCalendar(
          detail.mission.status !== 'waiting_input',
          'CALENDAR_REMOTE_NEEDS_INPUT'
        );
        requireCalendar(
          !['failed', 'cancelled', 'superseded'].includes(
            detail.mission.status
          ),
          'CALENDAR_REMOTE_FAILED'
        );
        const preparation = parseValidatedPreparation(detail, {
          tenantId: job.tenant_id,
          subjectType: 'publication-calendar',
          allowCompleted: true,
          subjectId: payload.source.subjectId,
          sourceVersion: job.source_version,
          sourceHash: payload.input.sourceSnapshotDigest as string
        });
        const plan = preparation
          ? validateCalendarPlan(
              JSON.parse(preparation.body),
              payload.input.calendarContext as unknown as CalendarAiContext
            )
          : null;
        await withPostgresTransaction(pool, async (db) => {
          await db.query(
            'SELECT id FROM fund_contributions WHERE id=$1::uuid FOR UPDATE',
            [job.contribution_id]
          );
          const current = await currentSource(db, job);
          requireCalendar(
            workshopDigest(await feedSettings(db)) ===
              payload.input.calendarFeedDigest,
            'CALENDAR_SETTINGS_CHANGED'
          );
          if (plan) {
            const context = payload.input
              .calendarContext as unknown as CalendarAiContext;
            for (const selection of plan.selections) {
              if (
                !current.destinations.some(
                  (d) => d.obligationId === selection.itemId
                )
              )
                continue;
              const option = context.items
                .find((i) => i.id === selection.itemId)!
                .options.find((o) => o.id === selection.optionId)!;
              requireCalendar(
                Date.parse(option.startsAt) > Date.now(),
                'CALENDAR_DATE_EXPIRED'
              );
              const deadline = (
                await db.query<{ due_at: Date | null }>(
                  'SELECT due_at FROM sponsorship_obligation_timing WHERE obligation_id=$1::uuid',
                  [selection.itemId]
                )
              ).rows[0]?.due_at;
              requireCalendar(
                !deadline || Date.parse(option.startsAt) <= deadline.getTime(),
                'CALENDAR_DEADLINE_CHANGED'
              );
              if (option.id.startsWith('fixed-')) {
                const same = await db.query(
                  `SELECT s.id FROM sponsor_publication_drafts d LEFT JOIN sponsor_publication_batches b ON b.id=d.batch_id JOIN publication_slots s ON s.id=COALESCE(d.slot_id,b.slot_id) WHERE s.id=$1::uuid AND s.starts_at=$2::timestamptz AND s.status<>'cancelled' AND d.obligation_id=$3::uuid`,
                  [option.id.slice(6), option.startsAt, selection.itemId]
                );
                requireCalendar(same.rowCount, 'CALENDAR_FIXED_SLOT_CHANGED');
              } else if (option.id.startsWith('shared-')) {
                const destination = current.destinations.find(
                  (d) => d.obligationId === selection.itemId
                )!;
                const shared = await db.query(
                  `SELECT s.id FROM publication_slots s WHERE s.id=$1::uuid AND s.starts_at=$2::timestamptz AND s.feed_target=$3 AND s.channel=$4 AND ${sharedCalendarSlotSql('$5', '$6')}`,
                  [
                    option.id.slice(7),
                    option.startsAt,
                    destination.target,
                    destination.destination,
                    destination.publicationFormat ?? 'collective_text',
                    job.contribution_id
                  ]
                );
                requireCalendar(shared.rowCount, 'CALENDAR_SLOT_CONFLICT');
              } else {
                const occupied = await db.query(
                  `SELECT id FROM publication_slots s WHERE feed_target=split_part($1,':',1) AND channel=split_part($1,':',2) AND starts_at=$2::timestamptz AND status<>'cancelled' AND NOT ${emptyCalendarRecurrenceSql()} UNION ALL SELECT id FROM publication_deliveries WHERE feed_id=$1 AND scheduled_at=$2::timestamptz AND status NOT IN ('cancelled','failed')`,
                  [option.feedId, option.startsAt]
                );
                requireCalendar(!occupied.rowCount, 'CALENDAR_SLOT_CONFLICT');
              }
            }
          }
          const changed = await db.query(
            `UPDATE calendar_ai_jobs SET state=$3,plan=$4::jsonb,simulated=$5,claim_token=NULL,lease_until=NULL,attempts=0,next_attempt_at=NOW()+INTERVAL '2 seconds',error_code=NULL,updated_at=NOW() WHERE id=$1 AND claim_token=$2 AND state='processing' RETURNING id`,
            [
              job.id,
              token,
              plan ? 'review_ready' : 'waiting',
              plan ? JSON.stringify(plan) : null,
              preparation?.provenance.simulated ?? null
            ]
          );
          if (plan && changed.rowCount)
            await db.query(
              `INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata) VALUES('calendar-ai-relay','calendar_ai.prepared','calendar_ai_job',$1,'Private calendar proposal prepared',$2::jsonb)`,
              [
                job.id,
                JSON.stringify({
                  requestId: job.id,
                  parentMissionId: job.parent_mission_id,
                  result: 'review_ready',
                  count: plan.selections.length,
                  simulated: preparation!.provenance.simulated
                })
              ]
            );
        });
      } catch (error) {
        const code =
          error instanceof CalendarError
            ? error.code
            : error instanceof PreflightClientError
              ? error.code
              : 'CALENDAR_PREPARATION_FAILED';
        const retry = error instanceof PreflightClientError && error.retryable;
        await pool.query(
          `UPDATE calendar_ai_jobs SET state=$3,error_code=$4,claim_token=NULL,lease_until=NULL,next_attempt_at=NOW()+INTERVAL '10 seconds',updated_at=NOW() WHERE id=$1 AND claim_token=$2 AND state='processing'`,
          [
            job.id,
            token,
            code === 'CALENDAR_SOURCE_OBSOLETE'
              ? 'obsolete'
              : retry
                ? 'waiting'
                : 'blocked',
            code
          ]
        );
      }
    }
  };
}
export async function readCalendarAi(
  pool: Db | null,
  tenantId: string,
  contributionId?: string
): Promise<CalendarAiObservation> {
  if (!pool) return { available: false, jobs: [], partial: false };
  const rows = (
    await pool.query<Job>(
      `SELECT * FROM calendar_ai_jobs WHERE tenant_id=$1 AND ($2::uuid IS NULL OR contribution_id=$2::uuid) ORDER BY created_at DESC,id LIMIT 21`,
      [tenantId, contributionId ?? null]
    )
  ).rows;
  const reservations = (
    await pool.query<{
      job_id: string;
      basis_digest: string | null;
      source_basis: CalendarSourceBasis;
      obligation_id: string;
      slot_id: string;
      batch_id: string;
      created_at: Date;
      starts_at: Date;
    }>(
      `SELECT r.job_id,j.basis_digest,j.source_basis,r.obligation_id,r.slot_id,r.batch_id,r.created_at,s.starts_at
    FROM calendar_ai_reservations r JOIN calendar_ai_jobs j ON j.id=r.job_id
    JOIN publication_slots s ON s.id=r.slot_id JOIN sponsor_publication_batches b ON b.id=r.batch_id AND b.slot_id=s.id
    WHERE r.tenant_id=$1 AND ($2::uuid IS NULL OR r.contribution_id=$2::uuid)
      AND r.contribution_id=ANY($3::uuid[])
      AND s.status<>'cancelled' AND b.status<>'cancelled'
    ORDER BY r.created_at DESC`,
      [
        tenantId,
        contributionId ?? null,
        [...new Set(rows.map((j) => j.contribution_id))]
      ]
    )
  ).rows;
  const sources = new Map<string, CalendarSourceBasis>();
  for (const job of rows) {
    try {
      sources.set(job.id, calendarSourceBasis(await currentSource(pool, job)));
    } catch (error) {
      if (error instanceof CalendarError) job.state = 'obsolete';
      else throw error;
    }
  }
  return {
    available: true,
    partial: rows.length > 20,
    jobs: rows.slice(0, 20).map((job) => ({
      id: job.id,
      contributionId: job.contribution_id,
      parentMissionId: job.parent_mission_id,
      sourceVersion: job.source_version,
      observedAt: job.updated_at?.toISOString(),
      planDigest: job.plan ? calendarPlanDigest(job) : null,
      requiresConfirmation: job.requires_confirmation === true,
      obligationIds:
        (
          job.payload?.input.calendarContext as unknown as
            CalendarAiContext | undefined
        )?.items.map((i) => i.id) ??
        job.source_basis?.destinations
          .filter((d) => d.destination !== 'website')
          .map((d) => d.obligationId) ??
        [],
      state:
        job.state as import('@openg7/funding-core').CalendarAiJobView['state'],
      errorCode: job.error_code,
      simulated: job.simulated,
      slots:
        job.state === 'review_ready' && job.plan
          ? job.plan.selections.map((s) => ({
              ...(
                job.payload!.input
                  .calendarContext as unknown as CalendarAiContext
              ).items
                .find((i) => i.id === s.itemId)!
                .options.find((o) => o.id === s.optionId)!,
              reason: s.reason,
              obligationId: s.itemId,
              publicationFormat:
                job.source_basis?.destinations.find(
                  (d) => d.obligationId === s.itemId
                )?.publicationFormat ??
                sources
                  .get(job.id)
                  ?.destinations.find((d) => d.obligationId === s.itemId)
                  ?.publicationFormat,
              obsolete:
                !!job.source_basis &&
                !calendarObligationMatches(
                  job.source_basis,
                  sources.get(job.id),
                  s.itemId
                ),
              reservation: (() => {
                const r = reservations.find(
                  (r) =>
                    r.obligation_id === s.itemId &&
                    calendarObligationMatches(
                      r.source_basis,
                      sources.get(job.id),
                      s.itemId
                    )
                );
                return r
                  ? {
                      slotId: r.slot_id,
                      batchId: r.batch_id,
                      confirmedAt: r.created_at.toISOString(),
                      startsAt: r.starts_at.toISOString()
                    }
                  : null;
              })()
            }))
          : []
    }))
  };
}

/** Exact dossier observation for private progress. Ambiguous tenant ownership is never aggregated. */
export async function readDossierCalendarAi(
  db: Db,
  contributionId: string
): Promise<CalendarAiObservation> {
  const tenants = (
    await db.query<{ tenant_id: string }>(
      'SELECT DISTINCT tenant_id FROM calendar_ai_jobs WHERE contribution_id=$1::uuid AND requires_confirmation LIMIT 2',
      [contributionId]
    )
  ).rows;
  if (tenants.length > 1) return { available: false, jobs: [], partial: true };
  if (!tenants[0]) return { available: true, jobs: [], partial: false };
  return readCalendarAi(db, tenants[0].tenant_id, contributionId);
}
