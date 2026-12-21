import assert from 'node:assert/strict';
import test from 'node:test';

import {
  prepare,
  repairPreview,
  repair,
  guardEligibility
} from '../dist/apps/funding-api/src/publication-automation/planning.js';
import { sourceMessage } from '../dist/apps/funding-api/src/publication-automation/sources.js';
import { PublicationAutomationError } from '../dist/apps/funding-api/src/publication-automation/policy.js';
import {
  editorialBudget,
  publicationCopy,
  sandboxSignatures
} from '../dist/apps/funding-api/src/publication-automation/sandbox-publication.js';

const feed = {
  id: 'openg7:facebook',
  paused: true,
  configured: false,
  autoPrepare: true,
  timezone: 'UTC',
  weekdays: [0, 1, 2, 3, 4, 5, 6],
  localTime: '10:00',
  capacity: 3,
  horizonDays: 1
};
const now = new Date('2099-01-01T09:00:00Z');
const planningLockSql = 'SELECT pg_advisory_xact_lock(hashtextextended($1,0))';
const source = {
  id: 'draft-retained',
  contribution_id: 'sponsor-retained',
  title: 'Merci à Exemple',
  body: 'Une contribution publique.',
  disclosure_text: 'Commandite rémunérée.',
  feed_target: 'openg7',
  channel: 'facebook'
};
const facts = {
  id: source.contribution_id,
  sponsor_company_name: 'Exemple',
  status: 'paid',
  public_display_consent: true,
  sponsor_review_status: 'approved',
  sponsor_feed_status: 'planned',
  destination_eligible: true,
  review_changed: false
};
const media = {
  id: 'approved-photo',
  url: '/api/public/sponsor-media/approved-photo',
  alt: 'Photo approuvée',
  key: 'private/approved-photo',
  hash: 'approved-hash',
  usage: {
    state: 'confirmed',
    channels: ['website', 'facebook', 'linkedin'],
    targets: ['openg7', 'openg20'],
    transformations: ['technical'],
    credit: null,
    restrictions: null
  },
  restrictionsReviewed: false,
  version: '2099-01-01 08:00:00.123456+00'
};
const delivery = {
  id: 'delivery',
  feed_id: feed.id,
  batch_id: 'batch',
  kind: 'sponsorship',
  status: 'draft',
  auto_managed: true,
  version: 4,
  scheduled_at: new Date('2099-01-01T10:00:00Z'),
  message: 'Human text',
  source_snapshot: [],
  media_id: media.id,
  media_snapshot: { ...media, hash: 'approved-hash' },
  approved_at: null,
  approved_by: null,
  account_id: '',
  mode: 'mock'
};

function database(resolve) {
  const calls = [];
  let active = false;
  let connections = 0;
  let releases = 0;
  const query = async (owner, sql, parameters = []) => {
    calls.push({ owner, sql, parameters });
    if (sql === 'BEGIN') {
      assert.equal(active, false);
      active = true;
      return { rows: [], rowCount: 0 };
    }
    if (sql === 'COMMIT' || sql === 'ROLLBACK') {
      assert.equal(active, true);
      active = false;
      return { rows: [], rowCount: 0 };
    }
    if (sql === planningLockSql) {
      assert.equal(owner, 'client');
      assert.equal(active, true);
      assert.equal(calls.at(-2).sql, 'BEGIN');
      assert.deepEqual(parameters, [`publication-planning:${feed.id}`]);
      return { rows: [], rowCount: 1 };
    }
    if (sql.startsWith('INSERT INTO admin_audit_log'))
      return { rows: [], rowCount: 1 };
    const rows = await resolve(sql, parameters, owner);
    assert.ok(Array.isArray(rows), `Unexpected query: ${sql}`);
    return { rows, rowCount: rows.length };
  };
  const client = {
    query: (sql, parameters) => query('client', sql, parameters),
    release() {
      assert.equal(active, false);
      releases++;
    }
  };
  const pool = {
    query: (sql, parameters) => query('pool', sql, parameters),
    async connect() {
      connections++;
      return client;
    }
  };
  return {
    pool,
    client,
    calls,
    get active() {
      return active;
    },
    get connections() {
      return connections;
    },
    get releases() {
      return releases;
    },
    audits() {
      return calls
        .filter((c) => c.sql.startsWith('INSERT INTO admin_audit_log'))
        .map(({ owner, parameters: [actor, action, id, metadata] }) => ({
          owner,
          actor,
          action,
          id,
          metadata: JSON.parse(metadata)
        }));
    }
  };
}

