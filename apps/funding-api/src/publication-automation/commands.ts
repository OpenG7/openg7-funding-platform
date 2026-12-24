import { randomUUID } from 'node:crypto';

import type { PoolClient } from 'pg';
import type {
  PublicationAutomationCommand,
  PublicationConnectionFailureCode,
  PublicationFeed
} from '@openg7/funding-core';

import {
  publicationFeedSettingsSnapshot,
  samePublicationFeedSettings,
  type PublicationFeedSettings
} from '../../../../packages/funding-core/src/index.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import { enqueueSponsorshipObligationNotification } from '../sponsorship-commitments.repository.js';
import {
  capturePublicationObligations,
  releasePublicationObligations
} from '../sponsorship-fulfilment.repository.js';
import {
  approveModeratedSubject,
  recordAdverseModeration
} from '../moderation-legacy.js';
import { ModerationError } from '../moderation/policy.js';

import {
  audit,
  type DeliveryRow,
  type PublicationCommandsContext
} from './context.js';
import {
  assertSponsorshipContent,
  composeSponsorshipContent
} from './content.js';
import { editorialMessage } from './editorial-profiles.js';
import { assertMediaScope } from './media.js';
import { lockPublicationPlanningFeed } from './planning-lock.js';
import {
  resolvePublicationVisual,
  normalisePublicationPhotos,
  capturePublicationPhotoDependencies,
  assertPublicationPhotoScope
} from './visuals.js';
import {
  assert,
  feedConfig,
  isFeed,
  PublicationAutomationError,
  validateContent,
  validateSettings,
  validId
} from './policy.js';
import { ready } from './preflight.js';
import { publicationCopy, savedSandboxCopy } from './sandbox-publication.js';
import { checkConnection } from './provider.js';
import { connectionFailureCode } from './connection-diagnostic.js';
import {
  reconcileDelivery,
  checkDeliveryVisibility
} from './reconciliation.js';
import { sourceEqual, sources as loadSources } from './sources.js';
import {
  releaseAccountReservation,
  reserveAccountSchedule
} from './account-reservations.js';

