import { createHash } from 'node:crypto';

import type { Pool, PoolClient } from 'pg';
import type {
  SandboxFixtureObservation,
  SandboxFixtureReceipt,
  SandboxFixtureRequest
} from '@openg7/funding-core';

import { validateAdminSponsorshipDetails } from '../../../packages/funding-core/src/index.js';

import {
  findSponsorshipRequestAudit,
  insertAdminAuditLog
} from './fund-admin-audit.repository.js';
import { lockModerationDependencies } from './moderation/content.js';
import { withPostgresTransaction } from './postgres-transaction.js';
import {
  SponsorMediaUploadError,
  type SponsorMediaUploadService
} from './sponsor-media-upload.service.js';
import { sandboxFixtureImage } from './sandbox-fixture-images.js';

export class SandboxFixtureError extends Error {
  constructor(
    readonly code: string,
    readonly status: number
  ) {
    super(code);
  }
}
const fields = [
  'sponsor_company_name',
  'public_name',
  'sponsor_contact_name',
  'sponsor_contact_email',
  'sponsor_website_url',
  'sponsor_message',
  'sponsor_public_summary',
  'sponsor_public_slug'
] as const;
type Row = Record<(typeof fields)[number], string | null> & {
  version: string;
  stripe_session_id: string | null;
  status: string;
  currency: string;
  sponsor_details_submitted_at: string | null;
  identity_completed_by_admin: boolean;
};
const selectRow = `SELECT updated_at::text AS version,stripe_session_id,status,currency,sponsor_details_submitted_at,
  EXISTS(SELECT 1 FROM admin_audit_log WHERE entity_type='sponsorship' AND entity_id=fund_contributions.id::text
    AND action='sponsorship.details.update' AND metadata @> '{"identityCompletedByAdmin":true}'::jsonb) AS identity_completed_by_admin,
  ${fields.join(',')} FROM fund_contributions WHERE id=$1::uuid AND contribution_type='sponsorship_interest'`;
const eligible = (row: Row | undefined): row is Row =>
  !!row &&
  row.status === 'paid' &&
  row.currency.toUpperCase() === 'CAD' &&
  /^cs_test_stub_[a-z0-9]+$/i.test(row.stripe_session_id ?? '');
const rootAction = 'sandbox.fixture.requested';
const endAction = 'sandbox.fixture.finished';
type Recorded = { requestHash: string; receipt: SandboxFixtureReceipt };

/** A small, durable command ledger uses existing audits; no migration or automatic retry. */
export class SandboxFixtureService {
  constructor(
    private readonly pool: Pool,
    private readonly media: Pick<
      SponsorMediaUploadService,
      'uploadSandboxFixture'
    >
  ) {}

