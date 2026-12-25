import { randomUUID } from 'node:crypto';

import type {
  CalendarAiConfirmRequest,
  PublicationFeed
} from '@openg7/funding-core';
import type { Pool, PoolClient } from 'pg';

import {
  publicationFormatCapability,
  type SponsorshipPublicationFormat
} from '../../../../packages/funding-core/src/index.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import { isSandboxSponsorship } from '../sandbox-flow-capability.js';
import { sandboxDispatchDigest } from '../publication-automation/sandbox-calendar-dispatch.js';
import { lockPublicationPlanningFeed } from '../publication-automation/planning-lock.js';
import {
  lockPreparationAccount,
  preparationCalendar
} from '../publication-automation/preparation-calendar.js';

import {
  continuousCalendar,
  continuousTimeAvailable
} from './calendar-continuous.js';
import {
  calendarPlanDigest,
  calendarProvenance,
  calendarProposalOption,
  type CalendarJob
} from './calendar-job.js';
import {
  calendarFeedDigest,
  calendarFeedSettings,
  calendarReceipts,
  currentCalendarSource,
  calendarDeadline
} from './calendar-source.js';
import { requireWorkshop, workshopDigest } from './workshop-source.js';
import {
  emptyCalendarRecurrenceSql,
  sharedCalendarSlotSql
} from './calendar-reservation-policy.js';
import {
  calendarObligationMatches,
  calendarSourceBasis
} from './calendar-basis.js';

type Feeds = (db: PoolClient) => Promise<PublicationFeed[]>;

