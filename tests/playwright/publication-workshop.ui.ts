import type { Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import type {
  AdminSponsorshipProgress,
  AdminSponsorshipRecord,
  CalendarAiConfirmRequest,
  CalendarAiReplanRequest,
  PublicationWorkshopState,
  PreflightDeskOrder,
  PreflightDeskResponse,
  SponsorshipCommitmentRecord,
  WorkshopProposal
} from '@openg7/funding-core';

import { expect, test } from './support/test.js';
import { openPublicationAnalysis } from './publication-decision.ui.js';
import { openPublicationServiceDetailSection } from './support/sponsorship-dossier.js';

interface Context {
  fixtures(
    page: Page,
    role?: 'owner' | 'operator' | 'reader'
  ): Promise<{
    options: {
      edited: Map<string, Partial<AdminSponsorshipRecord>>;
      progressOverrides: Partial<AdminSponsorshipProgress>;
    };
  }>;
  path(tab?: string, value?: string): string;
  recordedCommitment(amountMinor: number): SponsorshipCommitmentRecord;
}

const id = '10000000-0000-4000-8000-000000000401';
const timestamp = '2030-06-01T12:00:00.000Z';
const workshop = (page: Page) =>
  page.locator('[data-og7="publication-workshop"]');
const operationsPath = () =>
  `/admin/fundraiser/preflight?view=publication&workshopSponsorshipId=${id}&publicationReturn=${id}`;
const monitor = (page: Page) =>
  page.locator('[data-og7="publication-monitor"]');

export function proposal(complete = false, version = 1): WorkshopProposal {
  return {
    id: `20000000-0000-4000-8000-${String(version).padStart(12, '0')}`,
    missionId: '30000000-0000-4000-8000-000000000001',
    sourceVersion: version,
    version,
    createdAt: timestamp,
    obsolete: false,
    provenance: {
      simulated: true,
      provider: 'mock',
      model: 'deterministic-v1'
    },
    adoptedAt: null,
    editorialPreparation: {
      schemaVersion: '1.0',
      sourceVersion: version,
      sourceSnapshotDigest: 'a'.repeat(64),
      sourceCommitmentId: '40000000-0000-4000-8000-000000000001',
      commitmentVersion: 1,
      state: complete ? 'ready_for_review' : 'partial',
      publicationAuthorized: false,
      common: {
        version,
        title: complete ? 'Partenaire synthétique' : '',
        presentation: complete ? 'Une présentation synthétique autorisée.' : '',
        recognition: complete ? 'Merci pour cet engagement.' : '',
        sourceFacts: complete
          ? [
              {
                key: 'publicPresentation',
                value: 'Résumé autorisé avant préparation.'
              },
              { key: 'publicName', value: 'Partenaire synthétique' }
            ]
          : [],
        mediaReferences: [],
        missingInformation: complete
          ? []
          : ['organization', 'contact_email', 'public_name_consent']
      },
      variants: (['website', 'facebook'] as const).map(
        (destination, index) => ({
          destination,
          obligationId: `50000000-0000-4000-8000-00000000000${index + 1}`,
          obligationVersion: 1,
          version,
          title: complete ? 'Partenaire synthétique' : '',
          body: complete ? 'Une reconnaissance préparée à examiner.' : '',
          summary: complete ? 'Présentation synthétique' : '',
          format: 'individual',
          mediaReferences: [],
          publicationAuthorized: false
        })
      )
    }
  };
}

async function fixtures(
  page: Page,
  context: Context,
  complete = false,
  role: 'owner' | 'operator' | 'reader' = 'owner'
) {
  const base = await context.fixtures(page, role);
  const commitment = context.recordedCommitment(25000);
  const twoBenefits = {
    ...commitment,
    offer: commitment.offer
      ? {
          ...commitment.offer,
          benefits: commitment.offer.benefits.filter(
            (benefit) => benefit.channel !== 'linkedin'
          )
        }
      : null,
    obligations: commitment.obligations.filter(
      (obligation) => obligation.channel !== 'linkedin'
    )
  };
  base.options.progressOverrides = {
    amountMinor: 25000,
    currency: 'CAD',
    companyName: complete ? 'Partenaire synthétique' : null,
    commitment: twoBenefits,
    publicConsent: complete,
    publications: [],
    publicationCompletion: { done: 0, total: 2 },
    website: {
      visible: false,
      held: true,
      canPublish: false,
      version: 'website-v1',
      blockers: complete ? ['review'] : ['identity', 'consent']
    }
  };
  base.options.edited.set(id, {
    amount: 250,
    sponsor_company_name: complete ? 'Partenaire synthétique' : null,
    sponsor_contact_email: complete ? 'synthetic@example.invalid' : null,
    public_display_consent: complete,
    // Administrative completion never creates an official sponsor submission.
    sponsor_details_submitted_at: null
  });
  const candidate = proposal(complete);
  const current = {
    ...candidate,
    editorialPreparation: {
      ...candidate.editorialPreparation,
      sourceCommitmentId: twoBenefits.id,
      variants: candidate.editorialPreparation.variants.map((variant) => ({
        ...variant,
        obligationId: twoBenefits.obligations.find(
          (obligation) => obligation.channel === variant.destination
        )!.id
      }))
    }
  };
  const state: {
    value: PublicationWorkshopState;
    status: number;
    readStatus: number;
  } = {
    status: 200,
    readStatus: 200,
    value: {
      contributionId: id,
      enabled: true,
      sourceVersion: 1,
      sourceSnapshotDigest: 'a'.repeat(64),
      mission: {
        id: current.missionId,
        status: 'review_ready',
        delivery: 'acknowledged',
        createdAt: timestamp,
        updatedAt: timestamp,
        errorCode: null
      },
      proposal: current,
      history: [current],
      canPrepare: role !== 'reader',
      canAdopt: complete && role !== 'reader'
    }
  };
  const desk: { orders: PreflightDeskOrder[]; status: number } = {
    orders: [],
    status: 200
  };
  await page.route('**/api/admin/preflight/desk?**', (route) => {
    const response: PreflightDeskResponse = {
      generatedAt: timestamp,
      orders: desk.orders,
      pagination: {
        page: 1,
        pageSize: 50,
        totalItems: desk.orders.length,
        totalPages: 1,
        hasPreviousPage: false,
        hasNextPage: false
      },
      summary: {
        total: desk.orders.reduce(
          (sum, order) => sum + order.services.length,
          0
        ),
        toPrepare: 0,
        toReview: desk.orders.reduce(
          (sum, order) =>
            sum +
            order.services.filter((service) => service.stage === 'to_review')
              .length,
          0
        ),
        toDeliver: 0,
        delivered: 0,
        excludedAdjusted: 0,
        orders: desk.orders.length,
        scope: 'recorded_promised_services',
        preflightLink: 'unverified'
      }
    };
    return route.fulfill({
      status: desk.status,
      json: desk.status === 200 ? response : { code: 'TEMPORARILY_UNAVAILABLE' }
    });
  });
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  await page.route('**/api/admin/publication-automation?**', (route) =>
    route.fulfill({
      json: {
        workerEnabled: false,
        workerVersion: 1,
        feeds: [],
        deliveries: [],
        preparationCandidates: [],
        queue: {
          entries: [],
          summary: { retained: 0, deferred: 0, needsCorrection: 0 },
          total: 0,
          offset: 0,
          limit: 200,
          hasMore: false,
          scope: 'filtered',
          evaluatedAt: timestamp
        },
        summary: {
          awaitingApproval: 0,
          scheduled: 0,
          exceptions: 0,
          publishedToday: 0
        }
      }
    })
  );
  await page.route(
    '**/api/admin/sponsorships/publication-workshop**',
    async (route) => {
      const request = route.request(),
        path = new URL(request.url()).pathname;
      if (request.method() === 'POST') {
        const body = request.postDataJSON();
        writes.push({ path, body });
        if (state.status !== 200)
          return route.fulfill({
            status: state.status,
            json: { code: 'WORKSHOP_DRAFT_CHANGED' }
          });
        if (path.endsWith('/adopt')) {
          const adopted = { ...state.value.proposal!, adoptedAt: timestamp };
          state.value = {
            ...state.value,
            proposal: adopted,
            history: [adopted],
            canAdopt: false
          };
        } else {
          state.value = {
            ...state.value,
            canPrepare: false,
            mission: {
              ...state.value.mission!,
              status: 'received',
              delivery: 'queued'
            }
          };
        }
      }
      if (request.method() === 'GET' && state.readStatus !== 200)
        return route.fulfill({
          status: state.readStatus,
          json: {
            code:
              state.readStatus === 403 ? 'FORBIDDEN' : 'TEMPORARILY_UNAVAILABLE'
          }
        });
      return route.fulfill({ json: state.value });
    }
  );
  return { base, state, writes, desk };
}

export function registerPublicationWorkshopTests(context: Context): void {
  test('publication workshop distinguishes repeated destinations by their exact obligation and passage for readers', async ({
    page
  }) => {
    const { base, state, writes } = await fixtures(
      page,
      context,
      true,
      'reader'
    );
    const commitment = base.options.progressOverrides.commitment!;
    const social = commitment.obligations.find(
      (item) => item.channel === 'facebook'
    )!;
    const repeated = {
      ...social,
      id: '50000000-0000-4000-8000-000000000003',
      ordinal: 2
    };
    base.options.progressOverrides = {
      ...base.options.progressOverrides,
      commitment: {
        ...commitment,
        obligations: [...commitment.obligations, repeated]
      }
    };
    const proposal = state.value.proposal!;
    const variant = {
      ...proposal.editorialPreparation.variants.find(
        (item) => item.destination === 'facebook'
      )!,
      obligationId: repeated.id,
      body: 'Second passage synthétique à examiner.'
    };
    state.value = {
      ...state.value,
      proposal: {
        ...proposal,
        adoptedAt: timestamp,
        editorialPreparation: {
          ...proposal.editorialPreparation,
          variants: [...proposal.editorialPreparation.variants, variant]
        }
      }
    };
    await page.goto(operationsPath());
    const view = workshop(page);
    const selection = view.locator('[data-og7="workshop-variant-select"]');
    await expect(selection.locator('option')).toHaveCount(3);
    await expect(selection.locator('option').last()).toContainText('Passage 2');
    await selection.selectOption(repeated.id);
    await view.locator('[data-og7="workshop-preview"]').click();
    await expect(view.locator('[data-og7="workshop-variant"]')).toHaveCount(1);
    await expect(view.locator('[data-og7="workshop-variant"]')).toHaveAttribute(
      'data-og7-id',
      repeated.id
    );
    await expect(view.locator('[data-og7="workshop-variant"]')).toContainText(
      variant.body
    );
    await expect(view.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    const draftLink = view.locator('[data-og7="workshop-examine"]');
    await expect(draftLink).toContainText('Consulter le brouillon Funding');
    expect(
      new URL(
        (await draftLink.getAttribute('href'))!,
        page.url()
      ).searchParams.get('obligationId')
    ).toBe(repeated.id);
    expect(writes).toEqual([]);
  });
  for (const [locale, width] of [
    ['fr-CA', 390],
    ['en', 1536]
  ] as const) {
    test(`publication workshop selects one exact variant without a write and preserves it between tabs in ${locale}`, async ({
      page
    }, info) => {
      const { state, writes } = await fixtures(page, context, true);
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        locale
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(operationsPath());
      const view = workshop(page);
      const variants = state.value.proposal!.editorialPreparation.variants;
      const selection = view.locator('[data-og7="workshop-variant-select"]');
      const next = view.locator('[data-og7="workshop-next-action"]');
      await expect(next).toHaveAttribute('data-state', 'preview');
      await expect(
        view.locator('[data-og7="workshop-technical-details"]')
      ).not.toHaveAttribute('open');
      await next.locator('[data-og7="workshop-preview"]').press('Enter');
      await expect(
        view.locator('[data-og7="workshop-preview-content"]')
      ).toBeFocused();
      await expect(next).toHaveAttribute('data-state', 'adopt');
      await expect(
        view.locator('[data-og7="workshop-adopt"]')
      ).toHaveAccessibleName(
        locale === 'en'
          ? 'Adopt the proposal for all included destinations'
          : 'Adopter la proposition pour toutes les destinations concernées'
      );
      await expect(view.locator('[data-og7="workshop-variant"]')).toHaveCount(
        1
      );
      await expect(
        view.locator('[data-og7="workshop-variant"]')
      ).toHaveAttribute('data-og7-id', variants[0].obligationId);
      await expect(
        view.locator('[data-og7="workshop-comparison"]')
      ).not.toHaveAttribute('open');
      await selection.selectOption(variants[1].obligationId);
      await expect(
        view.locator('[data-og7="workshop-variant"]')
      ).toHaveAttribute('data-og7-id', variants[1].obligationId);
      await page.locator('#publication-tab-controls').click();
      await page.locator('#publication-tab-content').click();
      await expect(selection).toHaveValue(variants[1].obligationId);
      await expect(
        view.locator('[data-og7="workshop-preview-content"]')
      ).toBeVisible();
      await expect(next).toContainText(
        locale === 'en' ? 'entire proposal' : 'ensemble de la proposition'
      );
      state.value = {
        ...state.value,
        proposal: { ...state.value.proposal!, adoptedAt: timestamp }
      };
      await view.locator('[data-og7="workshop-refresh"]').click();
      await expect(next).toHaveAttribute('data-state', 'examine');
      const examine = view.locator('[data-og7="workshop-examine"]');
      await expect(examine).toHaveCount(1);
      const url = new URL((await examine.getAttribute('href'))!, page.url());
      expect(url.searchParams.get('obligationId')).toBe(
        variants[1].obligationId
      );
      expect(url.searchParams.get('publicationReturn')).toBe(id);
      expect(writes).toEqual([]);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="publication-owner"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth
        )
      ).toBe(false);
      await page.screenshot({
        path: info.outputPath(`focused-workshop-${locale}-${width}.png`),
        fullPage: true
      });
      state.value = {
        ...state.value,
        proposal: {
          ...state.value.proposal!,
          editorialPreparation: {
            ...state.value.proposal!.editorialPreparation,
            variants: [variants[0]]
          }
        }
      };
      await view.locator('[data-og7="workshop-refresh"]').click();
      await expect(selection).toHaveValue(variants[0].obligationId);
      await expect(
        view.locator('[data-og7="workshop-variant"]')
      ).toHaveAttribute('data-og7-id', variants[0].obligationId);
      expect(writes).toEqual([]);
    });
  }
  test('publication workshop links each missing item to its dossier section', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context);
    const missing = [
      'organization',
      'contact_email',
      'public_name',
      'public_presentation',
      'other_requirement'
    ];
    const current = state.value.proposal!;
    state.value = {
      ...state.value,
      proposal: {
        ...current,
        editorialPreparation: {
          ...current.editorialPreparation,
          common: {
            ...current.editorialPreparation.common,
            missingInformation: missing
          }
        }
      }
    };
    await page.goto(operationsPath());
    const next = workshop(page).locator('[data-og7="workshop-next-action"]');
    const links = next.locator('[data-og7="workshop-missing-link"]');
    await expect(links).toHaveCount(missing.length);
    for (const code of missing.slice(0, 3)) {
      await expect(next.locator(`[data-og7-id="${code}"]`)).toHaveAttribute(
        'href',
        `/admin/fundraiser/sponsors?sponsorshipId=${id}&tab=identity#dossier-identity`
      );
    }
    await expect(links.last()).toHaveAttribute(
      'href',
      operationsPath() + '&publicationPanel=controls#dossier-preparation'
    );
    await links.nth(3).press('Enter');
    await expect(page).toHaveURL(
      (url) =>
        url.searchParams.get('sponsorshipId') === id &&
        url.hash === '#dossier-website-settings'
    );
    await expect(page.locator('#dossier-website-settings')).toBeVisible();
    expect(writes).toEqual([]);
  });
  test('publication workshop follows server capabilities and opens preparation controls without an approval', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context, true);
    state.value = { ...state.value, canPrepare: false, canAdopt: false };
    await page.goto(operationsPath());
    const view = workshop(page);
    await view.locator('[data-og7="workshop-preview"]').click();
    await expect(view.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    await expect(view.locator('[data-og7="workshop-prepare"]')).toBeDisabled();
    await expect(
      view.locator('[data-og7="workshop-next-action"]')
    ).toHaveAttribute('data-state', 'controls');
    await view.locator('[data-og7="workshop-open-controls"]').click();
    await expect(page.locator('#publication-tab-controls')).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await expect(page.locator('#dossier-preparation')).toBeFocused();
    expect(writes).toEqual([]);
  });
  for (const [locale, width] of [
    ['fr-CA', 390],
    ['en', 1536]
  ] as const) {
    test(`publication workspace preserves its preview across tabs and direct control links in ${locale}`, async ({
      page
    }, info) => {
      const { writes } = await fixtures(page, context, true);
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        locale
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(operationsPath());
      const content = page.locator('#publication-tab-content');
      const controls = page.locator('#publication-tab-controls');
      const preview = workshop(page).locator('[data-og7="workshop-preview"]');
      await expect(content).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('#publication-panel-controls')).toBeHidden();
      await preview.click();
      await controls.click();
      await expect(page.locator('#publication-panel-controls')).toBeVisible();
      await expect(workshop(page)).toBeHidden();
      await expect(page).toHaveURL(/publicationPanel=controls/);
      await page.reload();
      await expect(controls).toHaveAttribute('aria-selected', 'true');
      await controls.focus();
      await page.keyboard.press('Home');
      await expect(content).toBeFocused();
      await expect(content).toHaveAttribute('aria-selected', 'true');
      await preview.click();
      await content.focus();
      await page.keyboard.press('ArrowRight');
      await expect(controls).toBeFocused();
      await expect(controls).toHaveAttribute('aria-selected', 'true');
      await page.keyboard.press('ArrowLeft');
      await expect(content).toBeFocused();
      await expect(preview).toHaveAttribute('aria-expanded', 'true');
      await expect(
        workshop(page).locator('[data-og7="workshop-preview-content"]')
      ).toBeVisible();
      await page.goBack();
      await expect(controls).toHaveAttribute('aria-selected', 'true');
      await page.goForward();
      await expect(content).toHaveAttribute('aria-selected', 'true');
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="publication-owner"]')
            .analyze()
        ).violations
      ).toEqual([]);
      await page.screenshot({
        path: info.outputPath(`publication-tabs-${locale}-${width}.png`),
        fullPage: true
      });
      await page.goto(operationsPath() + '#dossier-preparation');
      await expect(controls).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator('#dossier-preparation')).toBeFocused();
      expect(writes).toEqual([]);
    });
  }
  for (const locale of ['fr-CA', 'en']) {
    for (const width of [390, 1536]) {
      test(`compact publication overview keeps one list and recovers its exact reservation in ${locale} at ${width}`, async ({
        page
      }, info) => {
        const { base, state, writes } = await fixtures(page, context, true);
        const progress = base.options.progressOverrides;
        base.options.edited.set(id, {
          ...base.options.edited.get(id),
          sponsor_review_status: 'approved'
        });
        base.options.progressOverrides = {
          ...progress,
          reviewStatus: 'approved',
          publicationBlockers: [],
          website: { ...progress.website!, blockers: [] }
        };
        const social = progress.commitment!.obligations.find(
          (row) => row.channel === 'facebook'
        )!;
        base.options.progressOverrides = {
          ...base.options.progressOverrides,
          publications: [
            {
              id: '80000000-0000-4000-8000-000000000001',
              obligationId: social.id,
              channel: social.channel,
              target: social.target,
              status: 'draft',
              batchStatus: null,
              slotStatus: null,
              deliveryStatus: null,
              deliveryMode: null,
              scheduledAt: null,
              publishedAt: null
            }
          ]
        };
        const at = '2030-06-03T14:00:00.000Z';
        state.value = {
          ...state.value,
          calendarAi: {
            available: true,
            partial: false,
            jobs: [
              {
                id: '60000000-0000-4000-8000-000000000001',
                contributionId: id,
                state: 'review_ready',
                requiresConfirmation: true,
                planDigest: 'b'.repeat(64),
                simulated: true,
                errorCode: null,
                obligationIds: [social.id],
                slots: [
                  {
                    id: 'synthetic-slot',
                    obligationId: social.id,
                    feedId: 'openg7:facebook',
                    publicationFormat: social.format ?? 'collective_text',
                    startsAt: at,
                    timezone: 'America/Toronto',
                    reason: 'Synthetic calendar explanation'
                  }
                ]
              }
            ]
          }
        };
        const calendarPlan = state.value.calendarAi!;
        const requests: CalendarAiConfirmRequest[] = [];
        await page.route(
          '**/publication-workshop/calendar/confirm',
          async (route) => {
            requests.push(route.request().postDataJSON());
            if (requests.length === 1) return route.abort('failed');
            expect(requests[1]).toEqual(requests[0]);
            state.value = {
              ...state.value,
              calendarAi: {
                ...calendarPlan,
                jobs: calendarPlan.jobs.map((job) => ({
                  ...job,
                  slots: job.slots.map((slot) => ({
                    ...slot,
                    reservation: {
                      slotId: '70000000-0000-4000-8000-000000000001',
                      batchId: '70000000-0000-4000-8000-000000000002',
                      startsAt: at,
                      confirmedAt: timestamp
                    }
                  }))
                }))
              }
            };
            return route.fulfill({ json: state.value });
          }
        );
        await page.addInitScript(
          (language) => localStorage.setItem('openg7.language', language),
          locale
        );
        await page.setViewportSize({ width, height: 1000 });
        await page.goto(operationsPath());
        await expect(workshop(page)).toBeVisible();
        await expect(
          page.locator('[data-og7="publication-chain"]')
        ).toHaveCount(0);
        expect(requests).toEqual([]);
        expect(writes).toEqual([]);
        await page.locator('[data-og7="publication-return"]').click();
        await expect(page).toHaveURL(
          new RegExp(`sponsorshipId=${id}.*tab=publication`)
        );
        const view = monitor(page);
        await expect(
          view.locator('[data-og7="publication-service"]')
        ).toHaveCount(2);
        await expect(view.getByRole('table')).toHaveCount(1);
        await expect(
          view.locator('[data-og7="calendar-obligation"]')
        ).toHaveCount(0);
        await expect(
          view.locator('[data-og7="publication-steps"] [aria-current="step"]')
        ).toContainText(locale === 'en' ? 'AI Calendar' : 'Calendrier AI');
        await expect(
          view.locator('[data-og7="publication-analysis"]')
        ).not.toHaveAttribute('open');
        const row = view.locator(
          `[data-og7="publication-service"][data-og7-id="${social.id}"]`
        );
        await expect(row.locator('time')).toHaveAttribute('datetime', at);
        await expect(
          view.locator('[data-og7="publication-stage-calendar"]')
        ).toBeVisible();
        expect(writes).toEqual([]);
        expect(requests).toEqual([]);
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="publication-monitor"]')
              .analyze()
          ).violations
        ).toEqual([]);
        expect(
          await view.evaluate((el) => el.scrollWidth <= el.clientWidth)
        ).toBe(true);
        await view.screenshot({
          path: info.outputPath(`compact-publication-${locale}-${width}.png`)
        });
        await view.locator('[data-og7="publication-stage-calendar"]').click();
        const chain = page.locator('[data-og7="publication-chain"]');
        await expect(
          chain.locator('[data-og7="calendar-obligation"]')
        ).toHaveCount(1);
        await expect(chain).toContainText('Synthetic calendar explanation');
        await chain.locator('[data-og7="calendar-confirm"]').click();
        expect(requests).toEqual([]);
        await page.locator('[data-og7="confirm-action"]').click();
        await expect(
          chain.locator('[data-og7="calendar-reconcile"]')
        ).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(
          row.locator('[data-og7="publication-service-details"]')
        ).toBeFocused();
        await expect(
          view.locator('[data-og7="publication-stage-calendar"]')
        ).toContainText(
          locale === 'en' ? 'Result to verify' : 'Résultat à vérifier'
        );
        await expect(row).toContainText(
          locale === 'en' ? 'Result to verify' : 'Résultat à vérifier'
        );
        // Losing the job observation must neither advance a draft nor hide
        // the pending receipt's exact reconciliation control.
        state.value = {
          ...state.value,
          calendarAi: { available: false, partial: false, jobs: [] }
        };
        await view.locator('[data-og7="publication-analysis-toggle"]').click();
        await view.locator('[data-og7="publication-monitor-refresh"]').click();
        await expect(
          view.locator('[data-og7="publication-steps"] li').nth(1)
        ).toHaveAttribute('data-state', 'attention');
        await expect(
          view.locator('[data-og7="publication-steps"] [aria-current="step"]')
        ).toContainText(locale === 'en' ? 'AI Calendar' : 'Calendrier AI');
        await expect(
          view.locator('[data-og7="publication-steps"]')
        ).toContainText(
          locale === 'en'
            ? 'Planning not observed'
            : 'Planification non observée'
        );
        // Closing the drawer must not discard the idempotent request.
        await view.locator('[data-og7="publication-stage-calendar"]').click();
        await expect(
          chain.locator('[data-og7="calendar-reconcile"]')
        ).toBeVisible();
        await chain.locator('[data-og7="calendar-reconcile"]').click();
        await expect(
          chain.locator('[data-og7="calendar-confirm"]')
        ).toHaveCount(0);
        await expect(chain.locator('time')).toHaveAttribute('datetime', at);
        expect(requests).toHaveLength(2);
        expect(requests[0]).toMatchObject({
          contributionId: id,
          obligationId: social.id,
          confirmed: true
        });
        await page.keyboard.press('Escape');
        await expect(row).toContainText(
          locale === 'en' ? 'Time slot confirmed' : 'Créneau confirmé'
        );
        const steps = view.locator('[data-og7="publication-steps"]');
        await expect(steps.locator('[aria-current="step"]')).toContainText(
          'Publications'
        );
        // An existing native delivery keeps its owner when AI observation
        // disappears; an unassigned draft alone must not advance the chain.
        const confirmedObservation = state.value.calendarAi!;
        const draft = base.options.progressOverrides.publications![0];
        base.options.progressOverrides = {
          ...base.options.progressOverrides,
          publications: [
            { ...draft, deliveryId: '70000000-0000-4000-8000-000000000003' }
          ]
        };
        state.value = {
          ...state.value,
          calendarAi: { available: false, partial: false, jobs: [] }
        };
        await view.locator('[data-og7="publication-monitor-refresh"]').click();
        await expect(steps.locator('li').nth(1)).toContainText(
          locale === 'en'
            ? 'Planning not observed'
            : 'Planification non observée'
        );
        await expect(steps.locator('[aria-current="step"]')).toContainText(
          'Publications'
        );
        base.options.progressOverrides = {
          ...base.options.progressOverrides,
          publications: [draft]
        };
        state.value = { ...state.value, calendarAi: confirmedObservation };
        state.value = {
          ...state.value,
          calendarAi: { ...state.value.calendarAi!, partial: true }
        };
        await page.reload();
        await expect(steps).toContainText(
          locale === 'en' ? 'Partial observation' : 'Observation partielle'
        );
        await expect(steps.locator('[aria-current="step"]')).toContainText(
          locale === 'en' ? 'AI Calendar' : 'Calendrier AI'
        );
        state.value = {
          ...state.value,
          calendarAi: { available: false, partial: false, jobs: [] }
        };
        await page.reload();
        await expect(steps.locator('li').nth(1)).toHaveAttribute(
          'data-state',
          'unknown'
        );
        await expect(steps.locator('li').nth(1)).toContainText(
          locale === 'en'
            ? 'Planning not observed'
            : 'Planification non observée'
        );
        await expect(steps.locator('[aria-current="step"]')).not.toContainText(
          'Publications'
        );
        expect(requests).toHaveLength(2);
        expect(writes).toEqual([]);
      });
    }
  }

  test('publication summary flags an uncertain dossier delivery and shows the recorded passage in the drawer', async ({
    page
  }) => {
    const { base, state } = await fixtures(page, context, true);
    const progress = base.options.progressOverrides;
    const commitment = progress.commitment!;
    const social = commitment.obligations.find(
      (item) => item.channel === 'facebook'
    )!;
    base.options.progressOverrides = {
      ...progress,
      commitment: {
        ...commitment,
        obligations: commitment.obligations.map((item) =>
          item.id === social.id ? { ...item, ordinal: 2 } : item
        )
      },
      publications: [
        {
          id: '80000000-0000-4000-8000-000000000001',
          obligationId: social.id,
          channel: social.channel,
          target: social.target,
          status: 'draft',
          batchStatus: null,
          slotStatus: null,
          deliveryStatus: 'uncertain',
          deliveryMode: null,
          scheduledAt: null,
          publishedAt: null
        }
      ]
    };
    state.value = {
      ...state.value,
      calendarAi: {
        available: true,
        partial: false,
        jobs: [
          {
            id: social.id,
            contributionId: id,
            state: 'blocked',
            simulated: true,
            obligationIds: [social.id],
            slots: [],
            errorCode: 'preflight_scope_mismatch'
          }
        ]
      }
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator('[data-og7="publication-steps"] li').nth(2)
    ).toHaveAttribute('data-state', 'attention');
    await view
      .locator(
        `[data-og7="publication-service"][data-og7-id="${social.id}"] [data-og7="publication-service-details"]`
      )
      .click();
    await page
      .locator('[data-og7="publication-detail-calendar"] > summary')
      .click();
    await expect(
      page.locator('[data-og7="calendar-obligation"] strong')
    ).toHaveText('Prestation 2');
  });

  test('publication workshop explains connector suspension while retaining human review', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context, true);
    state.value = {
      ...state.value,
      transport: { mode: 'connector', enabled: false },
      canPrepare: false
    };
    await page.goto(operationsPath());
    await expect(
      workshop(page).locator('[data-og7="workshop-transport"]')
    ).toContainText('connecteur est en pause');
    await expect(
      workshop(page).locator('[data-og7="workshop-prepare"]')
    ).toBeDisabled();
    await expect(
      workshop(page).locator('[data-og7="workshop-adopt"]')
    ).toBeEnabled();
    expect(writes).toEqual([]);
    state.value = {
      ...state.value,
      transport: { mode: 'connector', enabled: true },
      canPrepare: true
    };
    await workshop(page).locator('[data-og7="workshop-refresh"]').click();
    await expect(
      workshop(page).locator('[data-og7="workshop-transport"]')
    ).toContainText('connecteur transmet');
    await expect(
      workshop(page).locator('[data-og7="workshop-prepare"]')
    ).toBeEnabled();
    expect(writes).toEqual([]);
  });
  test('publication workshop retries an uncertain preparation with the same request UUID after reconciliation', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context);
    state.status = 503;
    await page.goto(operationsPath());
    await workshop(page).locator('[data-og7="workshop-prepare"]').click();
    await expect(
      workshop(page).locator('[data-og7="workshop-error"]')
    ).toContainText('réconcilié');
    expect(writes).toHaveLength(1);
    state.status = 200;
    await expect(
      workshop(page).locator('[data-og7="workshop-prepare"]')
    ).toBeEnabled();
    await workshop(page).locator('[data-og7="workshop-prepare"]').click();
    await expect(
      workshop(page).locator('[data-og7="workshop-mission"]')
    ).toContainText('Préparation en cours');
    expect(writes).toHaveLength(2);
    expect(writes[1]).toEqual(writes[0]);
    await expect(
      workshop(page).locator('[data-og7="workshop-prepare"]')
    ).toBeDisabled();
  });

  test('publication workshop purges private previews when a read loses permission', async ({
    page
  }) => {
    await fixtures(page, context, true);
    await page.goto(operationsPath());
    await workshop(page).locator('[data-og7="workshop-preview"]').click();
    await expect(workshop(page)).toContainText('Une reconnaissance préparée');
    await page.route(
      '**/api/admin/sponsorships/publication-workshop?**',
      (route) => route.fulfill({ status: 403, json: { code: 'FORBIDDEN' } })
    );
    await workshop(page).locator('[data-og7="workshop-refresh"]').click();
    await expect(
      workshop(page).locator('[data-og7="workshop-error"]')
    ).toContainText('droits');
    await expect(workshop(page)).not.toContainText(
      'Une reconnaissance préparée'
    );
    await expect(
      workshop(page).locator('[data-og7="workshop-adopt"]')
    ).toHaveCount(0);
  });

  for (const [locale, width] of [
    ['fr-CA', 1920],
    ['en', 390]
  ] as const) {
    test(`publication workshop presents partial preparation without public consent in ${locale} at ${width}px`, async ({
      page
    }, testInfo) => {
      const { writes } = await fixtures(page, context);
      await page.addInitScript((language) => {
        localStorage.setItem('openg7.language', language);
        localStorage.setItem(
          'openg7.pilotage.appearance.v1',
          JSON.stringify({
            theme: 'night',
            system: false,
            density: 'comfortable'
          })
        );
      }, locale);
      await page.setViewportSize({ width, height: 1080 });
      await page.goto(operationsPath());
      const view = workshop(page);
      await expect(view).toContainText(
        locale === 'en' ? 'Partial preparation' : 'Préparation partielle'
      );
      await expect(
        view.locator('[data-og7="workshop-provenance"]')
      ).toContainText(
        locale === 'en' ? 'Simulated provider' : 'Fournisseur simulé'
      );
      await expect(view.locator('[data-og7="workshop-missing"]')).toContainText(
        locale === 'en' ? 'Public name consent' : 'nom public'
      );
      await expect(view.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
      await view.locator('[data-og7="workshop-preview"]').focus();
      await page.keyboard.press('Enter');
      await expect(view.locator('[data-og7="workshop-variant"]')).toHaveCount(
        1
      );
      await expect(
        view.locator('[data-og7="workshop-not-authorized"]')
      ).toContainText(
        locale === 'en'
          ? 'Publication not authorized'
          : 'Publication non autorisée'
      );
      await expect(
        view.locator('[data-og7="workshop-preview-content"]')
      ).not.toContainText('Atelier Boréal');
      expect(writes).toEqual([]);
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-og7="publication-workshop"]')
            .analyze()
        ).violations
      ).toEqual([]);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth
        )
      ).toBe(false);
      await view.scrollIntoViewIfNeeded();
      await page.screenshot({
        path: testInfo.outputPath(`publication-workshop-${width}.png`),
        fullPage: true
      });
      await view.locator('[data-og7="workshop-preview"]').click();
      await page.screenshot({
        path: testInfo.outputPath(`publication-workshop-compact-${width}.png`),
        fullPage: true
      });
    });
  }

  test('publication workshop adopts an exact proposal only after confirmation and leaves review and delivery separate', async ({
    page
  }) => {
    const { writes } = await fixtures(page, context, true);
    await page.goto(operationsPath());
    const view = workshop(page);
    await expect(view.locator('[data-og7="workshop-adopt"]')).toBeVisible();
    await view.locator('[data-og7="workshop-preview"]').click();
    await expect(
      view.locator('[data-og7="workshop-summary-comparison"]')
    ).toContainText('Résumé autorisé avant préparation.');
    await expect(
      view.locator('[data-og7="workshop-summary-comparison"]')
    ).toContainText('Présentation synthétique');
    expect(writes).toEqual([]);
    await view.locator('[data-og7="workshop-adopt"]').click();
    await expect(page.locator('[data-og7="confirm-action"]')).toBeVisible();
    expect(writes).toEqual([]);
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(view.locator('[data-og7="workshop-notice"]')).toContainText(
      'autorisations de diffusion restent à effectuer'
    );
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({
      path: '/api/admin/sponsorships/publication-workshop/adopt',
      body: {
        contributionId: id,
        proposalId: proposal(true).id,
        expectedSourceVersion: 1
      }
    });
    expect(writes[0].body.requestId).toMatch(/^[a-f\d-]{36}$/);
    const preview = view.locator('[data-og7="workshop-preview"]');
    if ((await preview.getAttribute('aria-expanded')) !== 'true')
      await preview.click();
    await expect(view.locator('[data-og7="workshop-examine"]')).toHaveCount(1);
    expect(
      writes.every(({ path }) => !/publish|approve|visibility/.test(path))
    ).toBe(true);
  });

  test('publication workshop retains outdated versions and blocks their adoption', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context, true);
    const old = { ...proposal(true), obsolete: true };
    const current = proposal(true, 2);
    state.value = {
      ...state.value,
      sourceVersion: 2,
      proposal: current,
      history: [current, old]
    };
    await page.goto(operationsPath());
    const view = workshop(page);
    await view.locator('[data-og7="workshop-versions"] > summary').click();
    await view.locator(`[data-og7-id="${old.id}"]`).click();
    await expect(
      view.locator('[data-og7="workshop-proposal-state"]')
    ).toHaveText('Version obsolète');
    await expect(view.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    await expect(
      view.locator('[data-og7="workshop-preview-content"]')
    ).toBeVisible();
    expect(writes).toEqual([]);
  });

  test('publication workshop keeps history accessible when no current proposal remains', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context, true);
    const old = { ...state.value.proposal!, obsolete: true };
    state.value = {
      ...state.value,
      sourceVersion: 2,
      proposal: null,
      history: [old],
      canAdopt: false
    };
    await page.goto(operationsPath());
    const view = workshop(page);
    await expect(view.locator('[data-og7="workshop-empty"]')).toBeVisible();
    await view.locator('[data-og7="workshop-versions"] > summary').click();
    await view.locator(`[data-og7-id="${old.id}"]`).click();
    await expect(
      view.locator('[data-og7="workshop-proposal-state"]')
    ).toHaveText('Version obsolète');
    await expect(
      view.locator('[data-og7="workshop-preview-content"]')
    ).toBeVisible();
    await expect(view.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    expect(writes).toEqual([]);
  });

  test('publication workshop preserves human drafts on concurrent adoption conflict', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context, true);
    state.status = 409;
    await page.goto(operationsPath());
    await workshop(page).locator('[data-og7="workshop-adopt"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      workshop(page).locator('[data-og7="workshop-error"]')
    ).toContainText('modifications existantes sont préservées');
    expect(writes).toHaveLength(1);
    expect(state.value.proposal?.adoptedAt).toBeNull();
  });

  test('publication workshop readers see provenance and previews without generation or adoption controls', async ({
    page
  }) => {
    const { state, writes } = await fixtures(page, context, true, 'reader');
    state.value = {
      ...state.value,
      proposal: {
        ...state.value.proposal!,
        provenance: {
          simulated: false,
          provider: 'qualified-provider',
          model: 'qualified-model'
        }
      }
    };
    await page.goto(operationsPath());
    await expect(
      workshop(page).locator('[data-og7="workshop-provenance"]')
    ).toContainText('Fournisseur réel');
    await expect(
      workshop(page).locator('[data-og7="workshop-prepare"]')
    ).toHaveCount(0);
    await expect(
      workshop(page).locator('[data-og7="workshop-adopt"]')
    ).toHaveCount(0);
    await workshop(page).locator('[data-og7="workshop-preview"]').click();
    await expect(
      workshop(page).locator('[data-og7="workshop-variant"]')
    ).toHaveCount(1);
    expect(writes).toEqual([]);
  });
}

