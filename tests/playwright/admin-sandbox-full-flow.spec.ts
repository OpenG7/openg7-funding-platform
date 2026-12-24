import type {
  AdminSponsorshipProgressResponse,
  AdminSponsorshipsResponse,
  PublicationAutomationState,
  PublicationWorkshopState
} from '@openg7/funding-core';

import { completeModeration } from './support/moderation.js';
import { sandboxRead } from './support/sandbox-database.js';
import { expect, test } from './support/test.js';

test('guided sandbox recipe follows the order after one schedule approval for two individual simulations', async ({
  page,
  context
}, info) => {
  test.skip(
    process.env.OPENG7_PREFLIGHT_ACCEPTANCE !== '1',
    'Requires yarn 6 --verify and its explicitly isolated Preflight checkout.'
  );
  test.setTimeout(1200000);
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
    enabled: true,
    canChange: true,
    blockers: []
  });
  await page.goto('/admin/fundraiser/engine-room?engine=preflight');
  await page
    .locator('[data-og7="engine-configuration-node"][data-og7-id="connector"]')
    .click();
  const connectorDialog = page.getByRole('dialog');
  const connectorState = connectorDialog.locator(
    '[data-og7="connector-control-status"]'
  );
  await expect(connectorState).toHaveAttribute('data-state', 'enabled');
  // The isolated Compose profile starts enabled. Exercise both explicit
  // owner decisions before running the simulated preparation.
  for (const expected of ['disabled', 'enabled']) {
    await connectorDialog.locator('[data-og7="connector-toggle"]').click();
    await connectorDialog.locator('[data-og7="connector-confirm"]').click();
    await expect(connectorState).toHaveAttribute('data-state', expected);
  }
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
  const { dossier } = await get<AdminSponsorshipProgressResponse>(
    '/api/admin/sponsorships/progress?sponsorshipId=' + id
  );
  expect(dossier?.contributionId).toBe(id);
  const services = dossier!.commitment!.obligations.filter(
    (item) => item.state !== 'adjusted'
  );
  const social = services.filter((item) => item.channel !== 'website');
  expect(
    social.filter((item) => item.format === 'individual_text')
  ).toHaveLength(2);
  expect(
    social.filter((item) => item.format === 'collective_text')
  ).toHaveLength(2);
  expect(services.length).toBe(social.length + 1);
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
  const adoptCurrent = async (previousId?: string) => {
    const workshop = await get<PublicationWorkshopState>(
      '/api/admin/sponsorships/publication-workshop?contributionId=' + id
    );
    expect(workshop.proposal?.id).not.toBe(previousId);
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
    await expect(panel.locator('[data-og7="workshop-variant"]')).toHaveCount(
      workshop.proposal!.editorialPreparation.variants.length
    );
    await panel.locator('[data-og7="workshop-adopt"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect
      .poll(async () => {
        const data = await get<PublicationWorkshopState>(
          '/api/admin/sponsorships/publication-workshop?contributionId=' + id
        );
        return data.history.some(
          (proposal) =>
            proposal.id === workshop.proposal?.id && !!proposal.adoptedAt
        );
      })
      .toBe(true);
    return workshop;
  };
  let workshop = await adoptCurrent();
  // Adopting changed source text never replaces the native source-content review.
  await expect(state).toHaveAttribute('data-state', 'review', {
    timeout: 30000
  });
  await reviewSource();
  // The connector may prepare a distinct proposal for the revised source.
  // Require its own mock provenance and explicit adoption, never replay the first.
  await expect(state).toHaveAttribute('data-state', /^(adoption|calendar)$/, {
    timeout: 120000
  });
  if ((await state.getAttribute('data-state')) === 'adoption') {
    workshop = await adoptCurrent(workshop.proposal!.id);
    await expect(state).toHaveAttribute(
      'data-state',
      /^(review|calendar|calendar_waiting)$/,
      { timeout: 30000 }
    );
    if ((await state.getAttribute('data-state')) === 'review')
      await reviewSource();
  }
  await expect(state).toHaveAttribute('data-state', 'calendar', {
    timeout: 120000
  });
  const calendar = lab.locator(
    '[data-og7="sandbox-decision"][data-stage="calendar"]'
  );
  await expect(
    calendar.locator('[data-og7="calendar-obligation"]')
  ).toHaveCount(social.length);
  await calendar.locator('[data-og7="calendar-confirm-all"]').click();
  await page.locator('[data-og7="confirm-action"]').click();
  // There is no second decision in Publications. Require both native
  // approvals before waiting for the scheduled mock receipts.
  const individual = async () =>
    (await native()).deliveries.filter(
      (job) =>
        job.publicationFormat === 'individual_text' &&
        job.status !== 'cancelled'
    );
  await expect
    .poll(
      async () =>
        (await individual()).filter(
          (job) =>
            job.mode === 'mock' &&
            ['approved', 'publishing', 'published'].includes(job.status)
        ).length,
      { timeout: 120000 }
    )
    .toBe(2);
  const jobs = await individual();
  expect(jobs).toHaveLength(2);
  await expect(
    lab.locator('[data-og7="sandbox-decision"][data-stage="authorization"]')
  ).toHaveCount(0);
  await page.screenshot({
    path: info.outputPath('calendar-authorized-deliveries.png')
  });
  // The two receipts do not cover either group or the Web presentation.
  await expect(
    lab.locator('[data-og7="simulation-scenario-evidence"]')
  ).toContainText(jobs.length + ' / ' + social.length, { timeout: 900000 });
  await expect(state).not.toHaveAttribute('data-state', 'complete');
  const report = lab.locator('[data-og7="sandbox-order-report"]');
  await expect(report.locator('li')).toHaveCount(services.length);
  await expect(report).toContainText('0 % de prestations livrées');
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
