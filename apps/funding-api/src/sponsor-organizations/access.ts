import { randomBytes } from 'node:crypto';

import type { Pool } from 'pg';

import { hashSponsorshipFollowupToken } from '../business-helpers/sponsorship-followup.js';
import { enqueueSponsorshipAccessEmail } from '../email-notification.service.js';
import { insertAdminAuditLog } from '../fund-admin-audit.repository.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import {
  authorizedSponsorshipDossier,
  normalizeRecoveryEmail
} from '../sponsorship-access.service.js';
import { buildSponsorshipFollowupUrl } from '../sponsorship-followup-links.js';

import { requireOrganization } from './identity.js';

export function requestOrganizationAccess(
  pool: Pool,
  token: string,
  baseUrl: string,
  ttlDays: number,
  locale: 'fr-CA' | 'en'
) {
  return withPostgresTransaction(pool, async (db) => {
    const dossier = await authorizedSponsorshipDossier(db, token, ttlDays);
    requireOrganization(
      dossier.status === 'paid' &&
        dossier.sponsor_review_status !== 'rejected' &&
        dossier.email_private
    );
    const to = normalizeRecoveryEmail(dossier.email_private);
    const recent = await db.query(
      "SELECT 1 FROM sponsor_organization_access WHERE contribution_id=$1 AND created_at>now()-interval '10 minutes'",
      [dossier.id]
    );
    if (recent.rowCount) return;
    const secret = 'org_' + randomBytes(32).toString('base64url');
    const message = await enqueueSponsorshipAccessEmail(db, {
      organization: true,
      to,
      locale,
      reference: dossier.public_reference,
      url: buildSponsorshipFollowupUrl(baseUrl, secret, locale),
      idempotencyKey:
        'organization-access:' +
        dossier.id +
        ':' +
        hashSponsorshipFollowupToken(secret)
    });
    await db.query(
      "INSERT INTO sponsorship_access_tokens(token_hash,contribution_id,expires_at,email_message_id) VALUES($1,$2,now()+interval '20 minutes',$3)",
      [hashSponsorshipFollowupToken(secret), dossier.id, message]
    );
    await db.query(
      'INSERT INTO sponsor_organization_access(email_message_id,contribution_id) VALUES($1,$2)',
      [message, dossier.id]
    );
    requireOrganization(
      await insertAdminAuditLog(db, {
        actor: 'sponsor-followup',
        action: 'sponsorship.organization_access_requested',
        entityType: 'sponsorship',
        entityId: dossier.id,
        summary: 'Private organization link queued for the payment address.',
        metadata: { messageId: message }
      }),
      503
    );
  });
}