  private async audit(
    db: Pool | PoolClient,
    actor: string,
    contributionId: string,
    action: string,
    metadata: Record<string, unknown>
  ) {
    if (
      !(await insertAdminAuditLog(db, {
        actor,
        action,
        entityType: 'sponsorship',
        entityId: contributionId,
        summary: 'Synthetic sandbox record preparation.',
        metadata
      }))
    )
      throw new SandboxFixtureError('SANDBOX_FIXTURE_AUDIT_UNAVAILABLE', 503);
  }
  private async receipt(
    db: PoolClient,
    id: string,
    requestId: string,
    actor: string
  ): Promise<Recorded | null> {
    const root = await findSponsorshipRequestAudit<Recorded>(db, {
      contributionId: id,
      requestId,
      action: rootAction
    });
    if (!root) return null;
    if (root.actor !== actor)
      throw new SandboxFixtureError('SANDBOX_FIXTURE_ACTOR_CHANGED', 403);
    const end = await findSponsorshipRequestAudit<Recorded>(db, {
      contributionId: id,
      requestId,
      action: endAction
    });
    return end?.metadata ?? root.metadata;
  }
  async observe(
    id: string,
    actor: string,
    requestId?: string
  ): Promise<SandboxFixtureObservation> {
    return withPostgresTransaction(
      this.pool,
      async (db) => {
        const row = (await db.query<Row>(selectRow, [id])).rows[0];
        const recorded = requestId
          ? await this.receipt(db, id, requestId, actor)
          : null;
        return {
          canFill: eligible(row),
          version: eligible(row) ? row.version : null,
          receipt: recorded?.receipt ?? null
        };
      },
      { readOnlySnapshot: true }
    );
  }
  async fill(
    input: SandboxFixtureRequest,
    actor: string
  ): Promise<SandboxFixtureReceipt> {
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify([
          input.contributionId,
          input.requestId,
          input.expectedVersion,
          input.confirmation
        ])
      )
      .digest('hex');
    const started = await withPostgresTransaction(this.pool, async (db) => {
      await lockModerationDependencies(db, {
        type: 'sponsorship',
        id: input.contributionId
      });
      const row = (
        await db.query<Row>(selectRow + ' FOR UPDATE', [input.contributionId])
      ).rows[0];
      if (!eligible(row))
        throw new SandboxFixtureError('SANDBOX_FIXTURE_TARGET_REQUIRED', 409);
      const prior = await this.receipt(
        db,
        input.contributionId,
        input.requestId,
        actor
      );
      if (prior) {
        if (prior.requestHash !== requestHash)
          throw new SandboxFixtureError(
            'SANDBOX_FIXTURE_REQUEST_CONFLICT',
            409
          );
        return { fresh: false, receipt: prior.receipt };
      }
      if (row.version !== input.expectedVersion)
        throw new SandboxFixtureError('SANDBOX_FIXTURE_VERSION_CONFLICT', 409);
      const suffix = input.contributionId.slice(0, 8);
      const defaults: Record<(typeof fields)[number], string> = {
        sponsor_company_name: 'Atelier fictif OpenG7 ' + suffix,
        public_name: 'Atelier fictif OpenG7 ' + suffix,
        sponsor_contact_name: 'Contact de démonstration',
        sponsor_contact_email: 'demo-' + suffix + '@simulation.example.test',
        sponsor_website_url: 'https://simulation.example.test',
        sponsor_message:
          'Ce dossier fictif permet de tester la préparation et la vérification d’une commandite. Aucun paiement ni envoi réel.',
        sponsor_public_summary:
          'Atelier de démonstration soutenant la construction de l’écosystème OpenG7. Cette présentation sert uniquement aux essais du bac à sable.',
        sponsor_public_slug: 'simulation-' + input.contributionId
      };
      const changed = fields.filter((field) => !row[field]?.trim());
      if (changed.length) {
        const assignments = changed
          .map((field, index) => `${field}=$${index + 2}`)
          .join(',');
        await db.query(
          `UPDATE fund_contributions SET ${assignments},updated_at=GREATEST(clock_timestamp(),updated_at+interval '1 microsecond') WHERE id=$1::uuid`,
          [input.contributionId, ...changed.map((field) => defaults[field])]
        );
      }
      const value = (field: (typeof fields)[number]) =>
        row[field]?.trim() ? row[field]! : defaults[field];
      const details = {
        companyName: value('sponsor_company_name'),
        publicName: value('public_name'),
        contactName: value('sponsor_contact_name'),
        contactEmail: value('sponsor_contact_email'),
        websiteUrl: value('sponsor_website_url')
      };
      if (
        details.companyName.trim() &&
        details.contactEmail.trim() &&
        !Object.keys(validateAdminSponsorshipDetails(details)).length &&
        ((!row.sponsor_details_submitted_at &&
          !row.identity_completed_by_admin) ||
          changed.some((field) =>
            [
              'sponsor_company_name',
              'sponsor_contact_name',
              'sponsor_contact_email',
              'sponsor_website_url',
              'public_name'
            ].includes(field)
          ))
      ) {
        await this.audit(
          db,
          actor,
          input.contributionId,
          'sponsorship.details.update',
          {
            requestId: input.requestId,
            requestHash,
            reason: 'organization_update',
            changedFields: changed,
            identityCompletedByAdmin: true
          }
        );
      }
      const receipt: SandboxFixtureReceipt = {
        contributionId: input.contributionId,
        requestId: input.requestId,
        status: 'requested',
        fields: changed,
        assets: [],
        skipped: 0
      };
      // The durable request and text update commit together before any file is processed.
      await this.audit(db, actor, input.contributionId, rootAction, {
        requestId: input.requestId,
        requestHash,
        receipt
      });
      return { fresh: true, receipt };
    });
    if (!started.fresh) return started.receipt;
    const assets: { kind: 'logo' | 'supporting_image'; assetId: string }[] = [];
    let skipped = 0;
    let complete = true;
    for (let index = 0; index < 3; index++) {
      const kind = index === 0 ? 'logo' : 'supporting_image';
      const filename =
        index === 0
          ? 'sandbox-demo-logo.png'
          : `sandbox-demo-photo-${index}.png`;
      const hash = createHash('sha256')
        .update(input.requestId + ':' + index)
        .digest('hex');
      const requestId =
        hash.slice(0, 8) +
        '-' +
        hash.slice(8, 12) +
        '-4' +
        hash.slice(13, 16) +
        '-8' +
        hash.slice(17, 20) +
        '-' +
        hash.slice(20, 32);
      try {
        const result = await this.media.uploadSandboxFixture(
          {
            contributionId: input.contributionId,
            requestId,
            kind,
            filename,
            contentType: 'image/png',
            bytes: await sandboxFixtureImage(index),
            fillOnly: true
          },
          actor
        );
        assets.push({ kind, assetId: result.asset.id });
      } catch (error) {
        if (
          error instanceof SponsorMediaUploadError &&
          [
            'fixture_media_present',
            'logo_locked',
            'supporting_image_limit_reached'
          ].includes(error.code)
        ) {
          skipped++;
          continue;
        }
        complete = false;
        break; // A lost result is never replayed; its native upload receipt remains the source of truth.
      }
    }
    const receipt: SandboxFixtureReceipt = {
      ...started.receipt,
      status: complete ? 'complete' : 'incomplete',
      assets,
      skipped
    };
    await this.audit(this.pool, actor, input.contributionId, endAction, {
      requestId: input.requestId,
      requestHash,
      receipt
    });
    return receipt;
  }
}
