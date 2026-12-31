import {
  definePublicPageSuite,
  publicJourneyProjects
} from './ui/playwright-fixtures.config.mjs';

export default definePublicPageSuite({
  testMatch: [
    'builders-public.spec.ts',
    'public-journeys.spec.ts',
    'funding-tailwind.spec.ts',
    'support-page.spec.ts',
    'support-resources.spec.ts',
    'refund-policy.spec.ts',
    'public-progress.spec.ts'
  ],
  outputDir: '../test-results/public-journeys',
  projects: publicJourneyProjects()
});
