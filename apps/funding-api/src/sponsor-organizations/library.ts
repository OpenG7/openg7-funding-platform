import { createHash } from 'node:crypto';

import type { Pool } from 'pg';
import type { SponsorLibraryImage } from '@openg7/funding-core';

import { withPostgresTransaction } from '../postgres-transaction.js';
import type { SponsorMediaStorage } from '../sponsor-media-storage.js';
import { confirmedMediaUsageSql } from '../sponsor-media/usage-policy.js';

import { verifiedAccess, requireOrganization } from './identity.js';

interface Stored extends SponsorLibraryImage {
  key: string;
  checksum: string;
}
/** Resolve current membership and effective rights for every private object. */
function find(
  pool: Pool,
  token: string,
  sourceId: string,
  maxBytes: number,
  assetId?: string
) {
  return withPostgresTransaction(pool, async (db) => {
    const access = await verifiedAccess(db, token);
    requireOrganization(sourceId !== access.id);
    return (
      await db.query<Stored>(
        `
SELECT a.id,a.alt_text AS "altText",a.original_filename AS filename,a.kind,a.updated_at::text AS version,
 a.processed_storage_key AS key,a.checksum_sha256 AS checksum
FROM sponsor_organization_contributions target
JOIN sponsor_organization_members m ON m.organization_id=target.organization_id AND m.payer_email=$2 AND m.role='owner'
JOIN sponsor_organization_contributions source ON source.organization_id=target.organization_id
JOIN fund_contributions c ON c.id=source.contribution_id
JOIN sponsor_media_assets a ON a.contribution_id=c.id
WHERE target.contribution_id=$1 AND c.id=$3 AND c.id<>target.contribution_id AND lower(btrim(c.email_private))=$2
 AND c.status='paid' AND c.sponsor_review_status IS DISTINCT FROM 'rejected'
 AND a.uploaded_by='sponsor' AND a.review_status IN ('pending_review','approved') AND a.deleted_at IS NULL
 AND a.processed_mime_type='image/webp' AND a.processed_size_bytes<=$4
 AND ${confirmedMediaUsageSql('a', 'website', 'openg7')}
 AND sponsor_media_effective_usage(a.id)->>'restrictions' IS NULL
 AND sponsor_media_effective_usage(a.id)->>'credit' IS NULL
 AND ($5::uuid IS NULL OR a.id=$5)
ORDER BY a.kind,a.sort_order,a.id LIMIT 101`,
        [access.id, access.email, sourceId, maxBytes, assetId ?? null]
      )
    ).rows;
  });
}

export async function listLibrary(
  pool: Pool,
  token: string,
  sourceId: string,
  maxBytes: number
): Promise<SponsorLibraryImage[]> {
  return (await find(pool, token, sourceId, maxBytes)).map(
    ({ id, kind, altText, filename, version }) => ({
      id,
      kind,
      altText,
      filename,
      version
    })
  );
}

export async function readLibraryImage(
  pool: Pool,
  storage: Pick<SponsorMediaStorage, 'readPrivateObject'>,
  token: string,
  sourceId: string,
  maxBytes: number,
  assetId: string,
  version: string
) {
  const [item] = await find(pool, token, sourceId, maxBytes, assetId);
  requireOrganization(item && item.version === version, 404);
  const bytes = await storage.readPrivateObject(item.key);
  requireOrganization(
    bytes &&
      bytes.length <= maxBytes &&
      createHash('sha256').update(bytes).digest('hex') === item.checksum,
    404
  );
  return bytes;
}
