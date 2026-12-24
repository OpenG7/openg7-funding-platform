import type { SponsorshipPublicationFormat } from '@openg7/funding-core';
import type { PoolClient } from 'pg';

import {
  loadWorkshopSource,
  workshopDigest,
  type WorkshopSourceSnapshot
} from './workshop-source.js';

export type CalendarDestination =
  WorkshopSourceSnapshot['destinations'][number] & {
    publicationFormat?: SponsorshipPublicationFormat;
    minimumParticipants?: number;
  };
export type CalendarSource = Omit<WorkshopSourceSnapshot, 'destinations'> & {
  destinations: CalendarDestination[];
};
export interface CalendarSourceBasis {
  /** Approval batches have their own parent identity and share an editorial import. */
  editorialMissionId?: string;
  schemaVersion?: number;
  contributionId: string;
  commitmentId: string;
  commitmentVersion: number;
  active: boolean;
  publicConsent: boolean;
  consentRecordId: string | null;
  destinations: CalendarDestination[];
  obligationVersions: { id: string; version: number }[];
}

/** Editorial preparation keeps its channel scope. Scheduling covers the next passage of every social benefit. */
export async function loadCalendarSource(
  db: Pick<PoolClient, 'query'>,
  contributionId: string
): Promise<CalendarSource> {
  const editorial = await loadWorkshopSource(db, contributionId);
  const destinations = (
    await db.query<CalendarDestination>(
      `
    SELECT DISTINCT ON (channel,target,benefit_id) channel AS destination,id AS "obligationId",version AS "obligationVersion",target,
      CASE WHEN publication_format IN ('individual_text','individual_portrait') THEN 'individual' ELSE 'collective' END AS format,
      COALESCE(publication_format,'collective_text') AS "publicationFormat",minimum_participants AS "minimumParticipants"
    FROM sponsorship_obligations WHERE contribution_id=$1::uuid AND state IN ('pending','blocked') AND channel IN ('facebook','linkedin')
    ORDER BY channel,target,benefit_id,ordinal,id`,
      [contributionId]
    )
  ).rows;
  return { ...editorial, destinations };
}

export function calendarSourceBasis(
  source: CalendarSource
): CalendarSourceBasis {
  return {
    schemaVersion: 2,
    contributionId: source.contributionId,
    commitmentId: source.commitmentId,
    commitmentVersion: source.commitmentVersion,
    active: source.active,
    publicConsent: source.publicConsent,
    consentRecordId: source.consentRecordId,
    destinations: source.destinations,
    obligationVersions: source.destinations.map((d) => ({
      id: d.obligationId,
      version: d.obligationVersion
    }))
  };
}
export const calendarBasisDigest = (source: CalendarSource): string =>
  workshopDigest(calendarSourceBasis(source));

/** A completed sibling cannot invalidate this recorded promise. Older 079 snapshots use their shared fields. */
export function calendarObligationMatches(
  recorded: CalendarSourceBasis | null | undefined,
  current: CalendarSourceBasis | null | undefined,
  obligationId: string
): boolean {
  if (!recorded || !current || !current.active || !current.publicConsent)
    return false;
  const before = recorded.destinations.find(
    (d) => d.obligationId === obligationId
  );
  const after = current.destinations.find(
    (d) => d.obligationId === obligationId
  );
  return (
    !!before &&
    !!after &&
    recorded.contributionId === current.contributionId &&
    recorded.commitmentId === current.commitmentId &&
    recorded.active === current.active &&
    recorded.publicConsent === current.publicConsent &&
    recorded.consentRecordId === current.consentRecordId &&
    before.obligationVersion === after.obligationVersion &&
    before.destination === after.destination &&
    before.target === after.target &&
    before.format === after.format &&
    (before.publicationFormat === undefined ||
      before.publicationFormat === after.publicationFormat) &&
    (before.minimumParticipants === undefined ||
      before.minimumParticipants === after.minimumParticipants)
  );
}
