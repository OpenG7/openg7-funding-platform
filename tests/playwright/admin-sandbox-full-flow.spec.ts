import type {
  AdminSponsorshipsResponse,
  PublicationAutomationState,
  PublicationWorkshopState
} from '@openg7/funding-core';

import { completePublicationModeration } from './support/acceptance-moderation.js';
import { completeModeration } from './support/moderation.js';
import { openSponsorshipModeration } from './support/sponsorship-dossier.js';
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
  await page.getByLabel('Compte de test').selectOption('owner');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page).toHaveURL(/\/admin\/fundraiser\/engine-room$/);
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
  await lab.locator('[data-og7="sandbox-payment-public-consent"]').check();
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

  const reviewSource = async (initial: boolean) => {
    const human = await context.newPage();
    try {
      await human.goto(
        '/admin/fundraiser/sponsors?sponsorshipId=' + id + '&tab=publication'
      );
      if (initial)
        await human.locator('[data-og7="sponsorship-approve"]').click();
      else {
        const controls = await openSponsorshipModeration(human);
        await controls.getByRole('combobox').first().selectOption('N0');
        await controls.locator('[data-og7="moderation-open"]').click();
      }
      await completeModeration(human);
    } finally {
      await human.close();
      await page.bringToFront();
    }
  };
  await reviewSource(true);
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
  const human = await context.newPage();
  try {
    await human.goto(
      '/admin/fundraiser/preflight?view=publication&workshopSponsorshipId=' +
        id +
        '&publicationReturn=' +
        id
    );
    const panel = human.locator('[data-og7="publication-workshop"]');
    await panel.locator('[data-og7="workshop-preview"]').click();
    await expect(panel.locator('[data-og7="workshop-variant"]')).toHaveCount(3);
    await panel.locator('[data-og7="workshop-adopt"]').click();
    await human.locator('[data-og7="confirm-action"]').click();
    await expect
      .poll(async () => {
        const data = await get<PublicationWorkshopState>(
          '/api/admin/sponsorships/publication-workshop?contributionId=' + id
        );
        return data.history.some((proposal) => !!proposal.adoptedAt);
      })
      .toBe(true);
  } finally {
    await human.close();
    await page.bringToFront();
  }
  // Adopting changed source text never replaces the native source-content review.
  await expect(state).toHaveAttribute('data-state', 'review', {
    timeout: 30000
  });
  await reviewSource(false);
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
  for (const job of jobs) {
    const reviewer = await context.newPage();
    try {
      await reviewer.goto(
        '/admin/fundraiser/publications/automation?deliveryId=' + job.id
      );
      const dialog = reviewer.getByRole('dialog', {
        name: 'Publication finale'
      });
      await dialog.getByRole('checkbox', { name: /J’approuve/ }).check();
      await dialog
        .getByRole('button', { name: 'Accepter et programmer' })
        .click();
      await completePublicationModeration(reviewer);
      await expect(dialog).toContainText('Autorisée');
    } finally {
      await reviewer.close();
      await page.bringToFront();
    }
  }
  await expect(state).toHaveAttribute('data-state', 'complete', {
    timeout: 180000
  });
  await expect(flow).toContainText('100 %');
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
