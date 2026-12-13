import {
  workshopDigest,
  type WorkshopSourceSnapshot
} from './workshop-source.js';

/** Scheduling depends on the recorded promise and consent. Exact editorial approval remains native. */
export function calendarSourceBasis(source: WorkshopSourceSnapshot) {
  return {
    contributionId: source.contributionId,
    commitmentId: source.commitmentId,
    commitmentVersion: source.commitmentVersion,
    active: source.active,
    publicConsent: source.publicConsent,
    consentRecordId: source.consentRecordId,
    destinations: source.destinations,
    obligationVersions: source.obligationVersions
  };
}
export const calendarBasisDigest = (source: WorkshopSourceSnapshot): string =>
  workshopDigest(calendarSourceBasis(source));