function context(db, command = async () => ({})) {
  return {
    pool: db.pool,
    env: {},
    async feeds(client) {
      assert.ok(client === db.client || client === db.pool);
      return [feed];
    },
    command
  };
}

function preparationDb({
  job = null,
  overdue = [],
  members = [],
  candidates = [source]
} = {}) {
  const assigned = new Set();
  return database((sql, parameters) => {
    if (sql.includes('/* preparation_')) return [];
    if (
      sql.startsWith(
        'SELECT DISTINCT s.starts_at,r.batch_id FROM calendar_ai_reservations'
      )
    )
      return [];
    if (sql.startsWith('SELECT DISTINCT draft.contribution_id')) return [];
    if (sql.startsWith('SELECT delivery.id FROM publication_deliveries'))
      return [];
    if (sql.startsWith('SELECT c.id FROM fund_contributions'))
      return [...members, ...candidates].map((candidate) => ({
        id: candidate.contribution_id
      }));
    if (
      sql.startsWith(
        'SELECT slot_id::text AS slot_id FROM sponsor_publication_batches'
      )
    )
      return [{ slot_id: null }];
    if (sql.startsWith('SELECT id FROM sponsor_publication_batches'))
      return [{ id: 'batch' }];
    if (sql.startsWith('SELECT capacity FROM sponsor_publication_batches'))
      return [{ capacity: feed.capacity }];
    if (
      sql.startsWith(
        'SELECT d.id::text,d.contribution_id::text,c.sponsor_company_name AS name,'
      )
    )
      return [
        ...members,
        ...candidates.filter(
          (candidate) =>
            assigned.has(candidate.id) || parameters[2].includes(candidate.id)
        )
      ].map((member) => ({
        ...member,
        name: member.name ?? facts.sponsor_company_name,
        batch_id: 'batch',
        batch_capacity: feed.capacity,
        publication_format: 'collective_text',
        batch_format: null
      }));
    if (sql.startsWith('SELECT id FROM publication_feeds'))
      return [{ id: feed.id }];
    if (sql.startsWith('INSERT INTO sponsor_publication_drafts')) return [];
    if (sql.includes('scheduled_at<=$2 ORDER BY id')) return overdue;
    if (sql.startsWith('SELECT b.* FROM publication_recurrences'))
      return [{ id: 'batch', status: 'open', capacity: feed.capacity }];
    if (sql.includes("WHERE batch_id=$1 AND status<>'cancelled'"))
      return job ? [{ preparation_moderation_allowed: true, ...job }] : [];
    if (sql.startsWith('SELECT * FROM sponsor_publication_batches'))
      return [{ id: 'batch', status: 'open', capacity: feed.capacity }];
    if (
      sql.startsWith('SELECT d.*,c.sponsor_company_name AS name,') &&
      sql.includes('WHERE d.batch_id=$1 ORDER BY d.id')
    )
      return members.map((member) => ({
        preparation_moderation_allowed: true,
        publication_format: 'collective_text',
        ...member,
        name: facts.sponsor_company_name
      }));
    if (
      sql.startsWith(
        'SELECT d.*,calendar_job.requires_confirmation AS calendar_required,'
      )
    )
      return candidates.map((candidate) => ({
        ...candidate,
        publication_format: 'collective_text',
        name: candidate.name ?? facts.sponsor_company_name,
        render_budget: Number(sql.match(/(\d+) AS render_budget/)[1]),
        source_fingerprint_material: JSON.stringify(candidate)
      }));
    if (
      sql.startsWith('SELECT id,sponsor_company_name FROM fund_contributions')
    )
      return parameters[0].map((id) => ({
        id,
        sponsor_company_name: facts.sponsor_company_name
      }));
    if (sql.startsWith('SELECT 1 FROM social_publication_jobs')) return [];
    if (sql.startsWith('SELECT d.id,d.contribution_id'))
      return [
        ...members,
        ...candidates.filter((candidate) => assigned.has(candidate.id))
      ].map((s) => ({
        ...s,
        status: 'draft',
        sponsor_feed_status: 'planned',
        public_display_consent: true,
        sponsor_review_status: 'pending_review',
        payment_status: 'paid',
        destination_eligible: true
      }));
    if (sql.includes('to_regclass')) return [{ table_name: null }];
    if (sql.startsWith('UPDATE sponsor_publication_drafts SET batch_id=$2'))
      assigned.add(parameters[0]);
    if (sql.startsWith('UPDATE ')) return [];
  });
}

