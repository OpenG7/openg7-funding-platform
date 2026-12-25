import type {
  PublicationFeedId,
  SponsorshipPublicationFormat
} from '@openg7/funding-core';

import {
  publicationFormatCapability,
  selectPublicationRecognitionSources
} from '../../../../packages/funding-core/src/index.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import { lockPublicationBatchCapacity } from '../fund-publication-capacity.persistence.js';
import { publicationMembershipFits } from '../fund-publication-rendering.persistence.js';
import { retireObsoletePublicationDrafts } from '../fund-publication-draft-retirement.persistence.js';
import { revokeCommitmentDeliveries } from '../sponsorship-fulfilment.repository.js';
import {
  calendarSourceBasis,
  calendarObligationMatches,
  loadCalendarSource,
  type CalendarSourceBasis
} from '../preflight/calendar-basis.js';

import { soloAuthorized } from './sandbox-collective.js';
import { canonicalPublicationAccount } from './account-reservations.js';
import {
  lockPreparationAccount,
  preparationCalendar
} from './preparation-calendar.js';
import {
  audit,
  type DeliveryRow,
  type PublicationPlanningContext
} from './context.js';
import { composeSponsorshipContent } from './content.js';
import {
  editorialBudget,
  publicationCopy,
  sandboxVisual
} from './sandbox-publication.js';
import { lockPublicationPlanningFeed } from './planning-lock.js';
import {
  preparationMaterializationScopeSql,
  preparationMaterializationSql
} from './preparation-materialization.js';
import {
  PREPARATION_SCAN_LIMIT,
  eligibleDestination,
  preparationCandidates,
  preparationFormatSql,
  preparationMinimumParticipantsSql,
  preparationModerationSql,
  preparationModerationSubjectSql,
  recognitionSource,
  recordBlockedSource,
  type PreparationSource
} from './preparation-sources.js';
import {
  assert,
  feedConfig,
  PublicationAutomationError,
  recurrenceTimes,
  validateContent
} from './policy.js';
import {
  type Db,
  type Source,
  sourceEqual,
  sources as loadSources
} from './sources.js';

async function blockPreparationProposal(
  db: Db,
  id: string,
  code: string,
  actor: string
): Promise<void> {
  await db.query(
    `UPDATE publication_deliveries SET status='blocked',error_code=$2,version=version+1,updated_at=NOW() WHERE id=$1`,
    [id, code]
  );
  await audit(db, actor, 'blocked', id, { code });
}

