import test from 'node:test';
import assert from 'node:assert/strict';

import { consumeBackgroundReference, normalizeBackgroundReference } from '../lib/store.js';

function reference(scope, association) {
  return normalizeBackgroundReference({
    sourceSessionId: 'session-source',
    scope: { type: scope },
    association,
    enabled: true,
    status: 'stale',
  }, 1700000000000);
}

test('supports the four reference scope and association combinations', () => {
  const cases = [
    ['all', 'persistent', 'all', 'persistent'],
    ['all', 'once', 'all', 'once'],
    ['recent', 'persistent', 'recent', 'persistent'],
    ['recent', 'once', 'recent', 'once'],
  ];
  for (const [scope, association, expectedScope, expectedAssociation] of cases) {
    const ref = reference(scope, association);
    assert.equal(ref.scope.type, expectedScope);
    assert.equal(ref.scope.type === 'recent' ? ref.scope.turns : null, expectedScope === 'recent' ? 3 : null);
    assert.equal(ref.association, expectedAssociation);
    assert.equal(ref.enabled, true);
  }
});

test('one-use association is consumed after successful injection', () => {
  const ref = reference('recent', 'once');
  assert.equal(consumeBackgroundReference(ref, 1700000001000), true);
  assert.equal(ref.enabled, false);
  assert.equal(ref.status, 'consumed');
  assert.equal(ref.updatedAt, 1700000001000);
});

test('persistent association remains enabled after injection', () => {
  const ref = reference('all', 'persistent');
  assert.equal(consumeBackgroundReference(ref, 1700000001000), false);
  assert.equal(ref.enabled, true);
  assert.equal(ref.status, 'stale');
});