test('private preparation accepts pending review on paused unconfigured feeds and composes in a new coordinated transaction after membership commit', async () => {
  const db = preparationDb();
  const commands = [];
  await prepare(
    context(db, async (...args) => {
      assert.equal(db.active, true);
      assert.equal(db.releases, 1);
      commands.push(args);
      return {};
    }),
    feed.id,
    'planner',
    now
  );

  assert.deepEqual(commands, [
    [
      {
        action: 'compose',
        feedId: feed.id,
        kind: 'sponsorship',
        batchId: 'batch',
        publicationFormat: 'collective_text'
      },
      'planner',
      true,
      db.client
    ]
  ]);
  assert.deepEqual(db.audits().at(-1), {
    owner: 'client',
    actor: 'planner',
    action: 'publication_automation.prepare',
    id: feed.id,
    metadata: { proposedBatches: 1 }
  });
  const assignment = db.calls.find((c) =>
    c.sql.startsWith('UPDATE sponsor_publication_drafts')
  );
  assert.deepEqual(assignment.parameters, [
    source.id,
    'batch',
    '2099-01-01T10:00:00.000Z'
  ]);
  assert.equal(db.connections, 2);
  assert.equal(
    db.calls.some((c) => c.sql.includes('UPDATE fund_contributions')),
    false
  );
});

test('preparation isolates an impossible individual block and assigns the next source without truncation', async () => {
  const oversized = { ...source, id: 'oversized', body: 'x'.repeat(2901) };
  const db = preparationDb({ candidates: [oversized, source] });
  await prepare(context(db), feed.id, 'planner', now);
  const assignments = db.calls.filter((call) =>
    call.sql.startsWith('UPDATE sponsor_publication_drafts SET batch_id=$2')
  );
  assert.deepEqual(
    assignments.map((call) => call.parameters[0]),
    [source.id]
  );
  const diagnostic = db
    .audits()
    .find(
      (entry) => entry.action === 'publication_automation.source_render_blocked'
    );
  assert.equal(diagnostic.id, oversized.id);
  assert.equal(diagnostic.metadata.reason, 'SOURCE_TEXT_TOO_LONG');
  assert.equal(diagnostic.metadata.budget, 2900);
  assert.ok(diagnostic.metadata.renderedLength > 2900);
  assert.deepEqual(Object.keys(diagnostic.metadata).sort(), [
    'budget',
    'fingerprint',
    'policyVersion',
    'reason',
    'renderedLength'
  ]);
  const candidateRead = db.calls.find((call) =>
    call.sql.includes('source_fingerprint_material')
  );
  assert.equal(candidateRead.parameters[2], 400);
  assert.ok(candidateRead.sql.includes("AND d.status IN ('draft','approved')"));
  assert.ok(
    candidateRead.sql.indexOf('AND NOT EXISTS') <
      candidateRead.sql.indexOf('LIMIT $3')
  );
  assert.ok(
    candidateRead.sql.indexOf('preparation_review') <
      candidateRead.sql.indexOf('LIMIT $3')
  );
});

