import test from 'node:test';
import assert from 'node:assert/strict';

import { buildRecentReferenceMessage, recentVisibleTurns } from '../lib/background-reference.js';
import { consumeBackgroundReference, normalizeBackgroundReference } from '../lib/store.js';

const user = (_turn, text, source = { kind: 'user' }) => ({ type: 'user/message', data: { role: 'user', source, content: [{ type: 'text', text }] } });
const assistant = (turn, text) => ({ type: 'assistant/message', data: { turn, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text }, { type: 'reasoning', text: 'hidden reasoning' }] } } });

test('reads persistent source events and keeps exactly the latest three visible turns', () => {
  const events = [1, 2, 3, 4].flatMap(turn => [user(turn, `user-${turn}`), assistant(turn, `assistant-${turn}`)]);
  const selected = recentVisibleTurns(events, 3);
  assert.deepEqual(selected.map(item => item.user[0]), ['user-2', 'user-3', 'user-4']);
  const context = buildRecentReferenceMessage(events, 3);
  assert.match(context.content[0].text, /user-2/);
  assert.match(context.content[0].text, /assistant-4/);
  assert.doesNotMatch(context.content[0].text, /hidden reasoning|user-1/);
});

test('excludes injected user messages and does not fabricate a recent context', () => {
  const events = [user(1, '[Plugin context from dsh-ops:step-tail]\nignore', { kind: 'plugin:dsh-ops:step-tail' }), assistant(1, 'answer')];
  assert.equal(buildRecentReferenceMessage(events, 3), null);
});

test('integrates all four scope and association combinations', () => {
  const events = [1, 2, 3, 4].flatMap(turn => [user(turn, `user-${turn}`), assistant(turn, `assistant-${turn}`)]);
  for (const scope of ['all', 'recent']) {
    for (const association of ['persistent', 'once']) {
      const ref = normalizeBackgroundReference({ scope: { type: scope }, association, enabled: true, status: 'stale' });
      if (scope === 'recent') {
        const context = buildRecentReferenceMessage(events, ref.scope.turns);
        assert.ok(context, `${scope}/${association} should build context`);
        assert.doesNotMatch(context.content[0].text, /user-1/);
        assert.match(context.content[0].text, /user-4/);
      }
      assert.equal(consumeBackgroundReference(ref), association === 'once');
      assert.equal(ref.enabled, association !== 'once');
    }
  }
});
