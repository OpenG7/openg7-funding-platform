import type {
  CalendarAiConfirmRequest,
  CalendarAiJobView
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import {
  engineRoomFixture,
  engineSponsorId,
  engineDeliveryId
} from './support/engine-room.js';

export function registerPublicationChainTests() {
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
          '3 · Publications'
        ]);
        expect(fixture.writes).toHaveLength(0);
        await expect(
          chain.locator('[data-og7="calendar-obligation"]')
        ).toHaveCount(2);
        await expect(
          chain.locator('[data-og7="calendar-confirm"]')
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
}