test('preparation preserves moderated existing members or final drafts without recruiting or refreshing', async () => {
  for (const options of [
    { members: [{ ...source, preparation_moderation_allowed: false }] },
    {
      job: { ...delivery, preparation_moderation_allowed: false },
      members: [source]
    }
  ]) {
    const db = preparationDb(options);
    await prepare(
      context(db, async () =>
        assert.fail('Moderated proposal must stay unchanged')
      ),
      feed.id,
      'planner',
      now
    );
    assert.equal(
      db.calls.some(({ sql }) => sql.startsWith('UPDATE ')),
      false
    );
    assert.equal(
      db.calls.some(({ sql }) => sql.includes('source_fingerprint_material')),
      false
    );
    assert.deepEqual(
      db.audits().map(({ action }) => action),
      ['publication_automation.prepare']
    );
  }
});

test('preparation preserves authorized, rejected, uncertain and human edited deliveries with their photos', async (t) => {
  for (const changes of [
    { status: 'approved', approved_at: now, approved_by: 'reviewer' },
    { status: 'rejected' },
    { status: 'uncertain' },
    { status: 'draft', auto_managed: false }
  ]) {
    await t.test(JSON.stringify(changes), async () => {
      const job = { ...delivery, ...changes };
      const before = structuredClone(job);
      const db = preparationDb({ job });
      await prepare(
        context(db, async () =>
          assert.fail('Protected delivery must not be recomposed')
        ),
        feed.id,
        'planner',
        now
      );
      assert.deepEqual(job, before);
      assert.equal(
        db.calls.some((c) => c.sql.startsWith('UPDATE ')),
        false
      );
      assert.equal(
        db.calls.some((c) => c.sql.includes('source_fingerprint_material')),
        false
      );
      assert.deepEqual(db.audits().at(-1).metadata, { proposedBatches: 0 });
    });
  }
});

test('only untouched overdue proposals are released before packing the next recurrence', async () => {
  const old = {
    ...delivery,
    id: 'old-delivery',
    batch_id: 'old-batch',
    scheduled_at: new Date('2098-12-31T10:00:00Z')
  };
  const db = preparationDb({ overdue: [old] });
  const commands = [];
  await prepare(
    context(db, async (input) => {
      commands.push(input);
      return {};
    }),
    feed.id,
    'planner',
    now
  );
  const writes = db.calls.filter((c) => c.sql.startsWith('UPDATE '));
  assert.deepEqual(
    writes.slice(0, 3).map((c) => c.parameters),
    [['old-delivery'], ['old-batch'], ['old-batch']]
  );
  assert.equal(commands.length, 1);
  assert.deepEqual(
    db.audits().map((a) => a.action),
    [
      'publication_automation.reschedule_proposal',
      'publication_automation.prepare'
    ]
  );
});

test('preparation rolls back coordinated composition after membership commit, records known blocks and preserves unexpected failures', async (t) => {
  for (const known of [true, false]) {
    await t.test('known=' + known, async () => {
      const db = preparationDb();
      const error = known
        ? new PublicationAutomationError('SOURCE_NOT_ELIGIBLE')
        : new Error('composition failed');
      const operation = prepare(
        context(db, async () => {
          assert.equal(db.active, true);
          assert.equal(db.releases, 1);
          throw error;
        }),
        feed.id,
        'planner',
        now
      );
      if (known) {
        await operation;
        assert.deepEqual(db.audits().at(-1), {
          owner: 'pool',
          actor: 'planner',
          action: 'publication_automation.preparation_blocked',
          id: 'batch',
          metadata: { code: 'SOURCE_NOT_ELIGIBLE' }
        });
      } else {
        await assert.rejects(operation, (actual) => actual === error);
        assert.equal(
          db.audits().at(-1).action,
          'publication_automation.prepare'
        );
      }
      assert.equal(db.calls.filter((c) => c.sql === 'COMMIT').length, 1);
      assert.equal(db.calls.filter((c) => c.sql === 'ROLLBACK').length, 1);
      assert.equal(db.active, false);
      assert.equal(db.releases, 2);
    });
  }
});

