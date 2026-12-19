import type {
  CalendarAiOption,
  CalendarAiProvenance,
  PublicationFeedSettings
} from '@openg7/funding-core';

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
import { loadWorkshopSource } from './workshop-source.js';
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

export async function calendarFeedSettings(db: CalendarDb) {
  return (
    await db.query<
      PublicationFeedSettings & { id: CalendarAiOption['feedId'] }
    >(
      `SELECT id,paused,auto_prepare AS "autoPrepare",timezone,weekdays,to_char(local_time,'HH24:MI') AS "localTime",capacity,horizon_days AS "horizonDays" FROM publication_feeds ORDER BY id`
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
  return (
    await db.query<{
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
      `SELECT r.job_id,r.provenance,j.source_basis,r.obligation_id,r.option_id,r.slot_id,r.batch_id,r.created_at,
       s.starts_at,s.timezone,s.feed_target || ':' || s.channel AS feed_id,
       (s.status<>'cancelled' AND b.status<>'cancelled' AND b.slot_id=s.id) AS active
    FROM calendar_ai_reservations r JOIN calendar_ai_jobs j ON j.id=r.job_id
    JOIN publication_slots s ON s.id=r.slot_id JOIN sponsor_publication_batches b ON b.id=r.batch_id
    WHERE r.tenant_id=$1 AND r.contribution_id=ANY($2::uuid[])
    ORDER BY r.created_at DESC`,
      [tenantId, contributions]
    )
  ).rows;
}

export async function currentRelaySource(db: CalendarDb, job: CalendarJob) {
  const target = job.replan_obligation_id ?? undefined;
  const source = await currentCalendarSource(db, job, target);
  if (target) {
    requireCalendar(
      source.destinations.some((d) => d.obligationId === target),
      'CALENDAR_SOURCE_OBSOLETE'
    );
    const basis = calendarSourceBasis(source);
    const receipts = await calendarReceipts(db, job.tenant_id, [
      job.contribution_id
    ]);
    requireCalendar(
      !receipts.some(
        (r) =>
          r.obligation_id === target &&
          (r.job_id === job.id ||
            (r.active &&
              calendarObligationMatches(r.source_basis, basis, target)))
      ),
      'CALENDAR_ALREADY_CONFIRMED'
    );
  }
  return source;
}
