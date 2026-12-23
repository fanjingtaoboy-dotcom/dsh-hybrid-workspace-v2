import test from 'node:test';
import assert from 'node:assert/strict';

import { splitSegments } from '../lib/segment.js';
import { normalizePolicy, contextCfgFor } from '../lib/policy.js';
import { heuristicName } from '../lib/text.js';
import { decideRoute, findDuplicateWorkspace } from '../lib/router.js';

test('splits explicit multi-topic input into bounded segments', () => {
  const parts = splitSegments('1. 收银机断线怎么排查\n2. 插件开发目录怎么整理');
  assert.equal(parts.length, 2);
  assert.match(parts[0].text, /收银机/);
  assert.match(parts[1].text, /插件开发/);
});

test('normalizes workspace policy and applies its context cap', () => {
  const ws = { policy: { contextMaxChars: 600, memoryInject: 0, autoSwitch: 'false' } };
  assert.deepEqual(normalizePolicy(ws.policy), {
    contextMaxChars: 600,
    memoryInject: 0,
    autoSwitch: false,
    isolation: 'prompt',
  });
  assert.equal(contextCfgFor(ws, { contextMaxChars: 2400 }).contextMaxChars, 600);
});

test('names report-style input from its fault description', () => {
  assert.equal(heuristicName('imPOS 报障\n故障描述：收银机无法打印小票\n终端版本：1.2.3'), '收银机无法打印小票');
});

test('routes a matching workspace and reuses duplicate names', () => {
  const workspaces = [{ id: 'ws-plugin', name: '插件开发', description: 'DSH 插件开发工作区', keywords: ['插件', 'workspace'] }];
  const route = decideRoute({ workspaces, session: { workspaceId: null }, text: '继续处理插件开发工作区' });
  assert.equal(route.wsId, 'ws-plugin');
  assert.equal(findDuplicateWorkspace(workspaces, '插件 开发'), workspaces[0]);
});