test('automatic refresh keeps the selected approved photo and leaves approval for the human decision', async () => {
  const job = { ...delivery };
  const db = preparationDb({ job, members: [source], candidates: [] });
  await prepare(
    context(db, async () =>
      assert.fail('Existing proposal must not be recomposed')
    ),
    feed.id,
    'planner',
    now
  );
  const refresh = db.calls.find((c) =>
    c.sql.startsWith('UPDATE publication_deliveries SET message=')
  );
  assert.equal(refresh.parameters[1], sourceMessage([source]));
  assert.deepEqual(JSON.parse(refresh.parameters[2]), [source]);
  assert.equal(refresh.sql.includes('media_id='), false);
  assert.equal(refresh.sql.includes('approved_at='), false);
  assert.deepEqual(job.media_snapshot, delivery.media_snapshot);
  assert.deepEqual(
    db.audits().map((a) => a.action),
    [
      'publication_automation.refresh_proposal',
      'publication_automation.prepare'
    ]
  );
});

function repairDb({
  row = { ...delivery, status: 'blocked' },
  legacy = false,
  keepMedia = true,
  existing = [],
  capacity = 3,
  slotCapacity = null,
  finalModerationAllowed = true
} = {}) {
  const replacement = {
    ...source,
    id: 'draft-replacement',
    contribution_id: 'sponsor-replacement',
    name: 'Replacement'
  };
  const db = database((sql, parameters) => {
    if (sql.startsWith('SELECT feed_id FROM publication_deliveries'))
      return [{ feed_id: row.feed_id }];
    if (sql.startsWith('SELECT * FROM publication_deliveries WHERE id='))
      return [row];
    if (sql.startsWith('SELECT id FROM publication_feeds'))
      return [{ id: feed.id }];
    if (sql.startsWith('SELECT id FROM sponsor_publication_batches'))
      return [{ id: row.batch_id }];
    if (sql.startsWith('SELECT slot_id::text AS slot_id'))
      return [{ slot_id: slotCapacity === null ? null : 'shared-slot' }];
    if (sql.startsWith('SELECT id::text AS id FROM publication_slots'))
      return [{ id: 'shared-slot' }];
    if (sql.startsWith('SELECT capacity FROM'))
      return [
        {
          capacity: sql.includes('publication_slots') ? slotCapacity : capacity
        }
      ];
    if (sql.startsWith('SELECT d.id::text,d.contribution_id::text')) {
      const retained =
        row.publication_format && row.publication_format !== 'collective_text'
          ? existing
          : [...existing, replacement];
      const members = retained.map((member) => ({
        ...member,
        batch_id: row.batch_id,
        batch_capacity: capacity,
        publication_format: row.publication_format ?? 'collective_text',
        batch_format: row.publication_format ?? null
      }));
      return parameters[1]
        ? [
            ...members,
            {
              ...source,
              id: 'other-slot-draft',
              name: 'Other slot member',
              batch_id: null,
              batch_capacity: null,
              publication_format: 'collective_text',
              batch_format: null
            }
          ]
        : members;
    }
    if (sql.startsWith('SELECT c.id FROM fund_contributions')) return [];
    if (sql.startsWith('SELECT 1 FROM social_publication_jobs'))
      return legacy ? [{}] : [];
    if (sql.startsWith('SELECT c.id,c.status'))
      return [{ ...facts, public_display_consent: false }];
    if (sql.startsWith('SELECT capacity,'))
      return [
        { capacity, preparation_moderation_allowed: finalModerationAllowed }
      ];
    if (sql.startsWith('SELECT d.id,d.contribution_id'))
      return sql.includes('WHERE d.batch_id=$1')
        ? existing.map((member) => ({
            preparation_moderation_allowed: true,
            ...member
          }))
        : [replacement];
    if (
      sql.startsWith('SELECT id,sponsor_company_name FROM fund_contributions')
    )
      return [
        {
          id: source.contribution_id,
          sponsor_company_name: facts.sponsor_company_name
        },
        {
          id: replacement.contribution_id,
          sponsor_company_name: replacement.name
        }
      ].filter(({ id }) => parameters[0].includes(id));
    if (sql.includes('to_regclass')) return [{ table_name: null }];
    if (
      sql.startsWith('SELECT contribution_id FROM sponsor_publication_drafts')
    )
      return [{ contribution_id: source.contribution_id }];
    if (sql.startsWith('SELECT 1 FROM sponsor_media_assets'))
      return keepMedia ? [{}] : [];
    if (sql.startsWith('UPDATE ')) return [];
  });
  return { db, row, replacement };
}