async function monitorFixtures(
  page: Page,
  context: Context,
  role: 'owner' | 'operator' | 'reader' = 'owner'
) {
  const fixture = await fixtures(page, context, true, role);
  fixture.base.options.edited.set(id, {
    sponsor_company_name: 'Partenaire synthétique',
    sponsor_contact_email: 'synthetic@example.invalid',
    sponsor_details_submitted_at: timestamp,
    sponsor_review_status: 'approved',
    public_display_consent: true
  });
  fixture.base.options.progressOverrides = {
    ...fixture.base.options.progressOverrides,
    reviewStatus: 'approved',
    publicationBlockers: [],
    website: {
      visible: false,
      held: true,
      canPublish: false,
      version: 'website-v1',
      blockers: []
    }
  };
  return fixture;
}

/** The individual monitor reads facts; the existing owners retain all mutations. */
export function registerPublicationMonitorTests(context: Context): void {
  test('publication monitor keeps an uncertain calendar replan available after closing and reopening the service drawer', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context, 'owner');
    const commitment = fixture.base.options.progressOverrides.commitment!;
    const facebook = commitment.obligations.find(
      (item) => item.channel === 'facebook'
    )!;
    const start = '2030-06-03T14:00:00.000Z';
    const next = '2030-06-04T14:00:00.000Z';
    const job = {
      id: '60000000-0000-4000-8000-000000000001',
      contributionId: id,
      state: 'review_ready' as const,
      requiresConfirmation: true,
      planDigest: 'c'.repeat(64),
      simulated: true,
      errorCode: null,
      obligationIds: [facebook.id],
      slots: [
        {
          id: 'facebook-option',
          obligationId: facebook.id,
          feedId: 'openg7:facebook' as const,
          publicationFormat: 'collective_text' as const,
          startsAt: start,
          timezone: 'America/Toronto',
          reason: 'Initial permitted option',
          canReplan: true
        }
      ]
    };
    fixture.state.value = {
      ...fixture.state.value,
      calendarAi: { available: true, partial: false, jobs: [job] }
    };
    const requests: CalendarAiReplanRequest[] = [];
    let replanned = false;
    await page.route(
      '**/api/admin/sponsorships/publication-workshop/calendar/replan',
      async (route) => {
        const request = route
          .request()
          .postDataJSON() as CalendarAiReplanRequest;
        requests.push(request);
        if (requests.length === 1) return route.abort('failed');
        expect(request).toEqual(requests[0]);
        replanned = true;
        fixture.state.value = {
          ...fixture.state.value,
          calendarAi: {
            available: true,
            partial: false,
            jobs: [
              {
                ...job,
                slots: job.slots.map((slot) => ({
                  ...slot,
                  id: 'facebook-new-option',
                  startsAt: next,
                  reason: 'New AI proposal',
                  canReplan: false
                }))
              }
            ]
          }
        };
        return route.fulfill({
          json: {
            ...fixture.state.value,
            calendarAi: {
              available: true,
              partial: false,
              jobs: [
                {
                  ...job,
                  state: 'queued',
                  slots: [],
                  planDigest: null,
                  simulated: null
                }
              ]
            }
          }
        });
      }
    );
    await page.goto(context.path('publication'));
    const row = monitor(page).locator(
      `[data-og7="publication-service"][data-og7-id="${facebook.id}"]`
    );
    const opener = row.locator('[data-og7="publication-service-details"]');
    await opener.click();
    const dialog = page.getByRole('dialog');
    const calendar = dialog.locator('[data-og7="publication-detail-calendar"]');
    await calendar.locator(':scope > summary').click();
    const chain = calendar.locator('[data-og7="publication-chain"]');
    await chain.locator('[data-og7="calendar-replan"]').click();
    await page.locator('[data-og7="confirm-action"]').click();
    await expect(
      chain.locator('[data-og7="calendar-reconcile"]')
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(row).toContainText('Résultat à vérifier');
    await opener.click();
    await expect(calendar).toBeVisible();
    await calendar.locator(':scope > summary').click();
    await expect(
      chain.locator('[data-og7="calendar-reconcile"]')
    ).toBeVisible();
    await chain.locator('[data-og7="calendar-reconcile"]').click();
    await expect(chain.locator('time')).toHaveAttribute('datetime', next);
    expect(replanned).toBe(true);
    expect(requests).toHaveLength(2);
    expect(fixture.writes).toHaveLength(0);
  });

  test('publication workspace keeps service selection and focus while docking, switching services and resizing', async ({
    page
  }, info) => {
    const fixture = await monitorFixtures(page, context, 'reader');
    await page.setViewportSize({ width: 2400, height: 1200 });
    await page.goto(context.path('publication'));
    const view = monitor(page);
    const rows = view.locator('[data-og7="publication-service"]');
    await expect(rows).toHaveCount(2);
    await expect(view.getByRole('rowgroup')).toHaveCount(3);
    const agreement = view.locator('[data-og7="publication-terms"]');
    const audit = view.locator('[data-og7="publication-analysis"]');
    const review = view.locator('[data-og7="publication-recorded-review"]');
    for (const disclosure of [agreement, audit, review]) {
      await expect(disclosure).toHaveJSProperty('open', false);
    }
    const first = rows
      .first()
      .locator('[data-og7="publication-service-details"]');
    const second = rows
      .last()
      .locator('[data-og7="publication-service-details"]');
    await first.click();
    const dialog = page.getByRole('dialog', {
      name: 'Détails de la prestation',
      exact: true
    });
    await expect(dialog).toHaveAttribute('aria-modal', 'false');
    await expect(rows.first()).toHaveAttribute('data-selected', 'true');
    const listBounds = (await rows.first().boundingBox())!;
    const panelBounds = (await dialog.boundingBox())!;
    expect(panelBounds.x).toBeGreaterThanOrEqual(
      listBounds.x + listBounds.width
    );
    await expect(first).toBeEnabled();
    await second.click();
    await expect(rows.last()).toHaveAttribute('data-selected', 'true');
    await expect(rows.first()).toHaveAttribute('data-selected', 'false');
    await expect(
      dialog.locator('[data-og7="publication-detail-calendar"]')
    ).toBeHidden();
    await page.screenshot({
      path: info.outputPath('publication-workspace-docked.png'),
      fullPage: true
    });
    expect(
      (
        await new AxeBuilder({ page })
          .include('[data-og7="dossier-content"]')
          .analyze()
      ).violations
    ).toEqual([]);
    await page.setViewportSize({ width: 900, height: 900 });
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(await dialog.evaluate((element) => element.matches(':modal'))).toBe(
      true
    );
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(second).toBeFocused();
    await page.setViewportSize({ width: 2400, height: 1200 });
    await second.click();
    await expect(dialog).toHaveAttribute('aria-modal', 'false');
    await first.focus();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(second).toBeFocused();
    expect(fixture.writes).toEqual([]);
  });

  for (const [locale, width, theme] of [
    ['fr-CA', 1536, 'mineral'],
    ['en', 390, 'night'],
    ['fr-CA', 320, 'graphite']
  ] as const) {
    test(`publication service drawer stays compact and keyboard accessible in ${locale} at ${width}px ${theme}`, async ({
      page
    }, testInfo) => {
      const fixture = await monitorFixtures(page, context, 'reader');
      await page.addInitScript(
        ({ language, theme }) => {
          localStorage.setItem('openg7.language', language);
          localStorage.setItem(
            'openg7.pilotage.appearance.v1',
            JSON.stringify({ theme, system: false })
          );
        },
        { language: locale, theme }
      );
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(context.path('publication'));
      const commitment = fixture.base.options.progressOverrides.commitment!;
      const facebook = commitment.obligations.find(
        (obligation) => obligation.channel === 'facebook'
      )!;
      const row = monitor(page).locator(
        `[data-og7="publication-service"][data-og7-id="${facebook.id}"]`
      );
      const opener = row.locator('[data-og7="publication-service-details"]');
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', {
        name: locale === 'en' ? 'Service details' : 'Détails de la prestation',
        exact: true
      });
      const detail = dialog.locator('[data-og7="publication-monitor-details"]');
      await expect(detail).toBeVisible();
      const close = dialog.getByRole('button', {
        name: locale === 'en' ? 'Close details' : 'Fermer les détails',
        exact: true
      });
      await expect(close).toBeFocused();
      const identity = detail.locator(
        '[data-og7="publication-detail-identity"]'
      );
      await expect(identity).toBeVisible();
      await expect(identity).toContainText('Partenaire synthétique');
      await expect(identity).toContainText('DEMO-401');
      await expect(identity).toContainText('OpenG7');
      await expect(identity).toContainText('Passage 1 / 1');
      const sections = ['content', 'preparation', 'evidence'] as const;
      for (const section of sections) {
        const disclosure = detail.locator(
          `[data-og7="publication-detail-${section}"]`
        );
        await expect(disclosure).toHaveJSProperty('open', false);
        await expect(disclosure.locator(':scope > summary')).toBeVisible();
      }
      await expect(
        detail.locator(
          '[data-og7="publication-service-warning"][data-og7-id="preparation_simulated"]'
        )
      ).toBeVisible();
      const action = detail.locator('[data-og7="publication-service-action"]');
      await expect(action).toHaveCount(1);
      await expect(action).toBeHidden();
      const calendar = detail.locator(
        '[data-og7="publication-detail-calendar"]'
      );
      await expect(calendar).toHaveJSProperty('open', false);
      await expect(calendar.locator(':scope > summary')).toBeVisible();
      await dialog.screenshot({
        path: testInfo.outputPath(
          `publication-service-drawer-${locale}-${width}-${theme}.png`
        ),
        animations: 'disabled'
      });
      expect(
        (await new AxeBuilder({ page }).include('dialog[open]').analyze())
          .violations
      ).toEqual([]);
      for (const section of sections) {
        const disclosure = detail.locator(
          `[data-og7="publication-detail-${section}"]`
        );
        const summary = disclosure.locator(':scope > summary');
        await summary.focus();
        await page.keyboard.press('Enter');
        await expect(disclosure).toHaveJSProperty('open', true);
        await expect(summary).toBeFocused();
      }
      await expect(
        detail.locator('[data-og7="publication-detail-content"]')
      ).toContainText('Une reconnaissance préparée à examiner.');
      await expect(action).toBeVisible();
      await expect(action).toBeEnabled();
      expect(fixture.writes).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(detail).toBeVisible();
      for (const section of sections) {
        await expect(
          detail.locator(`[data-og7="publication-detail-${section}"]`)
        ).toHaveJSProperty('open', false);
      }
      await openPublicationServiceDetailSection(page, 'content');
      await page.keyboard.press('Escape');
      const websiteId = commitment.obligations.find(
        (obligation) => obligation.channel === 'website'
      )!.id;
      const website = monitor(page)
        .locator(`[data-og7="publication-service"][data-og7-id="${websiteId}"]`)
        .locator('[data-og7="publication-service-details"]');
      await website.click();
      await expect(calendar).toBeHidden();
      for (const section of sections) {
        await expect(
          detail.locator(`[data-og7="publication-detail-${section}"]`)
        ).toHaveJSProperty('open', false);
      }
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1
        )
      ).toBe(true);
      const bounds = await dialog.boundingBox();
      expect(bounds).not.toBeNull();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
      expect(fixture.writes).toEqual([]);
    });
  }

  for (const [locale, width, observedAt] of [
    ['fr-CA', 1536, '2030-06-02T15:42:00.000Z'],
    ['en', 390, null]
  ] as const) {
    test(`publication service drawer separates qualified delivery from current visibility in ${locale} at ${width}px`, async ({
      page
    }, testInfo) => {
      const fixture = await monitorFixtures(page, context, 'reader');
      const commitment = fixture.base.options.progressOverrides.commitment!;
      const obligation = commitment.obligations.find(
        (item) => item.channel === 'facebook'
      )!;
      const evidenceId = '10000000-0000-4000-8000-000000000460';
      fixture.base.options.progressOverrides = {
        ...fixture.base.options.progressOverrides,
        commitment: {
          ...commitment,
          obligations: commitment.obligations.map((item) =>
            item.id === obligation.id
              ? {
                  ...item,
                  state: 'fulfilled',
                  fulfilmentEvidenceId: evidenceId
                }
              : item
          )
        },
        qualifiedFulfilmentEvidenceIds: [evidenceId],
        fulfilmentEvidence: [
          {
            id: evidenceId,
            obligationId: obligation.id,
            deliveryId: null,
            channel: obligation.channel,
            target: obligation.target,
            provenance: 'provider_verified',
            deliveredAt: timestamp,
            externalPostUrl: 'https://example.invalid/qualified-delivery',
            visibility: observedAt ? 'changed' : 'unknown',
            visibilityObservedAt: observedAt
          }
        ]
      };
      await page.addInitScript(
        (language) => localStorage.setItem('openg7.language', language),
        locale
      );
      await page.setViewportSize({ width, height: 900 });
      await page.goto(context.path('publication'));
      const row = monitor(page).locator(
        `[data-og7="publication-service"][data-og7-id="${obligation.id}"]`
      );
      await expect(row).toHaveAttribute('data-state', 'delivered');
      const opener = row.locator('[data-og7="publication-service-details"]');
      await opener.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog', {
        name: locale === 'en' ? 'Service details' : 'Détails de la prestation',
        exact: true
      });
      const detail = dialog.locator('[data-og7="publication-monitor-details"]');
      const evidence = detail.locator(
        '[data-og7="publication-detail-evidence"]'
      );
      const proof = detail.locator('[data-og7="publication-monitor-proof"]');
      const summary = detail.locator(
        '[data-og7="publication-detail-proof-summary"]'
      );
      await expect(evidence).toHaveJSProperty('open', false);
      await expect(proof).toBeHidden();
      await expect(summary).toBeHidden();
      await evidence.locator(':scope > summary').click();
      await expect(summary).toBeVisible();
      const dateFormat = new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'America/Toronto'
      });
      await expect(summary).toContainText(
        dateFormat.format(new Date(timestamp))
      );
      if (observedAt) {
        await expect(summary).toContainText('Visibilité modifiée');
        await expect(summary).toContainText(
          dateFormat.format(new Date(observedAt))
        );
      } else {
        await expect(summary).toContainText(
          'No dated observation is available. Current visibility still needs verification.'
        );
      }
      await expect(
        detail.locator('[data-og7="publication-service-action"]')
      ).toHaveCount(0);
      await dialog.screenshot({
        path: testInfo.outputPath(
          `publication-service-drawer-evidence-${locale}-${width}.png`
        ),
        animations: 'disabled'
      });
      await expect(evidence).toHaveJSProperty('open', true);
      await expect(proof).toBeVisible();
      await expect(proof).toContainText(evidenceId);
      await expect(proof.getByRole('link')).toHaveAttribute(
        'href',
        'https://example.invalid/qualified-delivery'
      );
      await expect(detail.locator('a[href*="/campaigns?"]')).toHaveAttribute(
        'href',
        `/admin/fundraiser/campaigns?sponsorshipId=${id}&obligationId=${obligation.id}`
      );
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();
      expect(fixture.writes).toEqual([]);
    });
  }

  for (const theme of ['mineral', 'night', 'graphite'] as const)
    for (const [locale, width] of [
      ['fr-CA', 1440],
      ['en', 390]
    ] as const) {
      test(`publication monitor replaces the old workshop with compact real services in ${theme} ${locale} at ${width}px`, async ({
        page
      }, testInfo) => {
        const fixture = await monitorFixtures(page, context, 'reader');
        await page.addInitScript(
          ({ language, theme }) => {
            localStorage.setItem('openg7.language', language);
            localStorage.setItem(
              'openg7.pilotage.appearance.v1',
              JSON.stringify({ theme, system: false })
            );
          },
          { language: locale, theme }
        );
        await page.setViewportSize({ width, height: 1000 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(context.path('publication'));
        const view = monitor(page);
        await expect(view).toBeVisible();
        await expect(
          view.locator('[data-og7="publication-service"]')
        ).toHaveCount(2);
        await expect(
          view.locator(
            '[data-og7="publication-service"][data-state="proposal"]'
          )
        ).toHaveCount(2);
        await expect(
          view.getByRole('heading', {
            name: 'Publication',
            exact: true
          })
        ).toBeVisible();
        await expect(
          view.locator('[data-og7="publication-delivery-progress"] progress')
        ).toHaveAttribute('value', '0');
        await expect(
          view.locator('[data-og7="publication-delivery-progress"] progress')
        ).toHaveAttribute('max', '2');
        for (const oldHook of [
          'publication-workshop',
          'publication-advanced',
          'publication-administrative-controls',
          'publication-contract-history',
          'dossier-publication-editor'
        ])
          await expect(view.locator(`[data-og7="${oldHook}"]`)).toHaveCount(0);
        await expect(view.locator('input, textarea, select')).toHaveCount(0);
        await expect(
          view.locator(
            '[data-og7="workshop-prepare"], [data-og7="workshop-adopt"]'
          )
        ).toHaveCount(0);
        await expect(
          view.locator('[data-state="collective_review"]')
        ).toHaveCount(0);
        for (const service of await view
          .locator('[data-og7="publication-service"]')
          .all()) {
          await expect(
            service.locator('[data-og7="publication-service-details"]')
          ).toHaveCount(1);
          await expect(
            service.locator('[data-og7="publication-service-details"]')
          ).toHaveAccessibleName(/\S/);
        }
        expect(fixture.writes).toEqual([]);
        await expect(
          view.locator('[data-og7="publication-analysis"]')
        ).not.toHaveAttribute('open', '');
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-og7="publication-monitor"]')
              .analyze()
          ).violations
        ).toEqual([]);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1
          )
        ).toBe(true);
        const refresh = view.locator(
          '[data-og7="publication-monitor-refresh"]'
        );
        await openPublicationAnalysis(page);
        await refresh.focus();
        await expect(refresh).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(
          view.locator('[data-og7="publication-service"]')
        ).toHaveCount(2);
        expect(fixture.writes).toEqual([]);
        await view.screenshot({
          path: testInfo.outputPath(
            `publication-monitor-${theme}-${locale}-${width}.png`
          )
        });
        await view
          .locator('[data-og7="publication-service-details"]')
          .first()
          .click();
        await openPublicationServiceDetailSection(page, 'preparation');
        await page
          .locator(
            '[data-og7="publication-monitor-details"] [data-og7="publication-service-action"]'
          )
          .click();
        await expect(page).toHaveURL(operationsPath());
        await expect(
          page.locator('[data-og7="publication-owner"]')
        ).toBeVisible();
        expect(fixture.writes).toEqual([]);
      });
    }

  test('publication monitor shows observed preparation without fabricated delivery progress', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    fixture.state.value = {
      ...fixture.state.value,
      proposal: null,
      history: [],
      mission: {
        ...fixture.state.value.mission!,
        status: 'running',
        delivery: 'acknowledged'
      },
      canAdopt: false
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator('[data-og7="publication-service"][data-state="preparing"]')
    ).toHaveCount(2);
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveAttribute('value', '0');
    await expect(view).toContainText(/préparation/i);
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor treats collective review as exact recorded queue membership and preserves the return context', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    const commitment = fixture.base.options.progressOverrides.commitment!;
    const obligation = commitment.obligations.find(
      (item) => item.channel === 'facebook'
    )!;
    fixture.desk.orders = [
      {
        contributionId: id,
        reference: 'DEMO-401',
        companyName: 'Partenaire synthétique',
        amountMinor: '25000',
        currency: 'CAD',
        commitmentId: commitment.id,
        commitmentVersion: commitment.version,
        paidAt: timestamp,
        delivered: 0,
        total: 1,
        adminUrl: context.path('publication'),
        services: [
          {
            id: obligation.id,
            contributionId: id,
            reference: 'DEMO-401',
            companyName: 'Partenaire synthétique',
            paidAt: timestamp,
            channel: 'facebook',
            target: 'openg7',
            ordinal: 1,
            quantity: 1,
            format: 'collective_text',
            obligationState: 'pending',
            timing: null,
            preparation: {
              status: 'ready',
              version: 'service-v1',
              approvedAt: null,
              blockers: []
            },
            workflow: {
              obligationId: obligation.id,
              channel: 'facebook',
              target: 'openg7',
              ordinal: 1,
              state: 'action_required',
              responsibility: 'admin',
              reason: 'publication_preparation_required',
              deliveryId: null,
              scheduledAt: null
            },
            content: {
              title: 'Titre synthétique',
              body: 'Contenu synthétique à examiner'
            },
            proof: null,
            adminUrl: context.path('publication'),
            stage: 'to_review',
            blocked: false,
            blockers: [],
            preparationOrigin: 'funding',
            preflightLink: 'unverified',
            reviewUrl: `/admin/fundraiser/preflight?sponsorshipId=${id}&obligationId=${obligation.id}`
          }
        ]
      }
    ];
    await page.goto(context.path('publication'));
    const row = monitor(page).locator(
      `[data-og7="publication-service"][data-og7-id="${obligation.id}"]`
    );
    await expect(row).toHaveAttribute('data-state', 'collective_review');
    await expect(
      monitor(page).locator(
        '[data-og7="publication-service"][data-state="collective_review"]'
      )
    ).toHaveCount(1);
    await row.locator('[data-og7="publication-service-details"]').click();
    await openPublicationServiceDetailSection(page, 'preparation');
    const action = page.locator(
      '[data-og7="publication-monitor-details"] [data-og7="publication-service-action"]'
    );
    await action.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin\/fundraiser\/preflight\?view=desk/);
    const target = new URL(page.url());
    expect(target.searchParams.get('reviewReturn')).toBe(obligation.id);
    expect(target.searchParams.get('publicationReturn')).toBe(id);
    expect(target.searchParams.has('sponsorshipId')).toBe(false);
    await expect(
      page.locator(
        `[data-og7="preflight-desk-service"][data-og7-id="${obligation.id}"]`
      )
    ).toHaveAttribute('data-context', 'true');
    await page.locator('[data-og7="publication-return"]').first().click();
    await expect(page).toHaveURL(
      new RegExp(`sponsorshipId=${id}.*tab=publication`)
    );
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor exposes obsolete proposals as exceptions without adoption', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    const outdated = { ...fixture.state.value.proposal!, obsolete: true };
    fixture.state.value = {
      ...fixture.state.value,
      proposal: outdated,
      history: [outdated],
      canAdopt: false
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator('[data-og7="publication-service"][data-state="obsolete"]')
    ).toHaveCount(2);
    await expect(view).toContainText(/obsolète/i);
    await expect(
      view.locator('[data-og7="publication-steps"] li').first()
    ).toHaveAttribute('data-state', 'attention');
    await expect(view.locator('[data-og7="workshop-adopt"]')).toHaveCount(0);
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor distinguishes a disabled preparation service from an unavailable read', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    fixture.state.value = {
      ...fixture.state.value,
      enabled: false,
      proposal: null,
      history: [],
      mission: null,
      canAdopt: false,
      canPrepare: false
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator('[data-og7="publication-service"][data-state="disabled"]')
    ).toHaveCount(2);
    await expect(
      view.locator('[data-og7="publication-monitor-error"]')
    ).toHaveCount(0);
    fixture.state.readStatus = 503;
    await openPublicationAnalysis(page);
    await view.locator('[data-og7="publication-monitor-refresh"]').click();
    await expect(
      view.locator('[data-og7="publication-monitor-error"]')
    ).toBeVisible();
    await expect(
      view.locator('[data-og7="publication-monitor-empty"]')
    ).toHaveCount(0);
    await expect(view.locator('[data-og7="publication-service"]')).toHaveCount(
      2
    );
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor retains known proposal facts on transient errors and clears them when access is denied', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context, 'reader');
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator('[data-og7="publication-service"][data-state="proposal"]')
    ).toHaveCount(2);
    fixture.state.readStatus = 503;
    await openPublicationAnalysis(page);
    await view.locator('[data-og7="publication-monitor-refresh"]').click();
    await expect(
      view.locator('[data-og7="publication-monitor-error"]')
    ).toBeVisible();
    await expect(
      view.locator('[data-og7="publication-service"][data-state="proposal"]')
    ).toHaveCount(2);
    await view
      .locator('[data-og7="publication-service-details"]')
      .first()
      .click();
    const detail = page.locator('[data-og7="publication-monitor-details"]');
    await expect(
      detail.locator('[data-og7="publication-detail-stale"]')
    ).toBeVisible();
    for (const section of ['content', 'preparation', 'evidence']) {
      await expect(
        detail.locator(`[data-og7="publication-detail-${section}"]`)
      ).toHaveJSProperty('open', false);
    }
    await page.keyboard.press('Escape');
    fixture.state.readStatus = 403;
    await view.locator('[data-og7="publication-monitor-refresh"]').click();
    await expect(
      view.locator('[data-og7="publication-monitor-error"]')
    ).toContainText(/droits|accès/i);
    await expect(
      view.locator('[data-og7="publication-service"][data-state="proposal"]')
    ).toHaveCount(0);
    await expect(view).not.toContainText('Présentation synthétique');
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor counts contractual passages and only their exact qualified evidence', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    const original = fixture.base.options.progressOverrides.commitment!;
    const facebook = original.obligations.find(
      (item) => item.channel === 'facebook'
    )!;
    const evidenceId = '10000000-0000-4000-8000-000000000601';
    const secondPassage = {
      ...facebook,
      id: '10000000-0000-4000-8000-000000000602',
      ordinal: 2
    };
    const thirdPassage = {
      ...facebook,
      id: '10000000-0000-4000-8000-000000000603',
      ordinal: 3
    };
    fixture.base.options.progressOverrides = {
      ...fixture.base.options.progressOverrides,
      commitment: {
        ...original,
        obligations: original.obligations
          .map((item) =>
            item.id === facebook.id
              ? {
                  ...item,
                  state: 'fulfilled' as const,
                  fulfilmentEvidenceId: evidenceId
                }
              : item
          )
          .concat([secondPassage, thirdPassage])
      },
      fulfilmentEvidence: [
        {
          id: evidenceId,
          obligationId: facebook.id,
          deliveryId: '10000000-0000-4000-8000-000000000604',
          channel: 'facebook',
          target: 'openg7',
          provenance: 'provider_acknowledged',
          deliveredAt: timestamp,
          externalPostUrl: 'https://example.invalid/qualified-publication',
          visibility: 'unknown',
          visibilityObservedAt: null
        }
      ],
      qualifiedFulfilmentEvidenceIds: [evidenceId],
      publicationCompletion: { done: 1, total: 4 },
      publicationWorkflow: {
        state: 'waiting',
        responsibility: 'platform',
        reason: 'publication_scheduled',
        obligations: [
          {
            obligationId: secondPassage.id,
            channel: 'facebook',
            target: 'openg7',
            ordinal: 2,
            state: 'waiting',
            responsibility: 'platform',
            reason: 'publication_scheduled',
            deliveryId: '10000000-0000-4000-8000-000000000606',
            scheduledAt: '2030-06-04T14:00:00Z'
          }
        ]
      },
      publications: [
        {
          id: '10000000-0000-4000-8000-000000000605',
          obligationId: secondPassage.id,
          channel: 'facebook',
          target: 'openg7',
          status: 'approved',
          batchStatus: null,
          slotStatus: null,
          deliveryId: '10000000-0000-4000-8000-000000000606',
          deliveryStatus: 'approved',
          deliveryMode: 'live',
          scheduledAt: '2030-06-04T14:00:00Z',
          publishedAt: null
        }
      ]
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(view.locator('[data-og7="publication-service"]')).toHaveCount(
      4
    );
    await expect(
      view.locator(
        `[data-og7="publication-service"][data-og7-id="${facebook.id}"]`
      )
    ).toHaveAttribute('data-state', 'delivered');
    await expect(
      view.locator(
        `[data-og7="publication-service"][data-og7-id="${secondPassage.id}"]`
      )
    ).toHaveAttribute('data-state', 'scheduled');
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveAttribute('value', '1');
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveAttribute('max', '4');
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor never counts an approved or simulated publication as a delivery', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    const facebook =
      fixture.base.options.progressOverrides.commitment!.obligations.find(
        (item) => item.channel === 'facebook'
      )!;
    fixture.base.options.progressOverrides = {
      ...fixture.base.options.progressOverrides,
      publicationCompletion: { done: 1, total: 2 },
      publications: [
        {
          id: '10000000-0000-4000-8000-000000000607',
          obligationId: facebook.id,
          channel: 'facebook',
          target: 'openg7',
          status: 'approved',
          batchStatus: null,
          slotStatus: null,
          deliveryId: '10000000-0000-4000-8000-000000000608',
          deliveryStatus: 'published',
          deliveryMode: 'mock',
          scheduledAt: timestamp,
          publishedAt: timestamp
        }
      ]
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator(
        `[data-og7="publication-service"][data-og7-id="${facebook.id}"]`
      )
    ).toHaveAttribute('data-state', 'simulated');
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveAttribute('value', '0');
    await expect(
      view.locator('[data-og7="publication-service"][data-state="delivered"]')
    ).toHaveCount(0);
    expect(fixture.writes).toEqual([]);
  });

  test('publication monitor keeps simulated preparation warnings in audit without routing to Finances', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context, 'reader');
    const mutations: string[] = [];
    page.on('request', (request) => {
      if (
        new URL(request.url()).pathname.startsWith('/api/admin/') &&
        !['GET', 'HEAD', 'OPTIONS'].includes(request.method())
      )
        mutations.push(
          `${request.method()} ${new URL(request.url()).pathname}`
        );
    });
    await page.goto(context.path('publication'));
    const initialUrl = page.url();
    const view = monitor(page);
    const attention = view.locator('[data-og7="publication-monitor-blockers"]');
    const analysis = view.locator('[data-og7="publication-analysis"]');
    await expect(analysis).not.toHaveAttribute('open', '');
    await expect(attention).toBeHidden();
    await openPublicationAnalysis(page);
    await expect(attention).toContainText(/simul/i);
    await expect(attention.locator('a[href*="tab=billing"]')).toHaveCount(0);
    await expect(attention.getByRole('button')).toHaveCount(0);
    await expect(analysis).toHaveAttribute('open', '');
    await expect(page).toHaveURL(initialUrl);
    await expect(
      view.locator('[data-og7="publication-service"][data-state="proposal"]')
    ).toHaveCount(2);
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveAttribute('value', '0');
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveAttribute('max', '2');
    expect(fixture.writes).toEqual([]);
    expect(mutations).toEqual([]);
  });

  for (const [language, width] of [
    ['fr-CA', 1280],
    ['en', 390]
  ] as const) {
    test(`publication service groups pending Web review aliases while keeping missing public text separate from media in ${language}`, async ({
      page
    }) => {
      const fixture = await monitorFixtures(page, context, 'operator');
      const original = fixture.base.options.progressOverrides.commitment!;
      const web = {
        ...original.obligations.find((item) => item.channel === 'website')!,
        state: 'blocked' as const,
        blockedReason: 'review_pending_review'
      };
      const preparationBlockers = [
        'sponsor_review_required',
        'moderation_review_required',
        'presentation_missing',
        'obligation_blocked',
        'publication_blocked'
      ];
      fixture.base.options.edited.set(id, {
        sponsor_review_status: 'pending_review',
        sponsor_public_summary: null
      });
      fixture.base.options.progressOverrides = {
        ...fixture.base.options.progressOverrides,
        reviewStatus: 'pending_review',
        commitment: { ...original, obligations: [web] },
        publicationBlockers: ['review', 'media'],
        publications: [],
        publicationCompletion: { done: 0, total: 1 }
      };
      fixture.state.value = {
        ...fixture.state.value,
        mission: null,
        proposal: null,
        history: [],
        canPrepare: false,
        canAdopt: false
      };
      fixture.desk.orders = [
        {
          contributionId: id,
          reference: 'DEMO-401',
          companyName: 'Partenaire synthétique',
          amountMinor: '25000',
          currency: 'CAD',
          commitmentId: original.id,
          commitmentVersion: original.version,
          paidAt: timestamp,
          delivered: 0,
          total: 1,
          adminUrl: context.path('publication'),
          services: [
            {
              id: web.id,
              contributionId: id,
              reference: 'DEMO-401',
              companyName: 'Partenaire synthétique',
              paidAt: timestamp,
              channel: 'website',
              target: 'openg7',
              ordinal: 1,
              quantity: 1,
              format: null,
              obligationState: 'blocked',
              timing: null,
              preparation: {
                status: 'incomplete',
                version: 'service-v1',
                approvedAt: null,
                blockers: preparationBlockers
              },
              workflow: {
                obligationId: web.id,
                channel: 'website',
                target: 'openg7',
                ordinal: 1,
                state: 'blocked',
                responsibility: 'admin',
                reason: 'publication_blocked',
                deliveryId: null,
                scheduledAt: null
              },
              content: { title: '', body: '' },
              proof: null,
              adminUrl: context.path('publication'),
              stage: 'to_prepare',
              blocked: true,
              blockers: preparationBlockers,
              preparationOrigin: 'funding',
              preflightLink: 'unverified',
              reviewUrl: `/admin/fundraiser/preflight?sponsorshipId=${id}&obligationId=${web.id}`
            }
          ]
        }
      ];
      const deskResponse: PreflightDeskResponse = {
        generatedAt: timestamp,
        orders: fixture.desk.orders,
        pagination: {
          page: 1,
          pageSize: 50,
          totalItems: 1,
          totalPages: 1,
          hasPreviousPage: false,
          hasNextPage: false
        },
        summary: {
          total: 1,
          toPrepare: 1,
          toReview: 0,
          toDeliver: 0,
          delivered: 0,
          excludedAdjusted: 0,
          orders: 1,
          scope: 'recorded_promised_services',
          preflightLink: 'unverified'
        }
      };
      await page.route('**/api/admin/preflight/desk?**', (route) =>
        route.fulfill({ json: deskResponse })
      );
      await page.addInitScript(
        (locale) => localStorage.setItem('openg7.language', locale),
        language
      );
      await page.setViewportSize({ width, height: 1000 });
      await page.goto(context.path('publication'));
      const initialUrl = page.url();
      const row = monitor(page).locator(
        `[data-og7="publication-service"][data-og7-id="${web.id}"]`
      );
      await expect(row).toHaveAttribute('data-state', 'exception');
      await row.locator('[data-og7="publication-service-details"]').click();
      const detail = page.locator('[data-og7="publication-monitor-details"]');
      const warnings = detail.locator(
        '[data-og7="publication-service-warning"]'
      );
      await expect(warnings).toHaveCount(3);
      expect(
        (
          await warnings.evaluateAll((elements) =>
            elements.map((element) => element.getAttribute('data-og7-id'))
          )
        ).sort()
      ).toEqual(
        ['review_and_moderation', 'media', 'presentation_missing'].sort()
      );
      await expect(
        detail.locator(
          '[data-og7="publication-service-warning"][data-og7-id="review_and_moderation"]'
        )
      ).toHaveText(
        language === 'en'
          ? 'Sponsor review and moderation are pending.'
          : 'La revue et la modération du commanditaire sont attendues.'
      );
      const presentation = detail.locator(
        '[data-og7="publication-service-warning"][data-og7-id="presentation_missing"]'
      );
      await expect(presentation).toHaveText(
        language === 'en'
          ? 'The public presentation text is missing.'
          : 'Le texte de présentation publique est manquant.'
      );
      await expect(presentation).not.toContainText(/photo|média|media|image/i);
      await expect(
        detail.locator(
          '[data-og7="publication-service-warning"][data-og7-id="media"]'
        )
      ).toContainText(language === 'en' ? 'media' : 'média');
      await expect(
        monitor(page).locator(
          '[data-og7="publication-delivery-progress"] progress'
        )
      ).toHaveAttribute('value', '0');
      await expect(page).toHaveURL(initialUrl);
      expect(fixture.writes).toEqual([]);
    });
  }

  test('publication monitor has an explicit empty state when no publication is promised', async ({
    page
  }) => {
    const fixture = await monitorFixtures(page, context);
    const original = fixture.base.options.progressOverrides.commitment!;
    fixture.base.options.progressOverrides = {
      ...fixture.base.options.progressOverrides,
      commitment: {
        ...original,
        obligations: [],
        offer: { ...original.offer!, benefits: [] }
      },
      publications: [],
      publicationCompletion: { done: 0, total: 0 }
    };
    fixture.state.value = {
      ...fixture.state.value,
      proposal: null,
      history: [],
      mission: null
    };
    await page.goto(context.path('publication'));
    const view = monitor(page);
    await expect(
      view.locator('[data-og7="publication-monitor-empty"]')
    ).toBeVisible();
    await expect(view.locator('[data-og7="publication-service"]')).toHaveCount(
      0
    );
    await expect(
      view.locator('[data-og7="publication-delivery-progress"] progress')
    ).toHaveCount(0);
    await expect(
      view.locator('[data-og7="publication-monitor-error"]')
    ).toHaveCount(0);
    expect(fixture.writes).toEqual([]);
  });
}