async function executeCommand(
  context: PublicationCommandsContext,
  input: PublicationAutomationCommand,
  actor: string,
  automatic = false,
  client?: PoolClient
): Promise<{ id?: string }> {
  const run = <T>(fn: (db: PoolClient) => Promise<T>) =>
    client ? fn(client) : withPostgresTransaction(context.pool, fn);
  assert(input && typeof input === 'object', 'INVALID_COMMAND', 400);
  if (input.action === 'worker') {
    assert(
      typeof input.enabled === 'boolean' &&
        Number.isSafeInteger(input.version) &&
        input.version > 0,
      'INVALID_COMMAND',
      400
    );
    assert(
      input.confirmation ===
        (input.enabled ? 'enable-worker' : 'disable-worker'),
      'CONFIRMATION_REQUIRED',
      400
    );
    await run(async (db) => {
      const current = await context.workerSettings(db, 'FOR UPDATE');
      // An immediate replay has no second effect or audit. Older decisions conflict.
      if (
        current.version === input.version + 1 &&
        current.enabled === input.enabled
      )
        return;
      assert(current.version === input.version, 'WORKER_VERSION_CONFLICT');
      await db.query(
        'UPDATE publication_worker_settings SET enabled=$1,version=version+1,updated_at=NOW() WHERE id=TRUE',
        [input.enabled]
      );
      await audit(
        db,
        actor,
        'worker_settings',
        'worker',
        {
          previousEnabled: current.enabled,
          enabled: input.enabled,
          previousVersion: current.version,
          version: current.version + 1
        },
        'publication_worker'
      );
    });
    return {};
  }
  if (input.action === 'settings') {
    assert(
      input.expectedSettings !== undefined,
      'SETTINGS_PRECONDITION_REQUIRED',
      428
    );
    validateSettings(input.settings);
    const s = input.settings;
    validateSettings(input.expectedSettings);
    assert(input.expectedSettings.id === s.id, 'INVALID_SETTINGS', 400);
    await run(async (db) => {
      const current = (
        await db.query<PublicationFeedSettings>(
          `SELECT id,paused,auto_prepare AS "autoPrepare",timezone,weekdays,to_char(local_time,'HH24:MI') AS "localTime",capacity,horizon_days AS "horizonDays",continuous_interval_minutes AS "continuousIntervalMinutes" FROM publication_feeds WHERE id=$1 FOR UPDATE`,
          [s.id]
        )
      ).rows[0];
      assert(current, 'FEED_NOT_FOUND', 404);
      // An identical replay has no second write or audit, including a lost response.
      if (samePublicationFeedSettings(current, s)) return;
      assert(
        samePublicationFeedSettings(current, input.expectedSettings),
        'SETTINGS_CONFLICT'
      );
      await db.query(
        `UPDATE publication_feeds SET paused=$2,auto_prepare=$3,timezone=$4,weekdays=$5,local_time=$6,capacity=$7,horizon_days=$8,continuous_interval_minutes=$9,updated_at=NOW() WHERE id=$1`,
        [
          s.id,
          s.paused,
          s.autoPrepare,
          s.timezone,
          s.weekdays,
          s.localTime,
          s.capacity,
          s.horizonDays,
          s.continuousIntervalMinutes ?? 6
        ]
      );
      await audit(
        db,
        actor,
        'settings',
        s.id,
        {
          previous: publicationFeedSettingsSnapshot(current),
          settings: publicationFeedSettingsSnapshot(s),
          conditional: true
        },
        'publication_feed'
      );
    });
    return {};
  }
  if (input.action === 'pause-all') {
    await run(async (db) => {
      await db.query(
        `UPDATE publication_feeds SET paused=TRUE,updated_at=NOW()`
      );
      await audit(db, actor, 'pause_all', 'all');
    });
    return {};
  }
  if (input.action === 'check') {
    assert(isFeed(input.feedId), 'INVALID_FEED', 400);
    const c = feedConfig(input.feedId, context.env);
    const feed = (await context.feeds()).find((f) => f.id === input.feedId)!;
    const expired =
      c.expiresAt !== null &&
      (!Number.isFinite(Date.parse(c.expiresAt)) ||
        Date.parse(c.expiresAt) <= Date.now());
    let connection: PublicationFeed['connection'] = 'ready';
    let failureCode: PublicationConnectionFailureCode | null = null;
    try {
      assert(c.config.mode !== 'disabled', 'DISABLED');
      assert(feed.configured, 'CONNECTION_REQUIRED');
      // A previous expired result must not prevent checking corrected server settings.
      assert(!expired, 'TOKEN_EXPIRED');
      await checkConnection(c.config, input.feedId.split(':')[1]!, c.accountId);
    } catch (error) {
      failureCode = connectionFailureCode(error);
      connection = expired ? 'expired' : 'error';
    }
    await run(async (db) => {
      await db.query(
        `UPDATE publication_feeds SET connection=$2,checked_at=NOW(),account_fingerprint=$3,connection_failure_code=$4,connection_failure_at=CASE WHEN $4::text IS NULL THEN NULL ELSE NOW() END WHERE id=$1`,
        [input.feedId, connection, c.fingerprint, failureCode]
      );
      await audit(db, actor, 'connection_check', input.feedId, {
        connection,
        failureCode
      });
    });
    return {};
  }
  if (input.action === 'prepare') {
    assert(isFeed(input.feedId), 'INVALID_FEED', 400);
    await context.prepare(input.feedId, actor);
    return {};
  }
  if (input.action === 'compose') {
    assert(
      isFeed(input.feedId) &&
        ['sponsorship', 'news', 'achievement', 'campaign'].includes(input.kind),
      'INVALID_COMPOSITION',
      400
    );
    return run(async (db) => {
      await lockPublicationPlanningFeed(db, input.feedId);
      // Serialize reservations for a batch, including simultaneous compose requests.
      if (input.batchId) {
        assert(validId(input.batchId), 'INVALID_BATCH', 400);
        await db.query(
          `SELECT id FROM sponsor_publication_batches WHERE id=$1 FOR UPDATE`,
          [input.batchId]
        );
      }
      const existing = input.batchId
        ? (
            await db.query(
              `SELECT id,mode,status,feed_id FROM publication_deliveries WHERE batch_id=$1 AND status<>'cancelled'`,
              [input.batchId]
            )
          ).rows[0]
        : null;
      assert(
        !existing || existing.feed_id === input.feedId,
        'DESTINATION_CHANGED'
      );
      if (
        existing &&
        !(
          existing.mode === 'mock' &&
          existing.status === 'published' &&
          feedConfig(input.feedId, context.env).config.mode === 'live'
        )
      )
        return { id: existing.id as string };
      assert(
        (input.kind === 'sponsorship') === Boolean(input.batchId),
        'INVALID_BATCH',
        400
      );
      const sources = input.batchId
        ? await loadSources(db, input.batchId, input.feedId, true)
        : [];
      const c = feedConfig(input.feedId, context.env);
      const editorial =
        input.message ??
        (input.batchId
          ? await composeSponsorshipContent(
              db,
              input.feedId,
              sources,
              c.sandbox
                ? (input.publicationLocale ?? c.config.sandboxLocale)
                : undefined
            )
          : await editorialMessage(db, input.feedId, '', []));
      const message = publicationCopy(
        editorial,
        c.sandbox,
        input.publicationLocale ?? c.config.sandboxLocale
      );
      const date =
        input.scheduledAt ??
        (input.batchId
          ? (
              await db.query(
                `SELECT scheduled_at FROM sponsor_publication_batches WHERE id=$1`,
                [input.batchId]
              )
            ).rows[0]?.scheduled_at?.toISOString()
          : null) ??
        new Date(Date.now() + 86400000).toISOString();
      validateContent(message, date);
      const visualRow = {
        id: randomUUID(),
        feed_id: input.feedId,
        batch_id: input.batchId ?? null,
        message,
        source_snapshot: sources,
        media_id: input.mediaId ?? null,
        publication_format:
          input.publicationFormat ?? ('collective_text' as const),
        photo_selections: normalisePublicationPhotos(
          input.photoSelections ?? []
        )
      };
      const { snapshot: media } = await resolvePublicationVisual(
        db,
        context.storage,
        visualRow,
        true,
        true,
        true,
        c.sandbox ? savedSandboxCopy(message)!.locale : undefined
      );
      if (existing) {
        await db.query(
          "UPDATE publication_deliveries SET status='cancelled',version=version+1 WHERE id=$1",
          [existing.id]
        );
        await audit(db, actor, 'archive_simulation', existing.id);
      }
      const r = await db.query(
        `INSERT INTO publication_deliveries(feed_id,kind,batch_id,message,scheduled_at,source_snapshot,media_id,media_snapshot,account_id,mode,auto_managed,id,publication_format,photo_selections) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7,$8::jsonb,$9,$10,$11,$12::uuid,$13,$14::jsonb) RETURNING id`,
        [
          input.feedId,
          input.kind,
          input.batchId ?? null,
          message,
          date,
          JSON.stringify(sources),
          visualRow.media_id,
          media ? JSON.stringify(media) : null,
          c.accountId,
          c.config.mode,
          automatic,
          visualRow.id,
          visualRow.publication_format,
          JSON.stringify(visualRow.photo_selections)
        ]
      );
      if (visualRow.photo_selections.length)
        await capturePublicationPhotoDependencies(db, visualRow);
      await audit(db, actor, 'compose', r.rows[0].id, {
        feedId: input.feedId,
        kind: input.kind
      });
      return { id: r.rows[0].id as string };
    });
  }
  assert(
    [
      'edit',
      'approve',
      'reject',
      'cancel',
      'reconcile',
      'confirm-absent'
    ].includes(input.action) &&
      validId(input.id) &&
      Number.isInteger(input.version),
    'INVALID_COMMAND',
    400
  );
  return run(async (db) => {
    const row = (
      await db.query<DeliveryRow>(
        `SELECT * FROM publication_deliveries WHERE id=$1 FOR UPDATE`,
        [input.id]
      )
    ).rows[0];
    assert(row && row.version === input.version, 'VERSION_CONFLICT');
    if (input.action === 'edit') {
      assert(
        ['draft', 'approved', 'blocked'].includes(row.status),
        'DELIVERY_LOCKED'
      );
      const c = feedConfig(row.feed_id, context.env);
      const message = publicationCopy(
        input.message,
        c.sandbox,
        input.publicationLocale ??
          savedSandboxCopy(row.message)?.locale ??
          c.config.sandboxLocale
      );
      validateContent(message, input.scheduledAt);
      const sources = row.batch_id
        ? await loadSources(db, row.batch_id, row.feed_id, true)
        : [];
      const visualRow = {
        ...row,
        message,
        source_snapshot: sources,
        media_id: input.mediaId,
        publication_format:
          input.publicationFormat ??
          row.publication_format ??
          ('collective_text' as const),
        photo_selections: normalisePublicationPhotos(
          input.photoSelections ?? row.photo_selections ?? []
        )
      };
      const { snapshot: media } = await resolvePublicationVisual(
        db,
        context.storage,
        visualRow,
        true,
        true,
        true,
        c.sandbox ? savedSandboxCopy(message)!.locale : undefined
      );
      await releaseAccountReservation(db, row);
      await releasePublicationObligations(db, row.id);
      await db.query(
        `UPDATE publication_deliveries SET message=$2,scheduled_at=$3,media_id=$4,media_snapshot=$5::jsonb,source_snapshot=$6::jsonb,account_id=$7,mode=$8,publication_format=$9,photo_selections=$10::jsonb,status='draft',auto_managed=FALSE,approved_at=NULL,approved_by=NULL,public_schedule=FALSE,error_code=NULL,next_attempt_at=NULL,provider_media_id=NULL,version=version+1,updated_at=NOW() WHERE id=$1`,
        [
          row.id,
          message,
          input.scheduledAt,
          visualRow.media_id,
          media ? JSON.stringify(media) : null,
          JSON.stringify(sources),
          c.accountId,
          c.config.mode,
          visualRow.publication_format,
          JSON.stringify(visualRow.photo_selections)
        ]
      );
      if (
        visualRow.photo_selections.length ||
        (row.photo_selections?.length ?? 0) > 0
      )
        await capturePublicationPhotoDependencies(db, visualRow);
    } else {
      assert(input.confirmation === row.id, 'CONFIRMATION_REQUIRED', 400);
      if (input.action === 'approve') {
        assert(
          input.announceSchedule === undefined ||
            typeof input.announceSchedule === 'boolean',
          'INVALID_COMMAND',
          400
        );
        assert(
          row.status === 'draft' && row.scheduled_at.getTime() > Date.now(),
          'APPROVAL_UNAVAILABLE'
        );
        validateContent(row.message, row.scheduled_at.toISOString());
        if (row.batch_id) {
          // All decisions share the delivery transaction: any failed check
          // rolls back sponsor approvals as well as the sending authorization.
          const sources = await loadSources(
            db,
            row.batch_id,
            row.feed_id,
            true
          );
          assert(sourceEqual(sources, row.source_snapshot), 'SOURCE_CHANGED');
          await assertMediaScope(db, row.media_id, row.batch_id);
          await assertPublicationPhotoScope(db, row);
          const pending = (
            await db.query<{
              id: string;
              version: string;
            }>(
              `SELECT c.id,c.updated_at::text AS version FROM fund_contributions c WHERE c.id=ANY($1::uuid[]) AND c.sponsor_review_status='pending_review' ORDER BY c.id`,
              [sources.map((s) => s.contribution_id)]
            )
          ).rows;
          const confirmed = input.approveSponsors ?? [];
          assert(
            Array.isArray(confirmed) &&
              confirmed.every(
                (s) => s && validId(s.id) && typeof s.version === 'string'
              ),
            'SPONSOR_APPROVAL_REQUIRED',
            400
          );
          // Previously approved sponsors may still be included after another
          // reviewer approved a different channel for the same sponsor.
          assert(
            pending.every((s) => confirmed.some((c) => c.id === s.id)) &&
              confirmed.every((c) =>
                sources.some((s) => s.contribution_id === c.id)
              ),
            'SPONSOR_APPROVAL_REQUIRED'
          );
          assert(
            pending.every((s) =>
              confirmed.some((c) => c.id === s.id && c.version === s.version)
            ),
            'VERSION_CONFLICT'
          );
          await assertSponsorshipContent(db, row);
          for (const sponsor of confirmed.filter(
            (item) => !pending.some((candidate) => candidate.id === item.id)
          ))
            await approveModeratedSubject(
              db,
              { type: 'sponsorship', id: sponsor.id },
              actor,
              sponsor.moderationDecision
            );
          for (const sponsor of pending) {
            await approveModeratedSubject(
              db,
              { type: 'sponsorship', id: sponsor.id },
              actor,
              confirmed.find((item) => item.id === sponsor.id)
                ?.moderationDecision
            );
            await db.query(
              `UPDATE fund_contributions SET sponsor_review_status='approved',sponsor_reviewed_at=NOW(),sponsor_site_visibility_held=TRUE,updated_at=NOW() WHERE id=$1`,
              [sponsor.id]
            );
            await audit(db, actor, 'approve_sponsor', row.id, {
              contributionId: sponsor.id,
              siteVisibility: 'unchanged_private'
            });
          }
        }
        await approveModeratedSubject(
          db,
          { type: 'publication_delivery', id: row.id },
          actor,
          input.moderationDecision
        );
        await ready(db, row, context.storage, context.feeds);
        const obligations = await capturePublicationObligations(db, row);
        await reserveAccountSchedule(db, row);
        await db.query(
          `UPDATE publication_deliveries SET status='approved',approved_at=NOW(),approved_by=$2,obligation_snapshot=$3::jsonb,public_schedule=$4,error_code=NULL,version=version+1,updated_at=NOW() WHERE id=$1`,
          [
            row.id,
            actor,
            JSON.stringify(obligations),
            input.announceSchedule === true
          ]
        );
        for (const obligation of obligations)
          await enqueueSponsorshipObligationNotification(db, {
            event: 'date_approved',
            eventId: `${row.id}:${row.version + 1}`,
            obligationId: obligation.id,
            obligationVersion: obligation.version,
            scheduledAt: row.scheduled_at.toISOString()
          });
        if (row.batch_id) {
          await db.query(
            `UPDATE sponsor_publication_batches SET status='scheduled',scheduled_at=$2,updated_at=NOW() WHERE id=$1`,
            [row.batch_id, row.scheduled_at]
          );
          await db.query(
            `UPDATE sponsor_publication_drafts SET status='scheduled',approved_at=COALESCE(approved_at,NOW()),scheduled_at=$2,updated_at=NOW() WHERE batch_id=$1`,
            [row.batch_id, row.scheduled_at]
          );
        }
      } else if (input.action === 'reject' || input.action === 'cancel') {
        assert(
          ['draft', 'approved', 'blocked'].includes(row.status),
          'DELIVERY_LOCKED'
        );
        if (input.action === 'reject')
          await recordAdverseModeration(
            db,
            { type: 'publication_delivery', id: row.id },
            actor,
            input.moderationDecision,
            ['N3']
          );
        await releaseAccountReservation(db, row);
        await releasePublicationObligations(db, row.id);
        await db.query(
          `UPDATE publication_deliveries SET status=$2,auto_managed=FALSE,approved_at=NULL,approved_by=NULL,public_schedule=FALSE,version=version+1,updated_at=NOW() WHERE id=$1`,
          [row.id, input.action === 'reject' ? 'rejected' : 'cancelled']
        );
      } else if (input.action === 'confirm-absent') {
        const heldAccount =
          row.status === 'blocked' &&
          Boolean(
            (
              await db.query(
                'SELECT 1 FROM publication_account_leases WHERE delivery_id=$1 AND uncertain=TRUE',
                [row.id]
              )
            ).rowCount
          );
        assert(
          (row.status === 'uncertain' || heldAccount) &&
            typeof input.reason === 'string' &&
            input.reason.trim().length >= 20 &&
            input.reason.length <= 500,
          'ABSENCE_REVIEW_REQUIRED',
          400
        );
        await db.query(
          "UPDATE publication_deliveries SET status='blocked',approved_at=NULL,approved_by=NULL,public_schedule=FALSE,error_code=CASE WHEN status='blocked' THEN error_code ELSE 'ABSENCE_CONFIRMED' END,version=version+1,updated_at=NOW() WHERE id=$1",
          [row.id]
        );
        await audit(db, actor, 'absence_review', row.id, {
          reason: input.reason
        });
        await releaseAccountReservation(db, row, true);
        await releasePublicationObligations(db, row.id);
      }
    }
    await audit(db, actor, input.action, row.id, {
      version: row.version,
      feedId: row.feed_id,
      mode: row.mode,
      ...(input.action === 'approve'
        ? { publicSchedule: input.announceSchedule === true }
        : {})
    });
    return { id: row.id };
  });
}

export async function command(
  context: PublicationCommandsContext,
  input: PublicationAutomationCommand,
  actor: string,
  automatic = false,
  client?: PoolClient
): Promise<{ id?: string }> {
  try {
    if (
      input &&
      typeof input === 'object' &&
      (input.action === 'reconcile' || input.action === 'check-visibility')
    ) {
      assert(!client, 'RECONCILIATION_TRANSACTION_UNAVAILABLE');
      return input.action === 'reconcile'
        ? await reconcileDelivery(context, input, actor)
        : await checkDeliveryVisibility(context, input, actor);
    }
    return await executeCommand(context, input, actor, automatic, client);
  } catch (error) {
    if (error instanceof ModerationError)
      throw new PublicationAutomationError(error.code, error.status);
    throw error;
  }
}