test('repair preview defaults to the pool and stays read only with a stable version', async () => {
  const { db, row } = repairDb();
  const ctx = context(db);
  const first = await repairPreview(ctx, row.id);
  const second = await repairPreview(ctx, row.id);
  assert.deepEqual(second, first);
  assert.equal(first.scheduledAt, row.scheduled_at.toISOString());
  assert.equal(db.connections, 0);
  assert.equal(
    db.calls.every((c) => c.owner === 'pool' && c.sql.startsWith('SELECT ')),
    true
  );
});

test('repair uses the saved trial language through candidate, batch, slot and edit checks', async () => {
  const { db, row, replacement } = repairDb({ slotCapacity: 3 });
  const edits = [];
  const ctx = context(db, async (input) => {
    edits.push(input);
    return { id: row.id };
  });
  const ordinary = await repairPreview(ctx, row.id);
  replacement.body += 'x'.repeat(
    editorialBudget('en') - ordinary.message.length
  );
  ctx.feeds = async () => [
    { ...feed, sandboxLocale: 'fr-CA', sandboxSignatures }
  ];
  assert.equal(await repairPreview(ctx, row.id), null);
  row.message = publicationCopy('Previous trial', true, 'en');
  const proposal = await repairPreview(ctx, row.id);
  assert.equal(proposal.message.length, 2900);
  assert.ok(proposal.message.endsWith('\n\n' + sandboxSignatures.en));
  await repair(ctx, row.id, proposal.version, 'reviewer');
  assert.equal(edits.length, 1);
  assert.equal(edits[0].message, proposal.message);
  assert.equal(edits[0].publicationLocale, 'en');
  assert.equal(edits[0].mediaId, null);
  replacement.body += 'x';
  assert.equal(await repairPreview(ctx, row.id), null);
});

test('repair preview excludes legacy and externally uncertain deliveries without proposing a resend', async () => {
  for (const options of [
    { finalModerationAllowed: false },
    {
      existing: [
        { ...source, name: 'Retained', preparation_moderation_allowed: false }
      ]
    },
    { row: { ...delivery, status: 'uncertain' } },
    { row: { ...delivery, status: 'published' } },
    { row: { ...delivery, status: 'rejected' } },
    { legacy: true }
  ]) {
    const { db } = repairDb(options);
    assert.equal(
      await repairPreview(context(db), delivery.id, db.client),
      null
    );
    assert.equal(
      db.calls.some((c) => c.sql.startsWith('UPDATE ')),
      false
    );
  }
});

test('repair preview cannot propose dropping or truncating invalid retained members', async () => {
  for (const options of [
    { existing: [{ ...source, name: 'Retained', body: 'x'.repeat(2900) }] },
    { existing: [{ ...source, name: null }] },
    {
      existing: [
        { ...source, name: 'Retained' },
        { ...source, id: 'retained-two', name: 'Retained two' }
      ],
      capacity: 1
    }
  ]) {
    const { db } = repairDb(options);
    assert.equal(await repairPreview(context(db), delivery.id), null);
    assert.equal(
      db.calls.some(({ sql }) => sql.startsWith('UPDATE ')),
      false
    );
  }
});

test('repair delegates edit in the original client, retains only approved eligible media and audits the new proposal', async (t) => {
  for (const keepMedia of [true, false]) {
    await t.test(`keepMedia=${keepMedia}`, async () => {
      const { db, row } = repairDb({ keepMedia });
      const edits = [];
      const ctx = context(db, async (...args) => {
        assert.equal(db.active, true);
        assert.equal(args[3], db.client);
        edits.push(args);
        return { id: row.id };
      });
      const proposal = await repairPreview(ctx, row.id, db.client);
      assert.deepEqual(proposal.removed, [source.contribution_id]);
      assert.deepEqual(proposal.added, ['sponsor-replacement']);
      await repair(ctx, row.id, proposal.version, 'reviewer');
      assert.deepEqual(edits[0].slice(0, 3), [
        {
          action: 'edit',
          id: row.id,
          version: row.version,
          message: proposal.message,
          scheduledAt: proposal.scheduledAt,
          mediaId: keepMedia ? row.media_id : null
        },
        'reviewer',
        false
      ]);
      assert.equal(db.connections, 1);
      assert.equal(db.releases, 1);
      assert.equal(db.calls.at(-1).sql, 'COMMIT');
      assert.deepEqual(db.audits().at(-1).metadata, {
        removed: [source.contribution_id],
        added: ['sponsor-replacement'],
        approval: 'required'
      });
    });
  }
});

