import type {
  CalendarAiConfirmRequest,
  CalendarAiJobView,
  CalendarAiReplanRequest,
  PublicationWorkshopState
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import {
  engineRoomFixture,
  engineSponsorId,
  engineDeliveryId
} from './support/engine-room.js';

export function registerPublicationChainTests() {
  test('Publication chain groups four slots by local day without merging simultaneous services', async ({
    page
  }, info) => {
    const fixture = await engineRoomFixture(page, 'cookie');
    await page.addInitScript(() =>
      localStorage.setItem('openg7.language', 'fr-CA')
    );
    await page.route('**/api/admin/auth/current', (route) =>
      route.fulfill({
        json: {
          id: 'synthetic-owner',
          role: 'owner',
          expiresAt: '2099-01-01T00:00:00Z'
        }
      })
    );
    const ids = [
      engineSponsorId,
      engineDeliveryId,
      '10101010-1111-4111-8111-222222222222',
      '10101010-1111-4111-8111-333333333333'
    ];
    const job: CalendarAiJobView = {
      id: engineDeliveryId,
      contributionId: engineSponsorId,
      state: 'review_ready',
      requiresConfirmation: true,
      obligationIds: ids,
      planDigest: 'b'.repeat(64),
      simulated: true,
      errorCode: null,
      slots: ids.map((obligationId, index) => ({
        id: 'option-' + index,
        obligationId,
        feedId: index < 2 ? 'openg7:facebook' : 'openg7:linkedin',
        startsAt:
          index % 2 ? '2030-12-20T01:25:00.000Z' : '2030-12-20T01:31:00.000Z',
        timezone: 'America/Toronto',
        reason: 'Synthetic option'
      }))
    };
    await page.route(
      '**/api/admin/sponsorships/publication-workshop**',
      (route) =>
        route.fulfill({
          json: {
            contributionId: engineSponsorId,
            enabled: true,
            canPrepare: false,
            canAdopt: false,
            sourceVersion: 1,
            sourceSnapshotDigest: 'synthetic',
            mission: null,
            proposal: null,
            history: [],
            calendarAi: { available: true, partial: false, jobs: [job] }
          } satisfies PublicationWorkshopState
        })
    );
    await page.goto(
      '/admin/fundraiser/engine-room?engine=calendar&sponsorshipId=' +
        engineSponsorId
    );
    const approve = page.locator('[data-og7="calendar-confirm-all"]');
    await approve.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Réserver 4 créneaux' });
    await expect(
      dialog.getByRole('button', { name: 'Réserver', exact: true })
    ).toBeVisible();
    await expect(dialog).toContainText(
      'La réservation n’autorise aucune diffusion.'
    );
    const day = dialog.locator('[data-og7="confirmation-day"]');
    await expect(day).toHaveCount(1);
    await expect(day).toContainText('19 déc. 2030');
    await expect(day).toContainText('America/Toronto');
    const entries = dialog.getByRole('listitem');
    await expect(entries).toHaveCount(4);
    for (const [position, index] of [1, 3, 0, 2].entries()) {
      const row = entries.nth(position);
      await expect(row).toContainText('Prestation ' + (index + 1));
      await expect(row).toContainText(index < 2 ? 'Facebook' : 'LinkedIn');
      await expect(row).toContainText('OpenG7');
      await expect(row.locator('time')).toHaveAttribute(
        'datetime',
        job.slots[index].startsAt
      );
      await expect(row.locator('time')).toHaveText(
        index % 2 ? '20 h 25' : '20 h 31'
      );
    }
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(
        await dialog.evaluate((el) =>
          [el, ...el.querySelectorAll('li,li *,footer')].every(
            (item) => item.scrollWidth <= item.clientWidth + 1
          )
        )
      ).toBe(true);
      await dialog.screenshot({
        path: info.outputPath('schedule-' + width + '.png')
      });
    }
    await page.keyboard.press('Escape');
    await expect(approve).toBeFocused();
    expect(fixture.writes).toHaveLength(0);
  });

  test('Publication chain keeps three dated cards stable through a queued replan, a refusal and confirmation', async ({
    page
  }, info) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await engineRoomFixture(page, 'cookie');
    await page.addInitScript(() =>
      localStorage.setItem('openg7.language', 'fr-CA')
    );
    await page.route('**/api/admin/auth/current', (route) =>
      route.fulfill({
        json: {
          id: 'synthetic-owner',
          role: 'owner',
          expiresAt: '2099-01-01T00:00:00Z'
        }
      })
    );
    const ids = [
      engineSponsorId,
      engineDeliveryId,
      '10101010-1111-4111-8111-222222222222'
    ];
    let queued = false,
      replaced = false,
      reserved = false,
      refused = true;
    const remaining: CalendarAiConfirmRequest[] = [];
    let release!: () => void;
    const finish = new Promise<void>((done) => {
      release = done;
    });
    const state = (): PublicationWorkshopState => ({
      contributionId: engineSponsorId,
      enabled: true,
      canPrepare: false,
      canAdopt: false,
      sourceVersion: 1,
      sourceSnapshotDigest: 'synthetic',
      mission: null,
      proposal: null,
      history: [],
      calendarAi: {
        available: true,
        partial: false,
        jobs: [
          {
            id: engineDeliveryId,
            contributionId: engineSponsorId,
            state: queued ? 'processing' : 'review_ready',
            simulated: false,
            provider: 'cohere',
            errorCode: null,
            requiresConfirmation: true,
            planDigest: queued ? null : (replaced ? 'b' : 'a').repeat(64),
            obligationIds: reserved ? [...ids].reverse() : ids,
            ...(queued ? { replanObligationId: ids[2] } : {}),
            slots: queued
              ? []
              : ids.map((obligationId, index) => {
                  const day = [29, 24, replaced ? 31 : 22][index];
                  const startsAt = '2026-12-' + day + 'T15:00:00.000Z';
                  return {
                    obligationId,
                    id: 'slot-' + day,
                    startsAt,
                    timezone: 'America/Toronto',
                    feedId: index === 2 ? 'openg7:linkedin' : 'openg7:facebook',
                    canReplan: true,
                    publicationFormat:
                      index === 1 ? 'individual_text' : 'collective_text',
                    reason: 'Synthetic private explanation',
                    selectionContext: index === 0 ? 'earliest' : 'only',
                    reservation:
                      reserved && index === 1
                        ? {
                            startsAt,
                            slotId: engineSponsorId,
                            batchId: engineDeliveryId,
                            confirmedAt: '2026-12-01T15:00:00Z'
                          }
                        : null
                  };
                })
          }
        ]
      }
    });
    await page.route(
      '**/api/admin/sponsorships/publication-workshop**',
      async (route) => {
        if (route.request().method() === 'GET') {
          if (queued) {
            await finish;
            queued = false;
            replaced = true;
          }
        } else if (route.request().url().endsWith('/replan')) {
          expect(route.request().postDataJSON().obligationId).toBe(ids[2]);
          queued = true;
        } else if (reserved) {
          remaining.push(route.request().postDataJSON());
          return route.abort('failed');
        } else {
          expect(route.request().postDataJSON().obligationId).toBe(ids[1]);
          if (refused) {
            refused = false;
            return route.fulfill({
              status: 409,
              json: { code: 'CALENDAR_DATE_EXPIRED' }
            });
          }
          reserved = true;
        }
        return route.fulfill({ json: state() });
      }
    );
    await page.goto(
      '/admin/fundraiser/engine-room?engine=calendar&sponsorshipId=' +
        engineSponsorId
    );
    const chain = page.locator('[data-og7="publication-chain"]');
    const cards = chain.locator('[data-og7="calendar-obligation"]');
    const progress = chain.locator('[data-og7="calendar-progress"]');
    const order = () =>
      cards.evaluateAll((nodes) =>
        nodes.map((el) => el.getAttribute('data-og7-id'))
      );
    await expect(cards).toHaveCount(3);
    expect(await order()).toEqual([...ids].reverse());
    await expect(progress).toContainText('0 / 3');
    await expect(cards.first().locator('time')).toContainText('22 déc. 2026');
    await expect(cards.first().locator('time')).toContainText(/10\s*h\s*00/);
    await expect(
      cards
        .first()
        .getByRole('button', { name: /Autre créneau.*LinkedIn.*OpenG7/ })
    ).toBeEnabled();
    expect(await chain.innerText()).not.toMatch(
      /openg7:|Synthetic private|Proposition Calendrier AI/
    );
    await chain.scrollIntoViewIfNeeded();
    for (const card of await cards.all())
      await expect(card).toBeInViewport({ ratio: 1 });
    const actions = cards.first().getByRole('button');
    expect(
      await actions.evaluateAll(
        (nodes) =>
          nodes[0].getBoundingClientRect().top ===
          nodes[1].getBoundingClientRect().top
      )
    ).toBe(true);
    await chain.screenshot({ path: info.outputPath('three-cards.png') });
    const replan = cards.first().locator('[data-og7="calendar-replan"]');
    await replan.press('Enter');
    await page.locator('[data-og7="confirm-action"]').click();
    try {
      await expect(cards.first()).toHaveAttribute('data-state', 'replanning');
      await expect(replan).toBeDisabled();
      await expect(chain.locator('article[aria-busy=true]')).toHaveCount(1);
      await expect(cards.locator('time')).toHaveCount(3);
      await expect(
        cards.nth(1).locator('[data-og7="calendar-confirm"]')
      ).toBeDisabled();
      await expect(cards.nth(1)).not.toContainText('Mode IA non observé');
      await expect(progress).toContainText('0 / 3');
    } finally {
      release();
    }
    await expect(cards.first().locator('time')).toHaveAttribute(
      'datetime',
      '2026-12-31T15:00:00.000Z'
    );
    expect(await order()).toEqual([...ids].reverse());
    const confirm = cards.nth(1).locator('[data-og7="calendar-confirm"]');
    await confirm.click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(cards.nth(1).getByRole('alert')).toBeVisible();
    await expect(chain.getByRole('alert')).toHaveCount(1);
    await expect(replan).toBeEnabled();
    await confirm.press('Enter');
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(progress).toContainText('1 / 3');
    await expect(
      cards.nth(1).getByText('Créneau confirmé', { exact: true })
    ).toBeVisible();
    await expect(cards.nth(1).getByRole('button')).toHaveCount(0);
    expect(await order()).toEqual([...ids].reverse());
    await page.setViewportSize({ width: 390, height: 844 });
    await expect
      .poll(() => chain.evaluate((el) => el.scrollWidth <= el.clientWidth))
      .toBe(true);
    await chain.screenshot({ path: info.outputPath('three-cards-mobile.png') });
    const approve = chain.getByRole('button', { name: 'Tout approuver' });
    await approve.click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      cards.first().locator('[data-og7="calendar-reconcile"]')
    ).toBeVisible();
    await expect(approve).toBeDisabled();
    await expect(progress).toContainText('1 / 3');
    expect(remaining.map((request) => request.obligationId)).toEqual([ids[2]]);
  });
  for (const locale of ['fr-CA', 'en']) {
    test(`Publication chain explains blocked obligations and exposes diagnostics on demand in ${locale}`, async ({
      page
    }) => {
      await engineRoomFixture(page, 'cookie');
      await page.route('**/api/admin/auth/current', (route) =>
        route.fulfill({
          json: {
            id: 'synthetic-reader',
            role: 'reader',
            expiresAt: '2099-01-01T00:00:00Z'
          }
        })
      );
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        locale
      );
      const errors = ['preflight_scope_mismatch', 'calendar_unavailable'];
      const ids = [engineSponsorId, engineDeliveryId];
      let pending = true;
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.route(
        '**/api/admin/sponsorships/publication-workshop**',
        (route) =>
          route.fulfill({
            json: {
              contributionId: engineSponsorId,
              enabled: true,
              canPrepare: false,
              canAdopt: false,
              sourceVersion: null,
              sourceSnapshotDigest: null,
              mission: null,
              proposal: null,
              history: [],
              calendarAi: {
                available: true,
                partial: false,
                jobs: errors.map((errorCode, i) => ({
                  id: ids[i],
                  contributionId: engineSponsorId,
                  obligationIds: [ids[i]],
                  state: pending
                    ? i === 0
                      ? 'queued'
                      : 'processing'
                    : 'blocked',
                  errorCode: pending ? null : errorCode,
                  simulated: true,
                  slots: []
                }))
              }
            } satisfies PublicationWorkshopState
          })
      );
      await page.goto(
        '/admin/fundraiser/engine-room?engine=calendar&sponsorshipId=' +
          engineSponsorId
      );
      const french = locale === 'fr-CA';
      const statuses = page
        .locator('[data-og7="calendar-obligation"]')
        .getByRole('status');
      await expect(statuses).toHaveText(
        french
          ? ['En attente du Calendrier AI', 'Calendrier AI en cours']
          : ['Waiting for Calendar AI', 'Calendar AI processing']
      );
      const indicators = () =>
        statuses.evaluateAll((elements) =>
          elements.map((element) => {
            const style = getComputedStyle(element, '::before');
            return {
              visible: style.content !== 'none',
              animated: style.animationName !== 'none'
            };
          })
        );
      await expect
        .poll(indicators)
        .toEqual(Array(2).fill({ visible: true, animated: true }));
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect
        .poll(indicators)
        .toEqual(Array(2).fill({ visible: true, animated: false }));
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      pending = false;
      await page.locator('[data-og7="calendar-refresh"]').click();
      await expect
        .poll(indicators)
        .toEqual(Array(2).fill({ visible: false, animated: false }));
      const messages = french
        ? [
            'Le périmètre de la réponse Preflight',
            'Le calendrier n’a pas pu proposer de créneau'
          ]
        : [
            'The Preflight response scope',
            'The calendar could not propose a slot'
          ];
      for (const [i, id] of ids.entries()) {
        const row = page.locator(
          `[data-og7="calendar-obligation"][data-og7-id="${id}"]`
        );
        await expect(row.locator('strong')).toHaveText(
          (french ? 'Prestation ' : 'Publication obligation ') + (i + 1)
        );
        await expect(row.getByText(messages[i])).toBeVisible();
        const code = row.getByText(errors[i], { exact: true });
        await expect(code).toBeHidden();
        await row.locator('summary').press('Enter');
        await expect(code).toBeVisible();
        await expect(row.getByText(id, { exact: true })).toBeVisible();
      }
      errors[0] = 'CALENDAR_PROVIDER_RESPONSE_INCOMPLETE';
      errors[1] = 'CALENDAR_PROVIDER_OUTPUT_LIMIT';
      await page.locator('[data-og7="calendar-refresh"]').click();
      await expect(
        page.getByText(
          french ? 'une réponse incomplète' : 'an incomplete response'
        )
      ).toBeVisible();
      await expect(
        page.getByText(french ? 'la limite de jetons' : 'its token limit')
      ).toBeVisible();
      errors[0] = 'CALENDAR_PROVIDER_HTTP_400';
      errors[1] = 'CALENDAR_PROVIDER_HTTP_ERROR';
      await page.locator('[data-og7="calendar-refresh"]').click();
      await expect(
        page.getByText(
          french
            ? 'a rejeté la demande de calendrier'
            : 'rejected the calendar request'
        )
      ).toBeVisible();
      await expect(
        page.getByText(french ? 'une erreur HTTP' : 'an HTTP error')
      ).toBeVisible();
      await page.goto(
        '/admin/fundraiser/publications/calendar?sponsorshipId=' +
          engineSponsorId +
          '&obligationId=' +
          ids[1]
      );
      const scoped = page.locator('[data-og7="calendar-obligation"]');
      await expect(scoped).toHaveCount(1);
      await expect(scoped).toHaveAttribute('data-og7-id', ids[1]);
      await expect(scoped.locator('strong')).toHaveText(
        french ? 'Prestation 2' : 'Publication obligation 2'
      );
    });
  }
  for (const locale of ['fr-CA', 'en'])
    for (const width of [390, 1440])
      test(`Publication chain confirms exact dates and reconciles a lost response in ${locale} at ${width}`, async ({
        page
      }, info) => {
        await page.setViewportSize({ width, height: 1000 });
        const fixture = await engineRoomFixture(page, 'cookie');
        await page.addInitScript(
          (language) => localStorage.setItem('openg7.language', language),
          locale
        );
        let reader = true;
        await page.route('**/api/admin/auth/current', (route) =>
          route.fulfill({
            json: {
              id: 'synthetic-owner',
              role: reader ? 'reader' : 'owner',
              expiresAt: '2099-01-01T00:00:00Z'
            }
          })
        );
        const job: CalendarAiJobView = {
          id: engineDeliveryId,
          contributionId: engineSponsorId,
          state: 'review_ready',
          requiresConfirmation: true,
          obligationIds: [engineSponsorId],
          planDigest: 'a'.repeat(64),
          simulated: true,
          errorCode: null,
          slots: [
            {
              id: 'allowed-date',
              obligationId: engineSponsorId,
              publicationFormat: 'individual_text',
              feedId: 'openg7:facebook',
              startsAt: '2030-03-10T22:00:00.000Z',
              timezone: 'America/Toronto',
              reason: 'Synthetic permitted date'
            },
            {
              id: 'obsolete-collective',
              obligationId: engineDeliveryId,
              feedId: 'openg7:facebook',
              startsAt: '2030-03-11T22:00:00.000Z',
              timezone: 'America/Toronto',
              reason: 'Synthetic changed sibling',
              publicationFormat: 'collective_text',
              obsolete: true
            }
          ]
        };
        let reserved = false;
        const requests: CalendarAiConfirmRequest[] = [];
        const state = () => ({
          contributionId: engineSponsorId,
          enabled: true,
          canPrepare: false,
          canAdopt: false,
          sourceVersion: 1,
          sourceSnapshotDigest: 'synthetic',
          mission: null,
          proposal: null,
          history: [],
          calendarAi: {
            available: true,
            partial: false,
            jobs: [
              {
                ...job,
                slots: job.slots.map((s) => ({
                  ...s,
                  ...(reserved
                    ? {
                        reservation: {
                          provenance: { provider: 'cohere', simulated: false },
                          slotId: engineDeliveryId,
                          batchId: engineDeliveryId,
                          startsAt: s.startsAt,
                          confirmedAt: '2026-12-13T18:00:00Z'
                        }
                      }
                    : {})
                }))
              }
            ]
          }
        });
        await page.route(
          '**/api/admin/sponsorships/publication-workshop**',
          async (route) => {
            if (route.request().method() === 'GET') {
              expect(
                new URL(route.request().url()).searchParams.get(
                  'contributionId'
                )
              ).toBe(engineSponsorId);
              return route.fulfill({ json: state() });
            }
            expect(new URL(route.request().url()).pathname).toBe(
              '/api/admin/sponsorships/publication-workshop/calendar/confirm'
            );
            const input = route
              .request()
              .postDataJSON() as CalendarAiConfirmRequest;
            requests.push(input);
            expect(input).toMatchObject({
              contributionId: engineSponsorId,
              jobId: engineDeliveryId,
              obligationId: engineSponsorId,
              optionId: 'allowed-date',
              planDigest: job.planDigest,
              confirmed: true
            });
            reserved = true;
            if (requests.length === 1) return route.abort('failed');
            expect(input).toEqual(requests[0]);
            return route.fulfill({ json: state() });
          }
        );
        await page.goto(
          '/admin/fundraiser/engine-room?engine=calendar&sponsorshipId=' +
            engineSponsorId
        );
        const chain = page.locator('[data-og7="publication-chain"]');
        await expect(chain).toBeVisible();
        await expect(chain.locator('ol li strong')).toHaveText([
          '1 · Preflight',
          '2 · Calendrier AI',
          locale === 'en' ? '3 · Individual posts' : '3 · Individuelles',
          locale === 'en' ? '4 · Groups' : '4 · Regroupements'
        ]);
        expect(fixture.writes).toHaveLength(0);
        await expect(
          chain.locator('[data-og7="calendar-obligation"]')
        ).toHaveCount(2);
        await expect(
          chain.locator('[data-og7="calendar-confirm"]')
        ).toHaveCount(0);
        await expect(
          chain.locator('[data-og7="calendar-confirm-all"]')
        ).toHaveCount(0);
        reader = false;
        await page.reload();
        await chain.locator('[data-og7="calendar-confirm"]').focus();
        await page.keyboard.press('Enter');
        expect(requests).toHaveLength(0);
        await page.locator('[data-og7="confirm-action"]').click();
        await expect(
          chain.locator('[data-og7="calendar-reconcile"]')
        ).toBeVisible();
        await chain.locator('[data-og7="calendar-reconcile"]').click();
        await expect(
          chain.locator('[data-og7="calendar-confirm"]')
        ).toHaveCount(0);
        await expect(
          chain.locator('[data-og7-id="' + engineSponsorId + '"] time')
        ).toHaveAttribute('datetime', '2030-03-10T22:00:00.000Z');
        await expect(
          chain.locator('[data-og7-id="' + engineSponsorId + '"] small')
        ).toHaveText(
          locale === 'fr-CA'
            ? 'Proposition Calendrier AI'
            : 'Calendar AI proposal'
        );
        expect(requests).toHaveLength(2);
        expect(
          fixture.writes.every((w) =>
            w.endsWith('/publication-workshop/calendar/confirm')
          )
        ).toBe(true);
        expect(
          await chain.evaluate((el) => el.scrollWidth <= el.clientWidth)
        ).toBe(true);
        await chain.screenshot({
          path: info.outputPath(`publication-chain-${locale}-${width}.png`)
        });
      });

  for (const locale of ['fr-CA', 'en'])
    for (const width of [390, 1440])
      test(`Publication chain replans expired slots then approves both visible slots in ${locale} at ${width}px`, async ({
        page
      }, info) => {
        const expiresOnPage = width === 1440;
        if (expiresOnPage)
          await page.clock.install({ time: new Date('2030-03-10T21:58:00Z') });
        await page.setViewportSize({ width, height: 1000 });
        await engineRoomFixture(page, 'cookie');
        await page.addInitScript(
          (language) => localStorage.setItem('openg7.language', language),
          locale
        );
        await page.route('**/api/admin/auth/current', (route) =>
          route.fulfill({
            json: {
              id: 'synthetic-owner',
              role: 'owner',
              expiresAt: '2099-01-01T00:00:00Z'
            }
          })
        );
        const job: CalendarAiJobView = {
          id: engineDeliveryId,
          contributionId: engineSponsorId,
          state: 'review_ready',
          requiresConfirmation: true,
          obligationIds: [engineSponsorId, engineDeliveryId],
          planDigest: 'b'.repeat(64),
          simulated: true,
          errorCode: null,
          slots: [
            {
              id: 'facebook-option',
              obligationId: engineSponsorId,
              feedId: 'openg7:facebook',
              startsAt: '2030-03-10T22:00:00.000Z',
              timezone: 'America/Toronto',
              reason: 'Initial Facebook option',
              expired: !expiresOnPage,
              canReplan: true
            },
            {
              id: 'linkedin-option',
              obligationId: engineDeliveryId,
              feedId: 'openg7:linkedin',
              startsAt: expiresOnPage
                ? '2030-03-10T22:00:00.000Z'
                : '2030-03-11T22:00:00.000Z',
              expired: false,
              timezone: 'America/Toronto',
              reason: 'Initial LinkedIn option',
              canReplan: true
            }
          ]
        };
        let replanned = false;
        const requests: CalendarAiReplanRequest[] = [];
        const confirmations: CalendarAiConfirmRequest[] = [];
        const state = () => ({
          contributionId: engineSponsorId,
          enabled: true,
          canPrepare: false,
          canAdopt: false,
          sourceVersion: 1,
          sourceSnapshotDigest: 'synthetic',
          mission: null,
          proposal: null,
          history: [],
          calendarAi: {
            available: true,
            partial: false,
            jobs: [
              {
                ...job,
                slots: job.slots.map((slot) => ({
                  ...slot,
                  ...(replanned && slot.obligationId === engineSponsorId
                    ? {
                        id: 'facebook-new-option',
                        expired: false,
                        startsAt: '2030-03-12T22:00:00.000Z',
                        reason: 'New AI proposal'
                      }
                    : replanned && expiresOnPage
                      ? {
                          id: 'linkedin-new-option',
                          startsAt: '2030-03-11T22:00:00.000Z'
                        }
                      : {}),
                  ...(confirmations.some(
                    (request) => request.obligationId === slot.obligationId
                  )
                    ? {
                        reservation: {
                          slotId: engineDeliveryId,
                          batchId: engineDeliveryId,
                          startsAt:
                            slot.obligationId === engineSponsorId
                              ? '2030-03-12T22:00:00.000Z'
                              : '2030-03-11T22:00:00.000Z',
                          confirmedAt: '2026-12-13T18:00:00Z'
                        }
                      }
                    : {})
                }))
              }
            ]
          }
        });
        await page.route(
          '**/api/admin/sponsorships/publication-workshop**',
          async (route) => {
            if (route.request().method() === 'GET')
              return route.fulfill({ json: state() });
            if (route.request().url().endsWith('/calendar/confirm')) {
              confirmations.push(route.request().postDataJSON());
              return route.fulfill({ json: state() });
            }
            expect(new URL(route.request().url()).pathname).toBe(
              '/api/admin/sponsorships/publication-workshop/calendar/replan'
            );
            const input = route
              .request()
              .postDataJSON() as CalendarAiReplanRequest;
            requests.push(input);
            expect(input).toMatchObject({
              contributionId: engineSponsorId,
              jobId: engineDeliveryId,
              obligationId: engineSponsorId,
              optionId: 'facebook-option',
              planDigest: job.planDigest,
              confirmed: true
            });
            replanned = true;
            return route.fulfill({ json: state() });
          }
        );
        await page.goto(
          '/admin/fundraiser/engine-room?engine=calendar&sponsorshipId=' +
            engineSponsorId
        );
        const chain = page.locator('[data-og7="publication-chain"]');
        const rows = chain.locator('[data-og7="calendar-obligation"]');
        await expect(rows).toHaveCount(2);
        await expect(chain.locator('[data-og7="calendar-replan"]')).toHaveCount(
          2
        );
        const target = chain.locator(
          `[data-og7="calendar-obligation"][data-og7-id="${engineSponsorId}"]`
        );
        const replanButton = target.locator('[data-og7="calendar-replan"]');
        const replanAll = chain.locator('[data-og7="calendar-replan-all"]');
        if (expiresOnPage) {
          await expect(replanAll).toHaveCount(0);
          await expect(
            chain.locator('[data-og7="calendar-confirm-all"]')
          ).toBeEnabled();
          await page.clock.fastForward(121000);
        }
        await expect(target).toContainText(
          locale === 'fr-CA' ? 'Créneau expiré' : 'Slot expired'
        );
        await expect(
          target.locator('[data-og7="calendar-confirm"]')
        ).toBeDisabled();
        await expect(
          chain.locator('[data-og7="calendar-confirm-all"]')
        ).toHaveCount(0);
        await expect(replanButton).toBeEnabled();
        await expect(replanAll).toHaveAccessibleName(
          locale === 'fr-CA' ? 'Tout relancer' : 'Retry all'
        );
        await expect(replanAll).toBeEnabled();
        expect(
          await chain.evaluate((el) => el.scrollWidth <= el.clientWidth)
        ).toBe(true);
        await replanAll.press('Enter');
        const dialog = page.locator('openg7-admin-confirmation');
        await expect(dialog).toContainText('Facebook');
        if (expiresOnPage) await expect(dialog).toContainText('LinkedIn');
        else await expect(dialog).not.toContainText('LinkedIn');
        await page.keyboard.press('Escape');
        await expect(replanAll).toBeFocused();
        expect(requests).toHaveLength(0);
        await page.keyboard.press('Enter');
        await page.locator('[data-og7="confirm-action"]').click();
        await expect(target.locator('time')).toHaveAttribute(
          'datetime',
          '2030-03-12T22:00:00.000Z'
        );
        const sibling = chain.locator(
          `[data-og7="calendar-obligation"][data-og7-id="${engineDeliveryId}"]`
        );
        await expect(sibling.locator('time')).toHaveAttribute(
          'datetime',
          '2030-03-11T22:00:00.000Z'
        );
        expect(requests).toHaveLength(1);
        expect(confirmations).toHaveLength(0);
        await expect(replanAll).toHaveCount(0);
        const approve = chain.getByRole('button', {
          name: locale === 'fr-CA' ? 'Tout approuver' : 'Approve all',
          exact: true
        });
        await expect(approve).toBeEnabled();
        await chain.screenshot({ path: info.outputPath('approve-all.png') });
        await expect
          .poll(() =>
            chain.evaluate(
              (element) => element.scrollWidth <= element.clientWidth
            )
          )
          .toBe(true);
        await approve.press('Enter');
        await expect(dialog).toContainText('Facebook');
        await expect(dialog).toContainText('LinkedIn');
        await expect(
          dialog.locator('[data-og7="confirmation-day"]')
        ).toHaveCount(2);
        await expect(dialog.getByRole('listitem').locator('time')).toHaveCount(
          2
        );
        await expect(dialog.locator('[data-og7="confirm-action"]')).toHaveText(
          locale === 'fr-CA' ? 'Réserver' : 'Reserve'
        );
        if (width === 390)
          await page.setViewportSize({ width: 320, height: 700 });
        const schedule = dialog.locator('[data-og7="confirmation-schedule"]');
        expect(
          await schedule.evaluate((list) =>
            [
              ...list.querySelectorAll('time, li > div:last-child strong')
            ].every(
              (element) =>
                element.clientHeight <=
                1.5 * parseFloat(getComputedStyle(element).lineHeight)
            )
          )
        ).toBe(true);
        await dialog.getByRole('dialog').screenshot({
          path: info.outputPath(
            'schedule-' + locale + '-' + page.viewportSize()?.width + '.png'
          )
        });
        if (width === 390) await page.setViewportSize({ width, height: 1000 });
        await page.keyboard.press('Escape');
        await expect(dialog.locator('[data-og7="confirm-action"]')).toHaveCount(
          0
        );
        expect(confirmations).toHaveLength(0);
        await approve.click();
        await dialog.locator('[data-og7="confirm-action"]').click();
        await expect(
          chain.locator('[data-og7="calendar-progress"]')
        ).toContainText('2 / 2');
        await expect(approve).toHaveCount(0);
        expect(confirmations.map((request) => request.optionId)).toEqual([
          'facebook-new-option',
          expiresOnPage ? 'linkedin-new-option' : 'linkedin-option'
        ]);
        expect(
          new Set(confirmations.map((request) => request.requestId)).size
        ).toBe(2);
        for (const request of confirmations) {
          expect(request).not.toHaveProperty('authorizeSandboxDispatch');
          expect(request).toMatchObject({
            confirmed: true,
            jobId: job.id,
            planDigest: job.planDigest,
            contributionId: engineSponsorId
          });
        }
      });
}
