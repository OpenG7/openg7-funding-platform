import assert from 'node:assert/strict';
import test from 'node:test';

import { buildAdminAssistantFinancialOverview } from '../dist/apps/funding-api/src/admin-assistant/attention.service.js';
import {
  getAdminDashboard,
  getAdminDashboardOverview
} from '../dist/apps/funding-api/src/fund-contributions.repository.js';

test('a dashboard without PostgreSQL reports unavailable data instead of a confirmed empty fund', async () => {
  const result = await getAdminDashboard(null);
  assert.equal(result.data_available, false);
});

test('the dashboard overview and financial view omit private rows and retain unavailable states', async () => {
  const sql = [];
  const pool = {
    query: async (q) => {
      sql.push(q);
      return { rows: [] };
    }
  };
  assert.equal((await getAdminDashboardOverview(null)).data_available, false);
  const overview = await getAdminDashboardOverview(pool);
  assert.equal('recent_contributions' in overview, false);
  assert.ok(sql.every((q) => !q.includes('AS payment_status')));
  sql.length = 0;
  const financial = await buildAdminAssistantFinancialOverview(pool);
  assert.deepEqual(Object.keys(financial).sort(), [
    'financialSummary',
    'generatedAt'
  ]);
  assert.equal(financial.financialSummary.currency, 'CAD');
  assert.equal(sql.length, 1);
  assert.match(sql[0], /AS total_received/);
  await assert.rejects(
    buildAdminAssistantFinancialOverview(null),
    /unavailable/
  );
});