test('derived repair retains the promised format, obligation and chosen photographs without recruiting substitutes', async () => {
  const retained = {
    ...source,
    name: 'Exemple',
    obligation_id: 'obligation-retained'
  };
  const keptPhoto = {
    contributionId: source.contribution_id,
    assetId: 'photo-retained',
    assetVersion: 'version-retained'
  };
  const removedPhoto = {
    contributionId: 'sponsor-excluded',
    assetId: 'photo-excluded',
    assetVersion: 'version-excluded'
  };
  const row = {
    ...delivery,
    status: 'blocked',
    publication_format: 'collective_composite',
    media_id: null,
    photo_selections: [keptPhoto, removedPhoto],
    message: `${delivery.message}\n\nPhoto : Exemple`,
    media_snapshot: {
      kind: 'derived',
      sources: [
        {
          contributionId: source.contribution_id,
          media: { usage: { credit: 'Photo : Exemple' } }
        },
        {
          contributionId: 'sponsor-excluded',
          media: { usage: { credit: 'Photo : Exclu' } }
        }
      ]
    }
  };
  const { db } = repairDb({ row, existing: [retained] });
  const edits = [];
  const ctx = context(db, async (input) => {
    edits.push(input);
    return { id: row.id };
  });
  const proposal = await repairPreview(ctx, row.id);
  assert.deepEqual(proposal.added, []);
  assert.deepEqual(proposal.sponsors, [
    { id: source.contribution_id, name: 'Exemple' }
  ]);
  assert.match(proposal.message, /Photo : Exemple/);
  assert.equal(proposal.message.includes('Photo : Exclu'), false);
  assert.equal(
    db.calls.some(({ sql }) =>
      sql.includes('ORDER BY d.created_at,d.id LIMIT')
    ),
    false
  );
  const retainedQueries = db.calls.filter(({ sql }) =>
    sql.startsWith('SELECT d.id,d.contribution_id')
  );
  assert.equal(
    retainedQueries.every(
      ({ sql, parameters }) =>
        sql.includes('d.obligation_id') &&
        parameters[3] === 'collective_composite'
    ),
    true
  );
  await repair(ctx, row.id, proposal.version, 'reviewer');
  assert.equal(edits[0].publicationFormat, 'collective_composite');
  assert.deepEqual(edits[0].photoSelections, [keptPhoto]);
  assert.equal(db.calls.at(-1).sql, 'COMMIT');
});

test('repair rolls back delegated edit failure and stale versions without a repair audit', async (t) => {
  for (const stale of [false, true]) {
    await t.test(`stale=${stale}`, async () => {
      const { db, row } = repairDb();
      const failure = new PublicationAutomationError('EDIT_REJECTED');
      let edits = 0;
      const ctx = context(db, async (_input, _actor, _automatic, client) => {
        assert.equal(client, db.client);
        edits++;
        throw failure;
      });
      const proposal = await repairPreview(ctx, row.id, db.client);
      await assert.rejects(
        repair(
          ctx,
          row.id,
          stale ? 'stale-version' : proposal.version,
          'reviewer'
        ),
        stale ? { code: 'VERSION_CONFLICT' } : (error) => error === failure
      );
      assert.equal(edits, stale ? 0 : 1);
      assert.equal(db.calls.at(-1).sql, 'ROLLBACK');
      assert.equal(db.releases, 1);
      assert.deepEqual(db.audits(), []);
      if (stale)
        assert.equal(
          db.calls.some((c) => c.sql.startsWith('UPDATE ')),
          false
        );
    });
  }
});

