import { expect, test } from './support/test.js';
import {
  fixture,
  json,
  mock,
  path,
  token,
  visit
} from './support/sponsorship-followup.js';

export function registerOrganizationTests() {
  for (const english of [false, true]) {
    test(
      'private organization reuse preserves entered fields and requires confirmation ' +
        (english ? 'EN @mobile' : 'FR'),
      async ({ page }) => {
        const calls = await mock(page, {
          current: {
            ...fixture(),
            detailsSubmitted: false,
            companyName: null,
            websiteUrl: null,
            contactName: 'Nouvelle personne',
            contactEmail: null
          }
        });
        const root = page.locator('[data-og7="organization-library"]');
        let reads = 0,
          links = 0;
        await page.route(
          '**/api/sponsorship-followup/organization/access',
          async (route) => {
            expect(route.request().postDataJSON()).toEqual({
              token,
              locale: english ? 'en' : 'fr-CA'
            });
            await json(route, { requested: true }, 202);
          }
        );
        await page.route(
          '**/api/sponsorship-followup/organization',
          async (route) => {
            const body = route.request().postDataJSON();
            expect(body.token).toBe('org_' + token);
            if (body.action === 'images')
              return json(route, [
                {
                  id: 'photo',
                  filename: 'atelier.jpg',
                  kind: 'supporting_image',
                  altText: 'Atelier',
                  version: 'v1'
                }
              ]);
            if (body.action === 'content')
              return route.fulfill({
                contentType: 'image/webp',
                body: Buffer.from('synthetic')
              });
            if (body.action === 'link') {
              expect(body.confirmed).toBe(true);
              links++;
            } else reads++;
            const common = {
              amountMinor: 10000,
              currency: 'CAD',
              paidAt: '2026-01-01T00:00:00Z',
              organizationId: links ? 'group' : null
            };
            await json(route, {
              expiresAt: new Date(Date.now() + 1200000).toISOString(),
              currentId: 'current',
              dossiers: [
                {
                  ...common,
                  id: 'current',
                  reference: 'CMD-LOCAL-101',
                  details: null
                },
                {
                  ...common,
                  id: 'source',
                  reference: 'CMD-LOCAL-001',
                  details: {
                    companyName: 'Atelier retrouvé',
                    contactName: 'Ancien contact',
                    contactEmail: 'test@example.invalid',
                    websiteUrl: '',
                    message: 'Présentation'
                  }
                }
              ]
            });
          }
        );
        await visit(page, english);
        await root.locator('summary').first().press('Enter');
        expect(reads).toBe(0);
        await root.getByRole('button').click();
        await expect(root.getByRole('status')).toContainText('20');
        await page.goto((english ? '/en' : '') + path + '?token=org_' + token);
        await expect(root).toContainText('Atelier retrouvé');
        await root
          .getByRole('button', {
            name: english
              ? 'Use this organization'
              : 'Utiliser cette organisation'
          })
          .click();
        expect(links).toBe(0);
        await root
          .getByRole('button', {
            name: english ? 'Confirm link' : 'Confirmer le rattachement'
          })
          .click();
        await root
          .getByRole('button', {
            name: english ? 'Fill empty fields' : 'Préremplir les champs vides'
          })
          .click();
        await expect(page.locator('#followup-companyName')).toHaveValue(
          'Atelier retrouvé'
        );
        await expect(page.locator('#followup-contactName')).toHaveValue(
          'Nouvelle personne'
        );
        await expect
          .poll(() => calls.draft().data?.companyName)
          .toBe('Atelier retrouvé');
        expect(calls.posts()).toBe(0);
        expect(links).toBe(1);
        const history = page.locator('[data-og7="organization-history"]');
        await expect(history).toContainText('CMD-LOCAL-001');
        await expect(history).toContainText('CAD');
        await expect(history).not.toContainText('CMD-LOCAL-101');
        await root
          .getByRole('button', {
            name: english ? 'Find my images' : 'Retrouver mes images'
          })
          .click();
        await root.getByRole('checkbox').check();
        await root
          .getByRole('button', {
            name: english ? /Continue to My media/ : /Continuer vers Mes médias/
          })
          .click();
        const selection = page.locator('[data-og7="media-upload-selection"]');
        await expect(selection).toBeVisible();
        await expect(selection).toContainText('atelier.webp');
        await expect(
          selection.locator('[data-og7="media-usage-confirmation"]')
        ).not.toBeChecked();
        await expect(
          selection.locator('[data-og7="media-upload-send"]')
        ).toBeDisabled();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1
          )
        ).toBe(true);
      }
    );
  }
}
