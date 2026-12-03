import assert from 'node:assert/strict';
import test from 'node:test';

import {
  randomSimulationConfiguration,
  simulationResourceOptions
} from '../dist/apps/funding-web/src/app/features/funding/components/engine-supervision/engine-simulation-configuration.js';

test('random configuration preserves the dependencies between resource, amount and consent', () => {
  const options = [
    { kind: 'personal_support', amounts: [7], consents: [false] },
    { kind: 'sponsorship_interest', amounts: [14, 35], consents: [true] }
  ];
  const current = { kind: 'personal_support', amount: 7, publicConsent: false };
  const seen = new Set();
  for (const draw of [0, 0.01, 0.49, 0.5, 0.99, 1]) {
    const choice = randomSimulationConfiguration(options, current, draw);
    assert.equal(choice.kind, 'sponsorship_interest');
    assert.equal(choice.publicConsent, true);
    assert.ok([14, 35].includes(choice.amount));
    seen.add(choice.amount);
    assert.deepEqual(current, {
      kind: 'personal_support',
      amount: 7,
      publicConsent: false
    });
  }
  assert.deepEqual(
    [...seen].sort((a, b) => a - b),
    [14, 35]
  );
});

test('every configured resource and preset remains reachable, without repeating the current configuration', () => {
  const current = { kind: 'personal_support', amount: 25, publicConsent: true };
  const all = simulationResourceOptions.flatMap((option) =>
    option.amounts.flatMap((amount) =>
      option.consents.map((publicConsent) => ({
        kind: option.kind,
        amount,
        publicConsent
      }))
    )
  );
  const visited = new Set();
  for (let n = 0; n <= 1000; n++) {
    const choice = randomSimulationConfiguration(
      simulationResourceOptions,
      current,
      n / 1000
    );
    assert.ok(
      all.some(
        (candidate) => JSON.stringify(candidate) === JSON.stringify(choice)
      )
    );
    assert.notDeepEqual(choice, current);
    visited.add(JSON.stringify(choice));
  }
  assert.equal(visited.size, all.length - 1);
});

test('empty and single-option configurations have bounded, deterministic outcomes', () => {
  const current = { kind: 'personal_support', amount: 7, publicConsent: false };
  assert.equal(randomSimulationConfiguration([], current, 0), null);
  const single = [
    { kind: current.kind, amounts: [current.amount], consents: [false] }
  ];
  for (const draw of [0, 1, -1, 2, NaN, Infinity]) {
    assert.deepEqual(
      randomSimulationConfiguration(single, current, draw),
      current
    );
  }
});