test('repair rolls back every membership change when the shared slot cannot contain the replacement', async () => {
  const { db, row } = repairDb({ slotCapacity: 1 });
  let edits = 0;
  const ctx = context(db, async () => {
    edits++;
  });
  const proposal = await repairPreview(ctx, row.id);
  await assert.rejects(repair(ctx, row.id, proposal.version, 'reviewer'), {
    code: 'SLOT_CAPACITY_EXCEEDED'
  });
  assert.equal(edits, 0);
  assert.equal(db.calls.at(-1).sql, 'ROLLBACK');
  assert.deepEqual(db.audits(), []);
});

test('eligibility invalidates review, combined source and media failures while retaining valid authorizations', async () => {
  const rows = [
    { ...delivery, id: 'review', status: 'approved' },
    { ...delivery, id: 'combined', status: 'approved' },
    { ...delivery, id: 'media-changed', status: 'approved' },
    {
      ...delivery,
      id: 'media-removed',
      status: 'approved',
      media_id: 'removed-photo'
    },
    {
      ...delivery,
      id: 'media-foreign',
      status: 'approved',
      media_id: 'foreign-photo'
    },
    { ...delivery, id: 'valid', status: 'approved' },
    {
      ...delivery,
      id: 'editorial-valid',
      batch_id: null,
      kind: 'news',
      status: 'approved'
    }
  ];
  const db = database((sql, parameters) => {
    if (sql.startsWith('SELECT * FROM publication_deliveries WHERE status'))
      return rows;
    if (sql.startsWith('SELECT c.id,c.status')) {
      if (parameters[0] === 'review')
        return [{ ...facts, review_changed: true }];
      if (parameters[0] === 'combined')
        return [
          { ...facts, review_changed: true, public_display_consent: false }
        ];
      return [facts];
    }
    if (sql.startsWith('SELECT m.id,m.public_url')) {
      const current = db.calls
        .filter((c) => c.sql.startsWith('SELECT c.id,c.status'))
        .at(-1).parameters[0];
      assert.equal(
        parameters[1],
        current === 'editorial-valid' ? null : delivery.batch_id
      );
      assert.match(
        sql,
        /s\.batch_id=\$2::uuid AND s\.contribution_id=m\.contribution_id/
      );
      if (['removed-photo', 'foreign-photo'].includes(parameters[0])) return [];
      return [
        {
          ...media,
          version:
            current === 'media-changed'
              ? '2099-01-01 08:00:00.123457+00'
              : media.version
        }
      ];
    }
    if (sql.startsWith('UPDATE publication_deliveries')) return [];
  });
  await guardEligibility(
    context(db, async () => assert.fail('Eligibility never authorizes'))
  );
  assert.deepEqual(
    db.calls
      .filter((c) => c.sql.startsWith('UPDATE publication_deliveries'))
      .map((c) => c.parameters),
    [
      ['review', 'SPONSOR_REVIEW_REQUIRED'],
      ['combined', 'SOURCE_NOT_ELIGIBLE'],
      ['media-changed', 'MEDIA_CHANGED'],
      ['media-removed', 'MEDIA_NOT_APPROVED'],
      ['media-foreign', 'MEDIA_NOT_APPROVED']
    ]
  );
  assert.deepEqual(db.audits()[1].metadata, {
    codes: ['CONSENT_WITHDRAWN', 'SPONSOR_REVIEW_REQUIRED'],
    affected: [source.contribution_id]
  });
  assert.equal(
    db.audits().some((a) => ['valid', 'editorial-valid'].includes(a.id)),
    false
  );
  const foreignAudit = db.audits().find((a) => a.id === 'media-foreign');
  assert.equal(foreignAudit.action, 'publication_automation.media_invalidated');
  assert.deepEqual(foreignAudit.metadata, {
    code: 'MEDIA_NOT_APPROVED',
    mediaId: 'foreign-photo'
  });
  assert.equal(db.calls.at(-1).sql, 'COMMIT');
});
