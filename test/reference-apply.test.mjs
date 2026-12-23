import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { apply } from '../lib/index.js';

const targetId = 'session-target';
const userEvent = (text) => ({ type: 'user/message', data: { role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text }] } });
const assistantEvent = (turn, text) => ({ type: 'assistant/message', data: { turn, message: { role: 'assistant', source: { kind: 'model' }, content: [{ type: 'text', text }, { type: 'reasoning', text: 'do not include' }] } } });

async function harness ({ scope, association, readSession, prepare }) {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-reference-'));
  const handlers = {};
  const agent = { id: targetId, session: { id: targetId, snapshotEvents: () => [] } };
  const ctx = {
    logger: { info() {}, debug() {}, warn() {} },
    on(name, handler) { handlers[name] = handler; },
    get(name) { return name === 'sessionQuery' ? { readSession } : undefined; },
    sessionReferenceResolver: { prepare },
    agents: { get(id) { return id === targetId ? agent : undefined; } },
    systemPrompt: { getSectionOrder() { return 0; }, section() {} },
  };
  const plugin = apply(ctx, { stateDir: dir, disableProcessHook: true, debug: false, autoCreate: false, memoryEnabled: false });
  await plugin.snapshot();
  plugin.state.sessions[targetId] = {
    workspaceId: null, routedAt: 0, pending: null, lastQuery: '', lastTurn: 0, recent: [],
    backgroundReference: { sourceSessionId: 'session-source', sourceTitle: 'source', scope: { type: scope }, association, enabled: true, status: 'stale' },
  };
  return { dir, plugin, handlers, agent };
}

async function runPre(h, signal = new AbortController().signal, turn = 1) {
  const messages = [{ role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'current prompt' }] }];
  return h.handlers['agent/pre-step']({
    agent: h.agent, messages, turn, step: 1,
    modelSelection: { provider: 'p', model: 'm' }, signal,
  }, async () => ({ kind: 'continue' }));
}

test('apply/pre-step runs all four combinations with correct source path', async () => {
  const events = [1, 2, 3, 4].flatMap(turn => [userEvent(`user-${turn}`), assistantEvent(turn, `assistant-${turn}`)]);
  for (const scope of ['all', 'recent']) {
    for (const association of ['persistent', 'once']) {
      const calls = [];
      const h = await harness({
        scope, association,
        readSession: async () => ({ events }),
        prepare: async (...args) => { calls.push(args); return { content: args[1], additionalContext: { role: 'user', source: { kind: 'plugin:reference' }, content: [{ type: 'text', text: 'full-source-context' }] } }; },
      });
      const result = await runPre(h);
      assert.equal(result.kind, 'enter', `${scope}/${association} should enter with prepared messages`);
      if (scope === 'all') {
        assert.equal(calls.length, 1);
        assert.deepEqual(calls[0][3], { provider: 'p', model: 'm' });
        assert.equal(result.messages.at(-1).content[0].text, 'full-source-context');
      } else {
        assert.equal(calls.length, 0);
        assert.match(result.messages.at(-1).content[0].text, /user-2/);
        assert.match(result.messages.at(-1).content[0].text, /assistant-4/);
        assert.doesNotMatch(result.messages.at(-1).content[0].text, /do not include/);
        assert.doesNotMatch(result.messages.at(-1).content[0].text, /user-1|assistant-1/);
        assert.equal(result.messages.at(-1).source.kind, 'plugin:dsh-hybrid-workspace');
      }
      const shouldConsume = association === 'once';
      assert.equal(h.plugin.state.sessions[targetId].backgroundReference.enabled, !shouldConsume);
      const second = await runPre(h, new AbortController().signal, 2);
      if (association === 'once') assert.notEqual(second.kind, 'enter');
      else assert.equal(second.kind, 'enter');
      await h.plugin.flush();
      await h.handlers.dispose?.();
      await rm(h.dir, { recursive: true, force: true });
    }
  }
});

test('recent once failure does not consume and long persisted messages are not preview-truncated', async () => {
  const long = 'L'.repeat(1000);
  const h = await harness({
    scope: 'recent', association: 'once',
    readSession: async () => ({ events: [userEvent(long), assistantEvent(1, 'answer')] }),
    prepare: async () => { throw new Error('prepare must not run for recent'); },
  });
  const result = await runPre(h);
  assert.equal(result.kind, 'enter');
  assert.ok(result.messages.at(-1).content[0].text.includes(long));
  assert.equal(h.plugin.state.sessions[targetId].backgroundReference.enabled, false);
  assert.equal(h.plugin.state.sessions[targetId].backgroundReference.status, 'consumed');
  await h.handlers.dispose?.();
  await rm(h.dir, { recursive: true, force: true });

  const failed = await harness({
    scope: 'recent', association: 'once',
    readSession: async () => { throw new Error('source unavailable'); },
    prepare: async () => { throw new Error('prepare must not run for recent'); },
  });
  await runPre(failed);
  assert.equal(failed.plugin.state.sessions[targetId].backgroundReference.enabled, true);
  assert.equal(failed.plugin.state.sessions[targetId].backgroundReference.status, 'error');
  await failed.handlers.dispose?.();
  await rm(failed.dir, { recursive: true, force: true });
});

test('aborted read and all-without-additional-context never consume one-use references', async () => {
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  const controller = new AbortController();
  const h = await harness({
    scope: 'recent', association: 'once',
    readSession: async () => { await pending; return { events: [userEvent('user'), assistantEvent(1, 'assistant')] }; },
    prepare: async () => { throw new Error('prepare must not run'); },
  });
  const running = runPre(h, controller.signal);
  controller.abort(); release();
  await running;
  assert.equal(h.plugin.state.sessions[targetId].backgroundReference.enabled, true);
  await h.handlers.dispose?.();
  await rm(h.dir, { recursive: true, force: true });

  const all = await harness({
    scope: 'all', association: 'once',
    readSession: async () => ({ events: [] }),
    prepare: async () => ({ content: [{ type: 'text', text: 'prepared without additionalContext' }] }),
  });
  await runPre(all);
  assert.equal(all.plugin.state.sessions[targetId].backgroundReference.enabled, true);
  await all.handlers.dispose?.();
  await rm(all.dir, { recursive: true, force: true });
});
