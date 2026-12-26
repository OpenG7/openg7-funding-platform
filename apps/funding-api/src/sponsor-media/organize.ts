import type { SponsorMediaOrganizationRequest } from '@openg7/funding-core';
import type { Pool } from 'pg';

import { isSafeSponsorshipText } from '../../../../packages/funding-core/src/index.js';
import { SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH } from '../business-helpers/request-validation.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import {
  ensure,
  fingerprint,
  lockWorkspace,
  record,
  replay,
  validId
} from '../sponsor-media-workspace/policy.js';

import { editableContribution, mapAsset } from './persistence-mappers.js';
import { getAssetForUpdate } from './persistence-queries.js';

export function organizeSponsorMedia(
  pool: Pool,
  contributionId: string,
  input: SponsorMediaOrganizationRequest
) {
  const { assetId, requestId, expectedVersion, change, altText } = input;
  ensure(
    input.confirmed === true &&
      validId(assetId) &&
      validId(requestId) &&
      typeof expectedVersion === 'string' &&
      expectedVersion.trim() &&
      expectedVersion.length <= 128 &&
      ((change === 'logo' && altText === undefined) ||
        (change === 'description' &&
          typeof altText === 'string' &&
          altText.length <= SPONSOR_MEDIA_ALT_TEXT_MAX_LENGTH &&
          isSafeSponsorshipText(altText))),
    'INVALID_MEDIA_METADATA',
    400
  );
  const actor = 'sponsor-followup';
  const hash = fingerprint({
    operation: 'organize',
    assetId,
    expectedVersion,
    change,
    altText
  });
  return withPostgresTransaction(pool, async (db) => {
    await lockWorkspace(db, contributionId);
    const previous = await replay(db, contributionId, requestId, hash, actor);
    if (previous) return previous;
    const dossier = (
      await db.query(
        'SELECT status,sponsor_review_status FROM fund_contributions WHERE id=$1',
        [contributionId]
      )
    ).rows[0];
    ensure(
      dossier && editableContribution(dossier),
      'SPONSORSHIP_NOT_EDITABLE',
      403
    );
    const owned = await db.query(
      'SELECT id FROM sponsor_media_assets WHERE id=$1 AND contribution_id=$2 AND deleted_at IS NULL',
      [assetId, contributionId]
    );
    ensure(owned.rowCount, 'MEDIA_NOT_FOUND', 404);
    const row = await getAssetForUpdate(db, assetId);
    ensure(row && row.version === expectedVersion, 'VERSION_CONFLICT');
    ensure(
      row.uploaded_by === 'sponsor' &&
        row.review_status === 'pending_review' &&
        !row.public_url &&
        mapAsset(row).usage?.state !== 'withdrawn',
      'MEDIA_LOCKED'
    );
    if (change === 'logo') {
      ensure(row.kind === 'supporting_image', 'VERSION_CONFLICT');
      const locked = await db.query(
        `SELECT id FROM sponsor_media_assets WHERE contribution_id=$1 AND kind='logo' AND deleted_at IS NULL
 UNION ALL SELECT preferred_asset_id FROM sponsor_media_preferences WHERE contribution_id=$1 AND preferred_asset_id=$2`,
        [contributionId, assetId]
      );
      ensure(!locked.rowCount, 'MEDIA_LOCKED');
      await db.query(
        "UPDATE sponsor_media_assets SET kind='logo',sort_order=0,updated_at=clock_timestamp() WHERE id=$1",
        [assetId]
      );
    } else {
      await db.query(
        'UPDATE sponsor_media_assets SET alt_text=$2,updated_at=clock_timestamp() WHERE id=$1',
        [assetId, altText?.trim() || null]
      );
    }
    const result = { updated: true, assetId };
    await record(db, contributionId, requestId, hash, actor, change, result);
    return result;
  });
}
