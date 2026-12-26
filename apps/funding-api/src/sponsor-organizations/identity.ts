import type {
  SponsorOrganizationWorkspace,
  SponsorOrganizationDossier,
  SponsorOrganizationCommand
} from '@openg7/funding-core';
import type { Pool, PoolClient } from 'pg';

import {
  hashSponsorshipFollowupToken,
  isValidFollowupToken
} from '../business-helpers/sponsorship-followup.js';
import { isValidUuid } from '../business-helpers/request-validation.js';
import { insertAdminAuditLog } from '../fund-admin-audit.repository.js';
import { withPostgresTransaction } from '../postgres-transaction.js';
import { SponsorshipAccessError } from '../sponsorship-access.service.js';

export function requireOrganization(ok: unknown, status = 403): asserts ok {
  if (!ok) throw new SponsorshipAccessError(status, 'organization');
}
interface Access {
  id: string;
  email: string;
  messageId: string;
  expiresAt: Date;
}
export async function verifiedAccess(
  db: PoolClient,
  token: string
): Promise<Access> {
  requireOrganization(isValidFollowupToken(token));
  const access = (
    await db.query<Access>(
      `SELECT c.id,t.expires_at AS "expiresAt",e.recipient_email AS email,e.id AS "messageId"
 FROM sponsorship_access_tokens t JOIN sponsor_organization_access v ON v.email_message_id=t.email_message_id AND v.contribution_id=t.contribution_id
 JOIN email_messages e ON e.id=v.email_message_id
 JOIN fund_contributions c ON c.id=v.contribution_id
 WHERE t.token_hash=$1 AND t.expires_at>clock_timestamp() AND v.created_at>clock_timestamp()-interval '20 minutes'
 AND e.status='sent' AND e.template_key='sponsorship_access_recovery'
 AND e.recipient_email=lower(btrim(c.email_private)) AND c.status='paid'
 AND c.contribution_type='sponsorship_interest' AND c.sponsor_review_status IS DISTINCT FROM 'rejected'`,
      [hashSponsorshipFollowupToken(token)]
    )
  ).rows[0];
  requireOrganization(access);
  return access;
}

async function dossiers(db: PoolClient, access: Access) {
  const rows = (
    await db.query<SponsorOrganizationDossier>(
      `SELECT c.id,l.organization_id AS "organizationId", c.public_reference AS reference,
 c.paid_at AS "paidAt",c.amount_cents AS "amountMinor",c.currency,
 CASE WHEN c.sponsor_details_submitted_at IS NOT NULL AND nullif(btrim(c.sponsor_company_name),'') IS NOT NULL
 THEN json_build_object('companyName',c.sponsor_company_name,'contactName',coalesce(c.sponsor_contact_name,''),
 'contactEmail',coalesce(c.sponsor_contact_email,''),'websiteUrl',coalesce(c.sponsor_website_url,''),'message',coalesce(c.sponsor_message,'')) END AS details
 FROM fund_contributions c LEFT JOIN sponsor_organization_contributions l ON l.contribution_id=c.id
 LEFT JOIN sponsor_organization_members m ON m.organization_id=l.organization_id AND m.payer_email=$1 AND m.role='owner'
 WHERE lower(btrim(c.email_private))=$1 AND c.status='paid' AND c.contribution_type='sponsorship_interest'
 AND c.sponsor_review_status IS DISTINCT FROM 'rejected' AND (l.organization_id IS NULL OR m.organization_id IS NOT NULL)
 ORDER BY c.paid_at DESC NULLS LAST,c.id`,
      [access.email]
    )
  ).rows;
  requireOrganization(rows.some((row) => row.id === access.id));
  return rows;
}

async function link(
  db: PoolClient,
  access: Access,
  sourceId: string,
  expected: string | null
) {
  // Serialize all pairs in canonical order, including two concurrent first-use requests.
  await db.query(
    'SELECT id FROM fund_contributions WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE',
    [[access.id, sourceId]]
  );
  const rows = await dossiers(db, access);
  const target = rows.find((row) => row.id === access.id)!;
  const source = rows.find((row) => row.id === sourceId);
  requireOrganization(source);
  if (target.organizationId && source.organizationId) {
    requireOrganization(target.organizationId === source.organizationId, 409);
    return;
  }
  requireOrganization(
    source.details || (target.organizationId && source.reference),
    409
  );
  let organizationId = target.organizationId ?? source.organizationId;
  requireOrganization(organizationId === expected, 409);
  if (!organizationId) {
    organizationId = (
      await db.query<{ id: string }>(
        'INSERT INTO sponsor_organizations DEFAULT VALUES RETURNING id'
      )
    ).rows[0]!.id;
    await db.query(
      "INSERT INTO sponsor_organization_members(organization_id,payer_email,role) VALUES($1,$2,'owner')",
      [organizationId, access.email]
    );
  }
  for (const row of new Set([target, source])) {
    if (row.organizationId) continue;
    await db.query(
      'INSERT INTO sponsor_organization_contributions(contribution_id,organization_id,access_id) VALUES($1,$2,$3)',
      [row.id, organizationId, access.messageId]
    );
    requireOrganization(
      await insertAdminAuditLog(db, {
        actor: 'verified-sponsor',
        action: 'sponsorship.organization_linked',
        entityType: 'sponsorship',
        entityId: row.id,
        summary: 'Sponsor explicitly linked a private dossier.',
        metadata: { organizationId, accessId: access.messageId }
      }),
      503
    );
  }
}

export function organizationWorkspace(
  pool: Pool,
  command: SponsorOrganizationCommand
): Promise<SponsorOrganizationWorkspace> {
  return withPostgresTransaction(pool, async (db) => {
    const access = await verifiedAccess(db, command.token);
    if (command.action === 'link') {
      requireOrganization(
        command.confirmed === true && isValidUuid(command.sourceId),
        400
      );
      await link(db, access, command.sourceId, command.expectedOrganizationId);
    }
    return {
      expiresAt: access.expiresAt.toISOString(),
      currentId: access.id,
      dossiers: await dossiers(db, access)
    };
  });
}
