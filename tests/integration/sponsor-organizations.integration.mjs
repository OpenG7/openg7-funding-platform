import {
  listLibrary,
  readLibraryImage
} from '../../dist/apps/funding-api/src/sponsor-organizations/library.js';
import { requestOrganizationAccess } from '../../dist/apps/funding-api/src/sponsor-organizations/access.js';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import test from 'node:test';
import { startDisposablePostgres } from './support/disposable-postgres.mjs';
import { organizationWorkspace } from '../../dist/apps/funding-api/src/sponsor-organizations/identity.js';
const hash = (value) => createHash('sha256').update(value).digest('hex');
const payer = 'owner@example.invalid';
async function seed(pool, email = payer, company = null) {
  const id = randomUUID(),
    token = randomUUID();
  await pool.query(
    `INSERT INTO fund_contributions(id,contribution_type,amount_cents,currency,status,paid_at,email_private,sponsor_review_status,sponsor_company_name,sponsor_details_submitted_at,sponsorship_followup_token_hash,sponsorship_followup_token_created_at)
 VALUES($1,'sponsorship_interest',50000,'cad','paid',NOW(),$2,'pending_review',$3,CASE WHEN $3::text IS NULL THEN NULL ELSE NOW() END,$4,NOW())`,
    [id, email, company, hash(token)]
  );
  return { id, token };
}
async function verified(pool, id) {
  const token = randomUUID(),
    message = randomUUID();
  await pool.query(
    "INSERT INTO email_messages(id,template_key,recipient_email,from_email,subject,text_body,html_body,status) VALUES($1,'sponsorship_access_recovery',$2,'test@example.invalid','test','test','test','sent')",
    [message, payer]
  );
  await pool.query(
    "INSERT INTO sponsorship_access_tokens(token_hash,contribution_id,expires_at,email_message_id) VALUES($1,$2,now()+interval '20 minutes',$3)",
    [hash(token), id, message]
  );
  await pool.query(
    'INSERT INTO sponsor_organization_access(contribution_id,email_message_id) VALUES($1,$2)',
    [id, message]
  );
  return token;
}
test(
  'private organization membership is explicit, isolated and replayable',
  { timeout: 120000 },
  async (t) => {
    const { pool, stop } = await startDisposablePostgres();
    t.after(stop);
    const current = await seed(pool),
      prior = await seed(pool, payer, 'Atelier'),
      other = await seed(pool, 'other@example.invalid', 'Confidential');
    const read = (token) =>
      organizationWorkspace(pool, { action: 'read', token });
    await assert.rejects(read(current.token), { status: 403 });
    const request = () =>
      requestOrganizationAccess(
        pool,
        current.token,
        'https://example.invalid',
        30,
        'fr-CA'
      );
    await Promise.all([request(), request()]);
    const messages = (
      await pool.query(
        'SELECT id,recipient_email,text_body FROM email_messages'
      )
    ).rows;
    assert.equal(messages.length, 1);
    assert.equal(messages[0].recipient_email, payer);
    const token = new URL(
      messages[0].text_body.split('\n').find((l) => l.startsWith('https://'))
    ).searchParams.get('token');
    await assert.rejects(read(token), { status: 403 });
    await pool.query(
      "UPDATE email_messages SET status='sent',sent_at=NOW() WHERE id=$1",
      [messages[0].id]
    );
    const initial = await read(token);
    assert.equal(initial.dossiers.length, 2);
    assert.ok(initial.dossiers.every((d) => d.organizationId === null));
    const link = (sourceId, confirmed = true) =>
      organizationWorkspace(pool, {
        action: 'link',
        expectedOrganizationId: null,
        token,
        sourceId,
        confirmed
      });
    await assert.rejects(link(other.id), { status: 403 });
    await assert.rejects(link(prior.id, false), { status: 400 });
    const bytes = Buffer.from('synthetic private preview');
    const image = randomUUID();
    const usage = {
      state: 'confirmed',
      channels: ['website'],
      targets: ['openg7'],
      transformations: ['technical'],
      credit: null,
      restrictions: null
    };
    await pool.query(
      `INSERT INTO sponsor_media_assets(id,contribution_id,kind,uploaded_by,original_filename,original_mime_type,original_size_bytes,original_storage_key,processed_size_bytes,processed_storage_key,checksum_sha256,width,height,usage_rights)
 VALUES($1,$2,'logo','sponsor','logo.png','image/png',$3,'private-original',$3,'private-preview',$4,100,100,$5)`,
      [image, prior.id, bytes.length, hash(bytes), usage]
    );
    const list = () => listLibrary(pool, token, prior.id, 3145728);
    assert.deepEqual(await list(), []);
    const [first, replay] = await Promise.all([link(prior.id), link(prior.id)]);
    assert.deepEqual(first, replay);
    const [logo] = await list();
    assert.equal(logo.kind, 'logo');
    assert.ok(!('key' in logo));
    const storage = { readPrivateObject: async () => bytes };
    const retrieve = (version) =>
      readLibraryImage(pool, storage, token, prior.id, 3145728, image, version);
    assert.deepEqual(await retrieve(logo.version), bytes);
    await assert.rejects(retrieve('stale'), { status: 404 });
    await pool.query(
      'UPDATE sponsor_media_assets SET usage_rights=$1 WHERE id=$2',
      [{ ...usage, state: 'withdrawn' }, image]
    );
    assert.deepEqual(await list(), []);
    await assert.rejects(retrieve(logo.version), { status: 404 });
    assert.ok(
      first.dossiers.every(
        (d) =>
          d.organizationId &&
          d.organizationId === first.dossiers[0].organizationId
      )
    );
    assert.equal(first.dossiers.find((d) => d.id === current.id).details, null);
    assert.equal(
      first.dossiers.find((d) => d.id === prior.id).details.companyName,
      'Atelier'
    );
    assert.equal(
      (
        await pool.query(
          "SELECT * FROM admin_audit_log WHERE action='sponsorship.organization_linked'"
        )
      ).rowCount,
      2
    );
    const historical = await seed(pool, payer, 'Ancien dossier');
    await assert.rejects(link(historical.id), { status: 409 });
    const added = await organizationWorkspace(pool, {
      action: 'link',
      token,
      sourceId: historical.id,
      confirmed: true,
      expectedOrganizationId: first.dossiers[0].organizationId
    });
    assert.equal(
      added.dossiers.find((item) => item.id === historical.id).organizationId,
      first.dossiers[0].organizationId
    );
    const second = await seed(pool, payer, 'Other organization');
    await organizationWorkspace(pool, {
      action: 'link',
      expectedOrganizationId: null,
      sourceId: second.id,
      token: await verified(pool, second.id),
      confirmed: true
    });
    await assert.rejects(link(second.id), { status: 409 });
    await pool.query(
      "UPDATE fund_contributions SET email_private='changed@example.invalid' WHERE id=$1",
      [prior.id]
    );
    assert.ok(!(await read(token)).dossiers.some((d) => d.id === prior.id));
    await pool.query(
      "UPDATE sponsorship_access_tokens SET created_at=now()-interval '1 day',expires_at=now()-interval '1 second' WHERE token_hash=$1",
      [hash(token)]
    );
    await assert.rejects(read(token), { status: 403 });
  }
);