export async function prepare(
  context: PublicationPlanningContext,
  feedId: PublicationFeedId,
  actor: string,
  now = new Date()
): Promise<void> {
  const proposals: { id: string; format: SponsorshipPublicationFormat }[] = [];
  const [target, channel] = feedId.split(':');
  await retireObsoletePublicationDrafts(
    context.pool,
    {
      target: target!,
      channel: channel!
    },
    actor,
    revokeCommitmentDeliveries
  );
  await withPostgresTransaction(context.pool, async (db) => {
    await lockPublicationPlanningFeed(db, feedId);
    let pendingCandidates: PreparationSource[] | null = null;
    // Read routing without a row lock, then serialize preparations of the same
    // canonical account before acquiring any feed/delivery/source authority.
    const initialFeeds = await context.feeds(db);
    const initialFeed = initialFeeds.find((f) => f.id === feedId);
    assert(initialFeed, 'INVALID_FEED', 400);
    await lockPreparationAccount(db, initialFeed!);
    await db.query(
      `SELECT id FROM publication_feeds WHERE id=$1 FOR NO KEY UPDATE`,
      [feedId]
    );
    const feeds = await context.feeds(db);
    const feed = feeds.find((f) => f.id === feedId)!;
    assert(feed, 'INVALID_FEED', 400);
    const budget = editorialBudget(feed.sandboxLocale);
    const candidateScope = preparationMaterializationScopeSql;
    // Lock delivery authority before source contributions, like term adjustments.
    // Creation then uses only this locked set and rereads current terms after a wait.
    await db.query(
      `SELECT delivery.id FROM publication_deliveries delivery WHERE delivery.feed_id=$3
       OR delivery.batch_id IN(SELECT source.batch_id FROM sponsor_publication_drafts source
         JOIN fund_contributions c ON c.id=source.contribution_id
         WHERE ${candidateScope} AND ${eligibleDestination('c', '$1', '$2')})
       ORDER BY delivery.id FOR UPDATE OF delivery`,
      [target, channel, feedId]
    );
    const lockedContributions = await db.query<{ id: string }>(
      `SELECT c.id FROM fund_contributions c WHERE ${candidateScope}
       AND ${eligibleDestination('c', '$1', '$2')} ORDER BY c.id FOR UPDATE OF c`,
      [target, channel]
    );
    // Only confirmed payments and public consent enter private preparation.
    // Sponsor review belongs to the final human decision, never to this worker.
    await db.query(
      `INSERT INTO sponsor_publication_drafts(contribution_id,feed_target,channel,title,body,disclosure_text,obligation_id,created_at)
        SELECT contribution_id,feed_target,channel,title,body,disclosure_text,obligation_id,
          CASE WHEN ordinal=1 THEN first_created_at ELSE clock_timestamp() END
        FROM (${preparationMaterializationSql('$1', '$2', 'c.id=ANY($3::uuid[])')}) candidate
        ORDER BY contribution_created_at,contribution_id
        ON CONFLICT(obligation_id) WHERE obligation_id IS NOT NULL AND status NOT IN ('published','cancelled','rejected') DO NOTHING`,
      [target, channel, lockedContributions.rows.map((row) => row.id)]
    );
    // An untouched, overdue proposal is repacked into the next recurrence.
    // Human edits and authorized/uncertain/rejected deliveries are never moved.
    const overdue = (
      await db.query<DeliveryRow>(
        `SELECT * FROM publication_deliveries WHERE feed_id=$1 AND status='draft' AND auto_managed AND scheduled_at<=$2 ORDER BY id FOR UPDATE`,
        [feedId, now]
      )
    ).rows;
    for (const job of overdue) {
      await db.query(
        `UPDATE publication_deliveries SET status='cancelled',version=version+1,updated_at=NOW() WHERE id=$1`,
        [job.id]
      );
      await db.query(
        `UPDATE sponsor_publication_batches SET status='cancelled',updated_at=NOW() WHERE id=$1`,
        [job.batch_id]
      );
      await db.query(
        `UPDATE sponsor_publication_drafts SET batch_id=NULL,scheduled_at=NULL,updated_at=NOW() WHERE batch_id=$1`,
        [job.batch_id]
      );
      await audit(db, actor, 'reschedule_proposal', job.id);
    }
    const calendar = await preparationCalendar(
      db,
      feeds,
      now,
      new Date(now.getTime() + 30 * 86400000)
    );
    const reservedDates = (
      await db.query<{ starts_at: Date; batch_id: string }>(
        `SELECT DISTINCT s.starts_at,r.batch_id FROM calendar_ai_reservations r JOIN publication_slots s ON s.id=r.slot_id JOIN publication_recurrences recurrence ON recurrence.batch_id=r.batch_id WHERE recurrence.feed_id=$1 AND s.status='open' AND s.starts_at>$2 ORDER BY s.starts_at LIMIT 200`,
        [feedId, now]
      )
    ).rows;
    const dates = [
      ...new Set([
        ...recurrenceTimes(feed, now),
        ...reservedDates.map((s) => s.starts_at.toISOString())
      ])
    ].sort();
    const calendarBases = new Map<string, CalendarSourceBasis>();
    for (const date of dates) {
      let batch = (
        await db.query(
          `SELECT b.* FROM publication_recurrences r JOIN sponsor_publication_batches b ON b.id=r.batch_id WHERE r.feed_id=$1 AND r.starts_at=$2`,
          [feedId, date]
        )
      ).rows[0];
      // Includes uncomposed batches committed by another feed's preparation.
      // Existing proposals stay at their date; an incompatible date admits nobody.
      if (!calendar.compatible(feed, date, batch?.id ?? null)) continue;
      if (!batch) {
        const slot = (
          await db.query(
            `INSERT INTO publication_slots(feed_target,channel,starts_at,timezone,capacity,status) VALUES($1,$2,$3,$4,$5,'open') RETURNING id`,
            [target, channel, date, feed.timezone, feed.capacity]
          )
        ).rows[0];
        batch = (
          await db.query(
            `INSERT INTO sponsor_publication_batches(channel,capacity,status,scheduled_at,slot_id) VALUES($1,$2,'open',$3,$4) RETURNING *`,
            [channel, feed.capacity, date, slot.id]
          )
        ).rows[0];
        await db.query(
          `INSERT INTO publication_recurrences(feed_id,starts_at,batch_id) VALUES($1,$2,$3)`,
          [feedId, date, batch.id]
        );
      }
      // Match approval's lock order: delivery -> shared slot -> batch -> drafts.
      const job = (
        await db.query<
          DeliveryRow & { preparation_moderation_allowed: boolean }
        >(
          `SELECT *,${preparationModerationSubjectSql('publication_delivery', 'publication_deliveries.id')} AS preparation_moderation_allowed FROM publication_deliveries WHERE batch_id=$1 AND status<>'cancelled' FOR UPDATE`,
          [batch.id]
        )
      ).rows[0];
      if (!(await lockPublicationBatchCapacity(db, batch.id))) continue;
      batch = (
        await db.query(
          `SELECT * FROM sponsor_publication_batches WHERE id=$1 FOR UPDATE`,
          [batch.id]
        )
      ).rows[0];
      if (
        batch.status !== 'open' ||
        (job && !(job.status === 'draft' && job.auto_managed))
      )
        continue;
      if (job) {
        // A stale editorial decision cannot suppress existing financial guards.
        try {
          await loadSources(db, batch.id, feedId, true);
        } catch (error) {
          if (!(error instanceof PublicationAutomationError)) throw error;
          await blockPreparationProposal(db, job.id, error.code, actor);
          continue;
        }
        if (!job.preparation_moderation_allowed) continue;
      }
      const memberFacts = (
        await db.query<
          Source & {
            name: string | null;
            preparation_moderation_allowed: boolean;
            publication_format: SponsorshipPublicationFormat;
            minimum_participants: number;
          }
        >(
          `SELECT d.*,c.sponsor_company_name AS name,(${preparationModerationSql()}) AS preparation_moderation_allowed,${preparationFormatSql()} AS publication_format,${preparationMinimumParticipantsSql()} AS minimum_participants FROM sponsor_publication_drafts d JOIN fund_contributions c ON c.id=d.contribution_id WHERE d.batch_id=$1 ORDER BY d.id`,
          [batch.id]
        )
      ).rows;
      // Existing membership and dates survive a hold or an obsolete decision.
      if (memberFacts.some((member) => !member.preparation_moderation_allowed))
        continue;
      const members: (Source & { name: string | null })[] = memberFacts;
      // Scan once per preparation. Deferred valid sources keep their FIFO order
      // in memory for the following recurrence; they do not consume a second scan.
      if (pendingCandidates === null) {
        pendingCandidates = [];
        for (const candidate of await preparationCandidates(
          db,
          target!,
          channel!,
          PREPARATION_SCAN_LIMIT,
          feed.sandboxLocale
        )) {
          const individual = selectPublicationRecognitionSources({
            budget,
            existingSources: [],
            candidates: [recognitionSource(candidate)],
            capacity: 1
          });
          const issue = individual.needsCorrection[0];
          if (issue)
            await recordBlockedSource(
              db,
              actor,
              candidate,
              issue.codeUnits,
              issue.reason
            );
          else {
            if (candidate.calendar_required) {
              if (!candidate.calendar_at || !candidate.calendar_batch_id)
                continue;
              if (!calendarBases.has(candidate.contribution_id))
                calendarBases.set(
                  candidate.contribution_id,
                  calendarSourceBasis(
                    await loadCalendarSource(db, candidate.contribution_id)
                  )
                );
              if (
                !calendarObligationMatches(
                  candidate.calendar_source_basis,
                  calendarBases.get(candidate.contribution_id),
                  candidate.obligation_id ?? ''
                )
              )
                continue;
            }
            pendingCandidates.push(candidate);
          }
        }
      }
      const participantMinima = new Map(
        [...memberFacts, ...pendingCandidates].map((source) => [
          source.id,
          source.minimum_participants ?? 1
        ])
      );
      const dateCandidates = pendingCandidates.filter(
        (candidate) =>
          (!candidate.calendar_required &&
            !reservedDates.some((r) => r.batch_id === batch.id)) ||
          (candidate.calendar_at?.toISOString() === date &&
            candidate.calendar_batch_id === batch.id)
      );
      const lone =
        dateCandidates.length === 1 && !memberFacts.length
          ? dateCandidates[0]
          : undefined;
      if (
        feed.mode === 'mock' &&
        lone?.publication_format === 'collective_text' &&
        lone.minimum_participants === 2 &&
        lone.calendar_batch_id === batch.id &&
        (await soloAuthorized(db, batch.id, lone.obligation_id, feed.id))
      )
        participantMinima.set(lone.id, 1);
      const requiredParticipants = (
        retained: readonly { id: string }[],
        multiImage: boolean
      ) =>
        Math.max(
          multiImage ? 2 : 1,
          ...retained.map((source) => participantMinima.get(source.id) ?? 1)
        );
      const format: SponsorshipPublicationFormat =
        job?.publication_format ??
        batch.publication_format ??
        memberFacts[0]?.publication_format ??
        dateCandidates.find((candidate) => {
          const capability = publicationFormatCapability(
            channel!,
            candidate.publication_format
          );
          if (!capability.available) return false;
          const compatible = selectPublicationRecognitionSources({
            budget,
            existingSources: [],
            candidates: dateCandidates
              .filter(
                (source) =>
                  source.publication_format === candidate.publication_format
              )
              .map(recognitionSource),
            capacity: capability.requiresSingleSponsor ? 1 : batch.capacity
          });
          return (
            new Set(compatible.retained.map((source) => source.contributionId))
              .size >=
            requiredParticipants(compatible.retained, capability.multiImage)
          );
        })?.publication_format ??
        'collective_text';
      const capability = publicationFormatCapability(channel!, format);
      if (!capability.available) continue;
      if (memberFacts.some((member) => member.publication_format !== format))
        continue;
      const participantIds = new Set(
        members.map((member) => member.contribution_id)
      );
      const formatCandidates = dateCandidates.filter(
        (candidate) =>
          candidate.publication_format === format &&
          !participantIds.has(candidate.contribution_id)
      );
      const selection = selectPublicationRecognitionSources({
        budget,
        existingSources: members.map(recognitionSource),
        candidates: formatCandidates.map(recognitionSource),
        capacity: capability.requiresSingleSponsor ? 1 : batch.capacity
      });
      const byId: Map<string, PreparationSource> = new Map(
        pendingCandidates.map((source) => [source.id, source])
      );
      for (const correction of selection.needsCorrection) {
        await recordBlockedSource(
          db,
          actor,
          byId.get(correction.source.id)!,
          correction.codeUnits,
          correction.reason
        );
      }
      const invalidIds = new Set(
        selection.needsCorrection.map((correction) => correction.source.id)
      );
      pendingCandidates = pendingCandidates.filter(
        (source) => !invalidIds.has(source.id)
      );
      // A collective promise waits for distinct partners, while an individual
      // promise can use another recurrence without consuming that collective.
      if (
        new Set(selection.retained.map((source) => source.contributionId))
          .size <
        requiredParticipants(selection.retained, capability.multiImage)
      )
        continue;
      const existingIds = new Set(members.map((member) => member.id));
      const consumed = new Set<string>();
      for (const retained of selection.retained) {
        if (existingIds.has(retained.id)) continue;
        const candidate = byId.get(retained.id)!;
        if (
          !(await publicationMembershipFits(
            db,
            {
              batchId: batch.id,
              draftIds: [candidate.id]
            },
            feed.sandboxLocale ?? null
          )) ||
          (batch.slot_id &&
            !(await publicationMembershipFits(
              db,
              {
                slotId: batch.slot_id,
                draftIds: [candidate.id]
              },
              feed.sandboxLocale ?? null
            )))
        ) {
          continue;
        }
        await db.query(
          `UPDATE sponsor_publication_drafts SET batch_id=$2,scheduled_at=$3,updated_at=NOW() WHERE id=$1`,
          [candidate.id, batch.id, date]
        );
        members.push(candidate);
        consumed.add(candidate.id);
      }
      pendingCandidates = pendingCandidates.filter(
        (source) => !consumed.has(source.id) && !invalidIds.has(source.id)
      );
      if (!members.length) continue;
      if (
        new Set(members.map((source) => source.contribution_id)).size <
        requiredParticipants(members, capability.multiImage)
      )
        continue;
      calendar.admit(feed, date, batch.id);
      await db.query(
        'UPDATE sponsor_publication_batches SET publication_format=$2 WHERE id=$1',
        [batch.id, format]
      );
      if (job) {
        try {
          const sources = await loadSources(db, batch.id, feedId, true);
          const c = feedConfig(feedId, context.env);
          const editorial = await composeSponsorshipContent(
            db,
            feedId,
            sources,
            c.config.sandboxLocale
          );
          const message = publicationCopy(
            editorial,
            c.sandbox,
            c.config.sandboxLocale
          );
          validateContent(message, date);
          const textFormat =
            format === 'individual_text' || format === 'collective_text';
          const trialImage = textFormat ? c.config.sandboxLocale : undefined;
          const savedTrialImage =
            textFormat && job.media_snapshot?.kind === 'derived'
              ? job.media_snapshot.sandboxLocale
              : undefined;
          const updateVisual = trialImage !== savedTrialImage;
          if (trialImage) assert(!job.media_id, 'FORMAT_COMMITMENT_MISMATCH');
          if (
            updateVisual ||
            !sourceEqual(sources, job.source_snapshot) ||
            message !== job.message ||
            canonicalPublicationAccount(job).accountId !==
              canonicalPublicationAccount({
                ...job,
                account_id: c.accountId ?? ''
              }).accountId ||
            job.mode !== c.config.mode
          ) {
            const media =
              updateVisual && trialImage
                ? (await sandboxVisual(job, trialImage)).snapshot
                : null;
            await db.query(
              `UPDATE publication_deliveries SET message=$2,source_snapshot=$3::jsonb,account_id=$4,mode=$5,
                ${updateVisual ? 'media_snapshot=$6::jsonb,provider_media_id=NULL,' : ''}
                version=version+1,updated_at=NOW() WHERE id=$1`,
              [
                job.id,
                message,
                JSON.stringify(sources),
                c.accountId,
                c.config.mode,
                ...(updateVisual ? [media ? JSON.stringify(media) : null] : [])
              ]
            );
            await audit(db, actor, 'refresh_proposal', job.id);
          }
        } catch (error) {
          if (!(error instanceof PublicationAutomationError)) throw error;
          await blockPreparationProposal(db, job.id, error.code, actor);
        }
      } else proposals.push({ id: batch.id, format });
    }
    await audit(db, actor, 'prepare', feedId, {
      proposedBatches: proposals.length
    });
  });
  for (const proposal of proposals) {
    try {
      await withPostgresTransaction(context.pool, async (db) => {
        await lockPublicationPlanningFeed(db, feedId);
        const feed = (await context.feeds(db)).find(
          (candidate) => candidate.id === feedId
        );
        assert(feed, 'INVALID_FEED', 400);
        // Match planning -> account ordering in both preparation phases.
        // Compose locks batch before sources, so reacquire account authority
        // before it. Membership was committed before this phase.
        await lockPreparationAccount(db, feed!);
        await context.command(
          {
            action: 'compose',
            feedId,
            kind: 'sponsorship',
            batchId: proposal.id,
            publicationFormat: proposal.format
          },
          actor,
          true,
          db
        );
      });
    } catch (error) {
      if (!(error instanceof PublicationAutomationError)) throw error;
      await audit(context.pool, actor, 'preparation_blocked', proposal.id, {
        code: error.code
      });
    }
  }
}
