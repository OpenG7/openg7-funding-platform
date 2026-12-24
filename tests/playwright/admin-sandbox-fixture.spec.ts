import { randomUUID } from 'node:crypto';

import sharp from 'sharp';
import type {
  AdminSponsorshipRecord,
  SandboxFixtureReceipt,
  SandboxFixtureRequest,
  SponsorMediaAsset
} from '@openg7/funding-core';

import { test, expect } from './support/test.js';
import { sandboxRead } from './support/sandbox-database.js';

test('sandbox fixture preserves human fields and media, reconciles a lost response and never approves content', async ({
  page
}, info) => {
  test.skip(
    process.env.OPENG7_PREFLIGHT_ACCEPTANCE !== '1',
    'Requires the owned Preflight sandbox.'
  );
  test.setTimeout(180000);
  const origin = process.env.PLAYWRIGHT_BASE_URL!;
  await page.goto(
    '/admin/login?returnUrl=' +
      encodeURIComponent('/admin/fundraiser/engine-room')
  );
  await page.locator('[data-og7="identity-sign-in"]').click();
  await page.locator('input[name="subject"][value="owner"]').check();
  await page.getByRole('button', { name: 'Accéder à la raffinerie' }).click();
  await expect(page).toHaveURL(/\/admin\/fundraiser\/engine-room$/);
  await page.locator('[data-og7="engine-simulation"]').click();
  const record = async (id: string): Promise<AdminSponsorshipRecord> => {
    const result = await page.request.get(
      '/api/admin/sponsorships?search=' + id
    );
    expect(result.ok(), await result.text()).toBe(true);
    return (await result.json()).items.find(
      (row: AdminSponsorshipRecord) => row.id === id
    );
  };
  const media = async (id: string): Promise<SponsorMediaAsset[]> => {
    const result = await page.request.get(
      '/api/admin/sponsorships/media?contributionId=' + id
    );
    expect(result.ok(), await result.text()).toBe(true);
    return (await result.json()).assets;
  };
  const create = async () => {
    await page
      .locator(
        '[data-og7="simulation-resource-option"][data-og7-id="sponsorship_interest"]'
      )
      .check();
    await page
      .locator('[data-og7="simulation-amount-option"][data-og7-id="10"]')
      .check();
    await page
      .locator(
        '[data-og7="simulation-configuration"] [data-og7="sandbox-payment-consent-option"][data-og7-id="private"]'
      )
      .check();
    await page
      .locator(
        '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-accept"]'
      )
      .check();
    await page
      .locator(
        '[data-og7="simulation-launch-panel"] [data-og7="sandbox-payment-create"]'
      )
      .click();
    const payment = page.locator(
      '[data-og7="simulation-tracker"] [data-og7="sandbox-payment-state"]'
    );
    await expect(payment).toHaveAttribute('data-state', 'confirmed');
    return (await payment.getAttribute('data-contribution-id'))!;
  };
  const id = await create();
  await page.keyboard.press('Escape');
  const before = await record(id);
  const correction = await page.request.post(
    '/api/admin/sponsorships/details',
    {
      headers: { Origin: origin },
      data: {
        contributionId: id,
        expectedVersion: before.version,
        requestId: randomUUID(),
        confirmed: true,
        reason: 'organization_update',
        companyName: 'Human company preserved',
        publicName: 'Human public name preserved',
        contactName: '',
        contactEmail: '',
        websiteUrl: 'https://human.example.test'
      }
    }
  );
  expect(correction.ok(), await correction.text()).toBe(true);
  await page.locator('[data-og7="engine-simulation"]').click();
  await page.locator('[data-og7="profile-method-demo"]').check();
  const fixture = page.locator('[data-og7="sandbox-fixture"]');
  const state = fixture.locator('[data-og7="sandbox-fixture-state"]');
  await expect(state).toHaveAttribute('data-state', 'ready');
  await expect(
    fixture.locator('[data-og7="sandbox-fixture-fill"]')
  ).toBeDisabled();
  let committed: SandboxFixtureReceipt | null = null;
  let command: SandboxFixtureRequest | null = null;
  let writes = 0;
  page.on('request', (request) => {
    if (
      new URL(request.url()).pathname ===
        '/api/admin/engine-room/sandbox-fixture' &&
      request.method() === 'POST'
    )
      writes++;
  });
  // Lose the HTTP reply after the real server has committed the bounded command.
  await page.route(
    '**/api/admin/engine-room/sandbox-fixture',
    async (route) => {
      command = route.request().postDataJSON();
      const response = await route.fetch();
      expect(response.ok(), await response.text()).toBe(true);
      committed = await response.json();
      await route.abort('failed');
    }
  );
  await fixture.locator('[data-og7="sandbox-fixture-accept"]').check();
  await fixture.locator('[data-og7="sandbox-fixture-fill"]').click();
  await expect(state).toHaveAttribute('data-state', 'unknown');
  expect(committed!.status).toBe('complete');
  expect(committed!.assets).toHaveLength(3);
  await fixture.locator('[data-og7="sandbox-fixture-refresh"]').click();
  await expect(state).toHaveAttribute('data-state', 'complete');
  expect(writes).toBe(1);
  await page.unroute('**/api/admin/engine-room/sandbox-fixture');
  const after = await record(id);
  expect(after.sponsor_company_name).toBe('Human company preserved');
  expect(after.sponsor_website_url).toBe('https://human.example.test');
  expect(after.public_name).toBe('Human public name preserved');
  expect(after.public_display_consent).toBe(false);
  expect(after.sponsor_message).toContain('fictif');
  expect(after.sponsor_public_summary).toContain('démonstration');
  expect(after.sponsor_contact_email).toMatch(/@simulation\.example\.test$/);
  expect(after.sponsor_details_admin_completed_at).toBeTruthy();
  expect(after.sponsor_logo_url).toBeNull();
  const assets = await media(id);
  expect(assets).toHaveLength(3);
  for (const asset of assets) {
    expect(asset.publicUrl).toBeNull();
    expect(asset.reviewStatus).toBe('pending_review');
    expect(asset.usage?.state).toBe('confirmed');
    expect(asset.usage?.credit).toContain('illustration synthétique');
  }
  // Identical request, including after a version change, returns its receipt without adding assets.
  const replay = await page.request.post(
    '/api/admin/engine-room/sandbox-fixture',
    { headers: { Origin: origin }, data: command }
  );
  expect(replay.ok(), await replay.text()).toBe(true);
  expect(await replay.json()).toEqual(committed);
  expect((await media(id)).map((asset) => asset.id).sort()).toEqual(
    assets.map((asset) => asset.id).sort()
  );
  expect(
    await sandboxRead(
      'SELECT count(*)::integer AS count FROM publication_deliveries WHERE source_snapshot @> $1::jsonb',
      [JSON.stringify([{ contribution_id: id }])]
    )
  ).toEqual([{ count: 0 }]);
  // Reconciliation closes the form once the confirmed profile is complete.
  const profile = page.locator('[data-og7="profile-step"]');
  await expect(profile).toHaveAttribute('data-profile-state', 'complete');
  await profile.screenshot({ path: info.outputPath('fixture-receipt.png') });
  // A separate scenario with user-supplied media must preserve their IDs and bytes.
  await page
    .locator('[data-og7="simulation-footer"] [data-og7="sandbox-payment-new"]')
    .click();
  const other = await create();
  const image = await sharp({
    create: { width: 700, height: 500, channels: 3, background: '#397080' }
  })
    .png()
    .toBuffer();
  for (const kind of ['logo', 'supporting_image']) {
    const response = await page.request.post(
      '/api/admin/sponsorships/media/upload',
      {
        headers: { Origin: origin },
        multipart: {
          contributionId: other,
          requestId: randomUUID(),
          kind,
          media: {
            name:
              kind === 'supporting_image'
                ? 'sandbox-demo-photo-1.png'
                : 'human-logo.png',
            mimeType: 'image/png',
            buffer: image
          }
        }
      }
    );
    expect(response.ok(), await response.text()).toBe(true);
  }
  const original = await media(other);
  expect(
    original.every((asset) => asset.usage?.state === 'needs_confirmation')
  ).toBe(true);
  const observation = await page.request.get(
    '/api/admin/engine-room/sandbox-fixture?contributionId=' + other
  );
  const version = (await observation.json()).version;
  const prepared = await page.request.post(
    '/api/admin/engine-room/sandbox-fixture',
    {
      headers: { Origin: origin },
      data: {
        contributionId: other,
        requestId: randomUUID(),
        expectedVersion: version,
        confirmation: other
      }
    }
  );
  expect(prepared.ok(), await prepared.text()).toBe(true);
  const result = await prepared.json();
  expect(result.status).toBe('complete');
  expect(result.assets).toHaveLength(0);
  expect(result.skipped).toBe(3);
  expect(await media(other)).toEqual(original);
});
