import type {
  CalendarAiOption,
  CalendarAiProvenance,
  PublicationFeedSettings
} from '@openg7/funding-core';

import { continuousBatchSql } from '../publication-automation/continuum.js';
import { sandboxFlowSource } from '../sandbox-flow-capability.js';

import {
  type CalendarDb,
  type CalendarJob,
  requireCalendar
} from './calendar-job.js';
import {
  calendarObligationMatches,
  calendarSourceBasis,
  loadCalendarSource,
  type CalendarSourceBasis
} from './calendar-basis.js';
import { loadWorkshopSource, workshopDigest } from './workshop-source.js';
import { readFundingSource } from './repository.js';
import { snapshotHash } from './source.js';

export async function currentCalendarSource(
  db: CalendarDb,
  job: CalendarJob,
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
            [
              job.tenant_id,
              job.source_basis?.editorialMissionId ?? job.parent_mission_id,
              job.contribution_id
            ]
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

// Keep plans created before the six-minute default verifiable without rewriting their payload.
export function calendarFeedDigest(feeds: PublicationFeedSettings[]) {
  return workshopDigest(
    feeds.map(({ continuousIntervalMinutes, ...feed }) =>
      continuousIntervalMinutes === 6
        ? feed
        : { ...feed, continuousIntervalMinutes }
    )
  );
}

export async function calendarFeedSettings(db: CalendarDb) {
  return (
    await db.query<
      PublicationFeedSettings & { id: CalendarAiOption['feedId'] }
    >(
      `SELECT id,paused,auto_prepare AS "autoPrepare",timezone,weekdays,to_char(local_time,'HH24:MI') AS "localTime",capacity,horizon_days AS "horizonDays",continuous_interval_minutes AS "continuousIntervalMinutes" FROM publication_feeds ORDER BY id`
    )
  ).rows;
}

export async function calendarDeadline(db: CalendarDb, obligationId: string) {
  return (
    await db.query<{ due_at: Date | null }>(
      'SELECT due_at FROM sponsorship_obligation_timing WHERE obligation_id=$1::uuid',
      [obligationId]
    )
  ).rows[0]?.due_at;
}

export async function calendarReceipts(
  db: CalendarDb,
  tenantId: string,
  contributions: string[]
) {
  const result = (
    await db.query<{
      request_id: string;
      sandbox_dispatch_recorded: boolean;
      renewable: boolean;
      job_id: string;
      provenance: CalendarAiProvenance | null;
      source_basis: CalendarSourceBasis;
      obligation_id: string;
      option_id: string;
      slot_id: string;
      batch_id: string;
      created_at: Date;
      starts_at: Date;
      timezone: string;
      feed_id: CalendarAiOption['feedId'];
      active: boolean;
    }>(
      `SELECT r.request_id,r.job_id,r.provenance - 'solo' - 'soloUntil' - 'soloReplanId' - 'soloConfirmId' AS provenance,j.source_basis,r.obligation_id,r.option_id,r.slot_id,r.batch_id,r.created_at,
       r.sandbox_dispatch_digest IS NOT NULL AS sandbox_dispatch_recorded,
       s.starts_at,s.timezone,s.feed_target || ':' || s.channel AS feed_id,
       (s.starts_at <= $3 AND s.status='open' AND b.slot_id=s.id
        AND ${continuousBatchSql('b.id', 's.starts_at')}
        AND NOT EXISTS (SELECT 1 FROM sponsor_publication_drafts d
          WHERE d.obligation_id=r.obligation_id AND (d.batch_id=b.id OR d.slot_id=s.id))
        AND NOT EXISTS (SELECT 1 FROM publication_deliveries d WHERE d.batch_id=b.id AND d.status<>'cancelled')
        AND (b.status='open' OR (b.status='cancelled' AND EXISTS (
          SELECT 1 FROM publication_deliveries d WHERE d.batch_id=b.id AND d.status='cancelled'
          AND d.auto_managed AND d.approved_at IS NULL AND d.scheduled_at=s.starts_at
          AND EXISTS (SELECT 1 FROM admin_audit_log a WHERE a.entity_type='publication_delivery'
            AND a.entity_id=d.id::text AND a.action='publication_automation.reschedule_proposal')
        )))) AS renewable,
       (s.status<>'cancelled' AND b.status<>'cancelled' AND b.slot_id=s.id) AS active
    FROM calendar_ai_reservations r JOIN calendar_ai_jobs j ON j.id=r.job_id
    JOIN publication_slots s ON s.id=r.slot_id JOIN sponsor_publication_batches b ON b.id=r.batch_id
    WHERE r.tenant_id=$1 AND r.contribution_id=ANY($2::uuid[])
      AND NOT EXISTS (SELECT 1 FROM calendar_ai_reservations successor
        WHERE successor.job_id=r.job_id AND successor.obligation_id=r.obligation_id
        AND successor.replaces_request_id=r.request_id)
    ORDER BY r.created_at DESC`,
      [tenantId, contributions, new Date()]
    )
  ).rows;
  return result.map((r) => ({ ...r, active: r.active && !r.renewable }));
}

/** A reservation belongs to the recorded obligation, even when the workshop
 * imports a second mission while the first proposal is being confirmed. */
export function unreservedCalendarSource(
  source: Awaited<ReturnType<typeof currentCalendarSource>>,
  receipts: Awaited<ReturnType<typeof calendarReceipts>>
) {
  const basis = calendarSourceBasis(source);
  const reserved = new Set(
    receipts
      .filter(
        (r) =>
          r.active &&
          calendarObligationMatches(r.source_basis, basis, r.obligation_id)
      )
      .map((r) => r.obligation_id)
  );
  return {
    ...source,
    destinations: source.destinations.filter(
      (d) => !reserved.has(d.obligationId)
    )
  };
}

export async function currentRelaySource(db: CalendarDb, job: CalendarJob) {
  const target = job.replan_obligation_id ?? undefined;
  const source = await currentCalendarSource(db, job, target);
  if (job.source_basis?.editorialMissionId && !job.payload) {
    const approval = await sandboxFlowSource(db, job.contribution_id);
    source.destinations = source.destinations.filter(
      (d) =>
        approval?.approvedTextVersions[d.obligationId] === d.obligationVersion
    );
    requireCalendar(source.destinations.length, 'CALENDAR_SOURCE_OBSOLETE');
  }
  if (!job.requires_confirmation && !target) return source;
  const receipts = await calendarReceipts(db, job.tenant_id, [
    job.contribution_id
  ]);
  const remaining = unreservedCalendarSource(source, receipts);
  if (target) {
    requireCalendar(
      source.destinations.some((d) => d.obligationId === target),
      'CALENDAR_SOURCE_OBSOLETE'
    );
    requireCalendar(
      remaining.destinations.some((d) => d.obligationId === target) &&
        !receipts.some(
          (r) =>
            r.obligation_id === target && r.job_id === job.id && !r.renewable
        ),
      'CALENDAR_ALREADY_CONFIRMED'
    );
  }
  requireCalendar(remaining.destinations.length, 'CALENDAR_ALREADY_CONFIRMED');
  return remaining;
}