/** Bind a conditional mock dispatch to the same immutable receipt as the slot. */
export async function confirmCalendarReservation(
  pool: Pool,
  tenantId: string,
  input: CalendarAiConfirmRequest,
  actor: string,
  feeds: Feeds,
  renewal?: {
    previous: string;
    originalDate: string;
    digest: string;
    until: string;
    provider: string | null;
  }
): Promise<void> {
  const requestHash = workshopDigest(input);
  const replay = async (db: Pick<PoolClient, 'query'>): Promise<boolean> => {
    const old = (
      await db.query<{
        request_hash: string;
        actor: string;
        tenant_id: string;
      }>(
        'SELECT request_hash,actor,tenant_id FROM calendar_ai_reservations WHERE request_id=$1::uuid',
        [input.requestId]
      )
    ).rows[0];
    if (!old) return false;
    requireWorkshop(
      old.tenant_id === tenantId &&
        old.actor === actor &&
        old.request_hash === requestHash,
      'CALENDAR_REQUEST_CONFLICT'
    );
    return true;
  };
  try {
    await withPostgresTransaction(pool, async (db) => {
      await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'calendar-confirm:' + input.requestId
      ]);
      if (await replay(db)) return;
      let job = (
        await db.query<CalendarJob>(
          'SELECT * FROM calendar_ai_jobs WHERE id=$1::uuid AND tenant_id=$2 AND contribution_id=$3::uuid',
          [input.jobId, tenantId, input.contributionId]
        )
      ).rows[0];
      requireWorkshop(
        job && job.state === 'review_ready' && job.plan && job.payload,
        'CALENDAR_PROPOSAL_NOT_READY'
      );
      const option = calendarProposalOption(job, input);
      await lockPublicationPlanningFeed(db, option.feedId);
      const initialFeeds = await feeds(db);
      const feed = initialFeeds.find((f) => f.id === option.feedId);
      requireWorkshop(feed, 'CALENDAR_FEED_MISSING');
      if (input.authorizeSandboxDispatch)
        requireWorkshop(
          feed.mode === 'mock' &&
            !!feed.accountId &&
            !!actor &&
            (await isSandboxSponsorship(db, input.contributionId)),
          'CALENDAR_SANDBOX_REQUIRED',
          403
        );
      await lockPreparationAccount(db, feed);
      await db.query(
        'SELECT id FROM fund_contributions WHERE id=$1::uuid FOR UPDATE',
        [input.contributionId]
      );
      const lockedJob = (
        await db.query<CalendarJob>(
          'SELECT * FROM calendar_ai_jobs WHERE id=$1::uuid AND tenant_id=$2 AND contribution_id=$3::uuid FOR UPDATE',
          [input.jobId, tenantId, input.contributionId]
        )
      ).rows[0];
      requireWorkshop(
        lockedJob &&
          lockedJob.state === 'review_ready' &&
          lockedJob.plan &&
          lockedJob.payload &&
          calendarPlanDigest(lockedJob) === input.planDigest,
        'CALENDAR_PLAN_CHANGED'
      );
      job = lockedJob;
      requireWorkshop(job.payload, 'CALENDAR_PROPOSAL_NOT_READY');
      let source;
      try {
        source = await currentCalendarSource(db, job, input.obligationId);
      } catch {
        requireWorkshop(false, 'CALENDAR_SOURCE_OBSOLETE');
      }
      requireWorkshop(
        Date.parse(option.startsAt) > Date.now(),
        'CALENDAR_DATE_EXPIRED'
      );
      requireWorkshop(
        calendarFeedDigest(await calendarFeedSettings(db)) ===
          job.payload.input.calendarFeedDigest,
        'CALENDAR_SETTINGS_CHANGED'
      );
      const deadline = await calendarDeadline(db, input.obligationId);
      requireWorkshop(
        !deadline || Date.parse(option.startsAt) <= deadline.getTime(),
        'CALENDAR_DEADLINE_CHANGED'
      );
      await db.query(
        'LOCK TABLE publication_slots IN SHARE ROW EXCLUSIVE MODE'
      );
      const previous = (
        await calendarReceipts(db, tenantId, [input.contributionId])
      ).filter((r) => r.obligation_id === input.obligationId);
      const predecessor = previous.find(
        (r) => r.job_id === job.id && r.renewable
      );
      requireWorkshop(
        !previous.some(
          (r) =>
            (r.job_id === job.id && !r.renewable) ||
            (r.active &&
              calendarObligationMatches(
                r.source_basis,
                calendarSourceBasis(source!),
                input.obligationId
              ))
        ),
        'CALENDAR_ALREADY_CONFIRMED'
      );
      const [target, channel] = option.feedId.split(':');
      const promise = (
        await db.query<{
          publication_format: SponsorshipPublicationFormat | null;
        }>(
          'SELECT publication_format FROM sponsorship_obligations WHERE id=$1::uuid AND contribution_id=$2::uuid AND target=$3 AND channel=$4',
          [input.obligationId, input.contributionId, target, channel]
        )
      ).rows[0];
      requireWorkshop(promise, 'CALENDAR_SOURCE_OBSOLETE');
      const format = promise.publication_format ?? 'collective_text';
      if (input.sandboxCollective) {
        requireWorkshop(
          input.authorizeSandboxDispatch === true &&
            format === 'collective_text' &&
            source.destinations.some(
              (d) =>
                d.obligationId === input.obligationId &&
                'minimumParticipants' in d &&
                d.minimumParticipants === 2
            ),
          'CALENDAR_SOURCE_OBSOLETE'
        );
      }
      if (renewal) {
        requireWorkshop(
          input.sandboxCollective === 'solo' &&
            predecessor?.request_id === renewal.previous &&
            Date.parse(option.startsAt) <= Date.parse(renewal.until) &&
            (calendarProvenance(job).provider ?? null) === renewal.provider &&
            [false, true].some(
              (before) =>
                sandboxDispatchDigest(
                  source,
                  input.obligationId,
                  feed,
                  renewal.originalDate,
                  before
                ) === renewal.digest
            ),
          'CALENDAR_SOURCE_OBSOLETE'
        );
      }
      const capability = publicationFormatCapability(
        channel as 'facebook' | 'linkedin',
        format
      );
      requireWorkshop(capability.available, 'CALENDAR_FORMAT_UNAVAILABLE');
      // Existing memberships, approvals and manual schedules must be preserved.
      const existing = (
        await db.query<{
          slot_id: string;
          batch_id: string | null;
          starts_at: Date;
          status: string;
          capacity: number;
        }>(
          `SELECT s.id AS slot_id,b.id AS batch_id,s.starts_at,s.status,s.capacity FROM sponsor_publication_drafts d
        LEFT JOIN sponsor_publication_batches b ON b.id=d.batch_id JOIN publication_slots s ON s.id=COALESCE(d.slot_id,b.slot_id)
        WHERE d.obligation_id=$1::uuid AND s.status<>'cancelled'`,
          [input.obligationId]
        )
      ).rows;
      requireWorkshop(existing.length <= 1, 'CALENDAR_FIXED_SLOT_AMBIGUOUS');
      let slotId: string, batchId: string;
      if (existing[0]) {
        requireWorkshop(
          existing[0].batch_id &&
            existing[0].starts_at.toISOString() === option.startsAt,
          'CALENDAR_FIXED_SLOT_CHANGED'
        );
        slotId = existing[0].slot_id;
        batchId = existing[0].batch_id;
      } else {
        requireWorkshop(
          !option.id.startsWith('fixed-'),
          'CALENDAR_FIXED_SLOT_CHANGED'
        );
        const scheduled = (
          await db.query(
            `SELECT id FROM sponsor_publication_drafts WHERE obligation_id=$1::uuid AND (batch_id IS NOT NULL OR slot_id IS NOT NULL OR scheduled_at IS NOT NULL) AND status NOT IN ('cancelled','rejected')`,
            [input.obligationId]
          )
        ).rowCount;
        requireWorkshop(!scheduled, 'CALENDAR_EXISTING_SCHEDULE');
        const own = (
          await db.query<{
            slot_id: string;
            batch_id: string;
            capacity: number;
            has_reservation: boolean;
            publication_format: SponsorshipPublicationFormat | null;
          }>(
            `SELECT s.id AS slot_id,b.id AS batch_id,s.capacity,b.publication_format,
            EXISTS(SELECT 1 FROM calendar_ai_reservations r WHERE r.slot_id=s.id) AS has_reservation
          FROM publication_slots s JOIN sponsor_publication_batches b ON b.slot_id=s.id
          WHERE s.feed_target=$1 AND s.channel=$2 AND s.starts_at=$3::timestamptz AND s.status='open' AND b.status='open'
          AND (${sharedCalendarSlotSql('$4', '$5', '$6')} OR ${emptyCalendarRecurrenceSql()})`,
            [
              target,
              channel,
              option.startsAt,
              format,
              input.contributionId,
              tenantId
            ]
          )
        ).rows[0];
        if (option.id.startsWith('shared-'))
          requireWorkshop(
            own?.slot_id === option.id.slice(7),
            'CALENDAR_SLOT_CONFLICT'
          );
        // A partner may have reserved this exact option after the proposal.
        // The locked query above already checked membership and capacity.
        if (option.id.startsWith('flow-') && !own?.has_reservation) {
          const calendar = await continuousCalendar(db, feed, new Date());
          requireWorkshop(
            continuousTimeAvailable(calendar, option.startsAt),
            'CALENDAR_SLOT_CONFLICT'
          );
        }
        const calendar = await preparationCalendar(
          db,
          initialFeeds,
          new Date(),
          new Date(Date.parse(option.startsAt) + 1)
        );
        requireWorkshop(
          calendar.compatible(feed, option.startsAt, own?.batch_id ?? null),
          'CALENDAR_SLOT_CONFLICT'
        );
        if (own) {
          requireWorkshop(
            !own.publication_format || own.publication_format === format,
            'CALENDAR_FORMAT_CONFLICT'
          );
          slotId = own.slot_id;
          batchId = own.batch_id;
          if (!own.publication_format) {
            await db.query(
              'UPDATE sponsor_publication_batches SET publication_format=$2,capacity=$3 WHERE id=$1::uuid',
              [
                batchId,
                format,
                capability.requiresSingleSponsor ? 1 : own.capacity
              ]
            );
            if (capability.requiresSingleSponsor)
              await db.query(
                'UPDATE publication_slots SET capacity=1 WHERE id=$1::uuid',
                [slotId]
              );
          }
        } else {
          const occupied = await db.query(
            `SELECT id FROM publication_slots WHERE feed_target=$1 AND channel=$2 AND starts_at=$3::timestamptz AND status<>'cancelled'`,
            [target, channel, option.startsAt]
          );
          requireWorkshop(!occupied.rowCount, 'CALENDAR_SLOT_CONFLICT');
          slotId = (
            await db.query<{ id: string }>(
              `INSERT INTO publication_slots(feed_target,channel,starts_at,timezone,capacity,status) VALUES($1,$2,$3::timestamptz,$4,$5,'open') RETURNING id`,
              [
                target,
                channel,
                option.startsAt,
                option.timezone,
                capability.requiresSingleSponsor ? 1 : feed.capacity
              ]
            )
          ).rows[0]!.id;
          batchId = (
            await db.query<{ id: string }>(
              `INSERT INTO sponsor_publication_batches(channel,capacity,status,scheduled_at,slot_id) SELECT channel,capacity,'open',starts_at,id FROM publication_slots WHERE id=$1::uuid RETURNING id`,
              [slotId]
            )
          ).rows[0]!.id;
          await db.query(
            'UPDATE sponsor_publication_batches SET publication_format=$2 WHERE id=$1::uuid',
            [batchId, format]
          );
          // The feed and slot locks above serialize this with planning and
          // manual moves. Only reclaim a key whose original slot left it.
          const recurrence = await db.query(
            `INSERT INTO publication_recurrences AS previous(feed_id,starts_at,batch_id)
             VALUES($1,$2::timestamptz,$3::uuid)
             ON CONFLICT (feed_id,starts_at) DO UPDATE SET batch_id=EXCLUDED.batch_id
             WHERE EXISTS (
               SELECT 1 FROM sponsor_publication_batches old
               LEFT JOIN publication_slots original ON original.id=old.slot_id
               WHERE old.id=previous.batch_id AND
                 (original.starts_at IS DISTINCT FROM previous.starts_at OR original.status='cancelled')
             )`,
            [option.feedId, option.startsAt, batchId]
          );
          requireWorkshop(recurrence.rowCount, 'CALENDAR_SLOT_CONFLICT');
        }
        const capacity = (
          await db.query<{ capacity: number; used: number }>(
            `SELECT s.capacity,(SELECT count(DISTINCT obligation_id)::int FROM (
              SELECT r.obligation_id FROM calendar_ai_reservations r WHERE r.slot_id=s.id
              UNION SELECT d.obligation_id FROM sponsor_publication_drafts d WHERE d.batch_id=$2::uuid AND d.status NOT IN ('cancelled','rejected')
            ) members) AS used FROM publication_slots s WHERE s.id=$1::uuid`,
            [slotId, batchId]
          )
        ).rows[0]!;
        requireWorkshop(
          capacity.used < capacity.capacity,
          'CALENDAR_SLOT_FULL'
        );
      }
      const dispatch = input.authorizeSandboxDispatch
        ? sandboxDispatchDigest(
            source,
            input.obligationId,
            feed,
            option.startsAt
          )
        : null;
      await db.query(
        `INSERT INTO calendar_ai_reservations(request_id,tenant_id,job_id,contribution_id,obligation_id,option_id,plan_digest,request_hash,slot_id,batch_id,actor,provenance,replaces_request_id,sandbox_dispatch_digest) VALUES($1::uuid,$2,$3::uuid,$4::uuid,$5::uuid,$6,$7,$8,$9::uuid,$10::uuid,$11,$12::jsonb,$13::uuid,$14)`,
        [
          input.requestId,
          tenantId,
          job.id,
          input.contributionId,
          input.obligationId,
          input.optionId,
          input.planDigest,
          requestHash,
          slotId,
          batchId,
          actor,
          JSON.stringify({
            ...calendarProvenance(job),
            ...(input.sandboxCollective && {
              solo: true,
              ...(input.sandboxCollective === 'solo24h' && {
                soloUntil: new Date(
                  Date.parse(option.startsAt) + 86400000
                ).toISOString(),
                soloReplanId: randomUUID(),
                soloConfirmId: randomUUID()
              })
            })
          }),
          predecessor?.request_id ?? null,
          dispatch
        ]
      );
      // A previous preparation can predate this reservation. Let the next
      // worker tick pick it up without changing pause or activation settings.
      if (dispatch)
        await db.query(
          'UPDATE publication_feeds SET last_prepared_at=NULL WHERE id=$1',
          [feed.id]
        );
      await db.query(
        `INSERT INTO admin_audit_log(actor,action,entity_type,entity_id,summary,metadata) VALUES($1,'calendar_ai.reserved','calendar_ai_job',$2,'Calendar proposal reservation confirmed',$3::jsonb)`,
        [
          actor,
          job.id,
          JSON.stringify({
            requestId: input.requestId,
            sandboxDispatch: !!dispatch,
            sandboxCollective: input.sandboxCollective,
            automaticReplacement: !!renewal,
            replacesRequestId: predecessor?.request_id ?? null,
            obligationId: input.obligationId,
            slotId,
            batchId
          })
        ]
      );
    });
  } catch (error) {
    // A lost COMMIT is reconciled against the exact actor and immutable request, never replayed blindly.
    if (!(await replay(pool))) throw error;
  }
}
