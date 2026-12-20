import type {
  AdminSponsorshipsResponse,
  PublicationAutomationState,
  PublicationWorkshopState
} from '@openg7/funding-core';

import { completeModeration } from './support/moderation.js';
import { sandboxRead } from './support/sandbox-database.js';
import { expect, test } from './support/test.js';

test('guided sandbox recipe: native source review, real Preflight adoption and two human-authorized simulated deliveries', async ({
  page,
  context
}, info) => {
  test.skip(
    process.env.OPENG7_PREFLIGHT_ACCEPTANCE !== '1',
    'Requires yarn 6 --verify and its explicitly isolated Preflight checkout.'
  );
  test.setTimeout(480000);
  await page.addInitScript(() =>
    localStorage.setItem('openg7.language', 'fr-CA')
  );
  await page.goto(
    '/admin/login?returnUrl=' +
      encodeURIComponent('/admin/fundraiser/engine-room')
  );
  await page.locator('[data-og7="identity-sign-in"]').click();
  await page.locator('input[name="subject"][value="owner"]').check();
  await page.getByRole('button', { name: 'Accéder à la raffinerie' }).click();
  await expect(page).toHaveURL(/\/admin\/fundraiser\/engine-room$/);
  const runtime = await page.request.get(
    '/api/admin/engine-room/preflight-runtime'
  );
  expect(runtime.ok(), await runtime.text()).toBe(true);
  expect(await runtime.json()).toMatchObject({
    environment: 'development',
    target: 'preflight',
    state: 'running'
  });
  const connectorBefore = await page.request.get(
    '/api/admin/engine-room/preflight-connector'
  );
  expect(connectorBefore.ok()).toBe(true);
  expect(await connectorBefore.json()).toMatchObject({
    enabled: false,
    canChange: true,
    blockers: []
  });
  await page.goto('/admin/fundraiser/engine-room?engine=preflight');
  await page
    .locator('[data-og7="engine-configuration-node"][data-og7-id="connector"]')
    .click();
  const connectorDialog = page.getByRole('dialog');
  await connectorDialog.locator('[data-og7="connector-toggle"]').click();
  await connectorDialog.locator('[data-og7="connector-confirm"]').click();
  await expect(
    connectorDialog.locator('[data-og7="connector-control-status"]')
  ).toHaveAttribute('data-state', 'enabled');
  await page.goto('/admin/fundraiser/engine-room');
  await page.locator('[data-og7="engine-simulation"]').click();
  const lab = page.locator('[data-og7="simulation-lab"]');
  await lab
    .locator(
      '[data-og7="simulation-resource-option"][data-og7-id="sponsorship_interest"]'
    )
    .check();
  await lab
    .locator('[data-og7="simulation-amount-option"][data-og7-id="15"]')
    .check();
  await lab
    .locator(
      '[data-og7="sandbox-payment-consent-option"][data-og7-id="public"]'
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
  const payment = lab.locator('[data-og7="sandbox-payment-state"]');
  await expect(payment).toHaveAttribute('data-state', 'confirmed');
  const id = (await payment.getAttribute('data-contribution-id'))!;
  const get = async <T>(path: string): Promise<T> => {
    const response = await page.request.get(path);
    expect(response.ok(), await response.text()).toBe(true);
    return response.json();
  };
  const record = async () =>
    (
      await get<AdminSponsorshipsResponse>(
        '/api/admin/sponsorships?search=' + id
      )
    ).items.find((item) => item.id === id)!;
  const native = () =>
    get<PublicationAutomationState>(
      '/api/admin/publication-automation?sponsorshipId=' + id
    );
  const flow = lab.locator('[data-og7="sandbox-full-flow"]');
  await expect(flow.locator('[data-og7="sandbox-flow-accept"]')).toBeVisible();
  await expect(flow.locator('[data-og7="sandbox-flow-start"]')).toBeDisabled();
  await flow.locator('[data-og7="sandbox-flow-accept"]').check();
  await flow.locator('[data-og7="sandbox-flow-start"]').click();
  const state = flow.locator('[data-og7="sandbox-flow-state"]');
  await expect(state).toHaveAttribute('data-state', 'review', {
    timeout: 30000
  });
  expect((await record()).sponsor_review_status).toBe('pending_review');
  expect((await native()).deliveries).toEqual([]);
  await page.screenshot({
    path: info.outputPath('source-review-required.png')
  });

  const reviewSource = async () => {
    await lab.locator('[data-og7="sandbox-source-review"]').click();
    await completeModeration(page);
    expect(context.pages()).toHaveLength(1);
    await expect(page).toHaveURL(/\/admin\/fundraiser\/engine-room(?:[?#]|$)/);
  };
  await reviewSource();
  await expect(state).toHaveAttribute('data-state', 'adoption', {
    timeout: 120000
  });
  const workshop = await get<PublicationWorkshopState>(
    '/api/admin/sponsorships/publication-workshop?contributionId=' + id
  );
  expect(workshop.proposal?.provenance).toMatchObject({
    provider: 'mock',
    simulated: true
  });
  expect(workshop.proposal?.adoptedAt).toBeNull();
  expect(workshop.proposal?.editorialPreparation.publicationAuthorized).toBe(
    false
  );
  expect((await native()).deliveries).toEqual([]);
  const panel = lab.locator('[data-og7="publication-workshop"]');
  await expect(panel.locator('[data-og7="workshop-variant"]')).toHaveCount(3);
  await panel.locator('[data-og7="workshop-adopt"]').click();
  await page.locator('[data-og7="confirm-action"]').click();
  await expect
    .poll(async () => {
      const data = await get<PublicationWorkshopState>(
        '/api/admin/sponsorships/publication-workshop?contributionId=' + id
      );
      return data.history.some((proposal) => !!proposal.adoptedAt);
    })
    .toBe(true);
  // Adopting changed source text never replaces the native source-content review.
  await expect(state).toHaveAttribute('data-state', 'review', {
    timeout: 30000
  });
  await reviewSource();
  await expect(state).toHaveAttribute('data-state', 'authorization', {
    timeout: 120000
  });
  const jobs = (await native()).deliveries.filter(
    (job) =>
      job.publicationFormat === 'individual_text' && job.status !== 'cancelled'
  );
  expect(jobs).toHaveLength(2);
  expect(
    jobs.every(
      (job) =>
        job.mode === 'mock' &&
        job.status === 'draft' &&
        job.attempts === 0 &&
        job.externalPostId === null
    )
  ).toBe(true);
  await page.screenshot({
    path: info.outputPath('delivery-authorizations-required.png')
  });
  const remaining = new Set(jobs.map((job) => job.id));
  while (remaining.size) {
    const preview = lab.locator('[data-og7="sandbox-delivery-preview"]');
    // The guide chooses the next delivery; the API list does not promise that order.
    await expect
      .poll(async () =>
        remaining.has((await preview.getAttribute('data-delivery-id')) ?? '')
      )
      .toBe(true);
    const previewId = await preview.getAttribute('data-delivery-id');
    const job = jobs.find((job) => job.id === previewId)!;
    await expect(preview).toHaveAttribute('data-delivery-id', job.id);
    await lab.locator('[data-og7="sandbox-delivery-accept"]').check();
    await lab.locator('[data-og7="sandbox-delivery-approve"]').click();
    await completeModeration(page);
    await expect
      .poll(
        async () =>
          (await native()).deliveries.find((item) => item.id === job.id)?.status
      )
      .toMatch(/approved|publishing|published/);
    expect(context.pages()).toHaveLength(1);
    remaining.delete(job.id);
  }
  await expect(state).toHaveAttribute('data-state', 'complete', {
    timeout: 180000
  });
  await expect(flow).toContainText('100 %');
  await expect(
    lab.locator('[data-og7="simulation-scenario-evidence"]')
  ).toContainText('2 / 2');
  const delivered = (await native()).deliveries.filter((job) =>
    jobs.some((expected) => expected.id === job.id)
  );
  expect(
    delivered.every(
      (job) =>
        job.mode === 'mock' &&
        job.status === 'published' &&
        !!job.externalPostId &&
        job.attempts === 1
    )
  ).toBe(true);
  expect(
    await sandboxRead(
      "SELECT count(*)::integer AS count FROM sponsorship_obligations WHERE contribution_id=$1 AND channel<>'website' AND state='fulfilled'",
      [id]
    )
  ).toEqual([{ count: 0 }]);
  await page.screenshot({
    path: info.outputPath('two-simulated-receipts-confirmed.png')
  });
  await info.attach('guided-flow-proof', {
    body: JSON.stringify({
      contributionId: id,
      proposalId: workshop.proposal?.id,
      deliveries: delivered.map(({ id, feedId, mode, externalPostId }) => ({
        id,
        feedId,
        mode,
        externalPostId
      }))
    }),
    contentType: 'application/json'
  });
});
