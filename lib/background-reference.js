const VISIBLE_TEXT_TYPES = new Set(['text', 'text-delta', 'text-start', 'input_text', 'output_text']);
const INJECTED_PREFIX = /^\s*\[Plugin context from\b/iu;
const INJECTED_SOURCE = /(?:batching-guidance|dsh-ops:step-tail)/iu;

function textOf (message) {
  if (typeof message === 'string') return message;
  if (typeof message?.content === 'string') return message.content;
  const blocks = Array.isArray(message?.content) ? message.content : [];
  return blocks
    .filter(b => b && typeof b.text === 'string' && (!b.type || VISIBLE_TEXT_TYPES.has(b.type)))
    .map(b => b.text)
    .join('\n')
    .trim();
}

function injected (message) {
  if (!message) return true;
  if (INJECTED_PREFIX.test(textOf(message))) return true;
  const source = message.source;
  const tags = typeof source === 'string'
    ? [source]
    : [source?.kind, source?.name, source?.id, source?.plugin, source?.pluginId, source?.label, source?.type];
  return tags.some(tag => typeof tag === 'string' && INJECTED_SOURCE.test(tag));
}

function visibleMessage (event) {
  // Host contract: `user/message` stores UserMessage directly in event.data;
  // `assistant/message` wraps it as event.data.message and carries turn there.
  const message = event?.type === 'user/message' ? event?.data : event?.data?.message;
  if (!message || injected(message)) return null;
  const role = message.role === 'assistant' ? 'assistant' : message.role === 'user' ? 'user' : '';
  const text = textOf(message);
  if (!role || !text || (role === 'user' && message.source && message.source.kind !== 'user')) return null;
  return { role, text, turn: Number(event?.data?.turn) || 0 };
}

export function recentVisibleTurns (events, limit = 3) {
  const groups = [];
  const byTurn = new Map();
  for (const event of Array.isArray(events) ? events : []) {
    if (event?.type !== 'user/message' && event?.type !== 'assistant/message') continue;
    const row = visibleMessage(event);
    if (!row) continue;
    let group = row.role === 'assistant' && row.turn ? byTurn.get(row.turn) : null;
    if (!group && groups.length && (
      (row.role === 'user' && !groups[groups.length - 1].assistant.length) ||
      (row.role === 'assistant' && (!row.turn || !groups[groups.length - 1].assistant.length))
    )) group = groups[groups.length - 1];
    if (!group) {
      group = { turn: row.turn, user: [], assistant: [] };
      groups.push(group);
    }
    if (row.turn && !group.turn) { group.turn = row.turn; byTurn.set(row.turn, group); }
    if (row.role === 'user') group.user.push(row.text);
    if (row.role === 'assistant') group.assistant.push(row.text);
  }
  return groups.filter(group => group.user.length).slice(-Math.max(1, Number(limit) || 3));
}

export function buildRecentReferenceMessage (events, limit = 3) {
  const turns = recentVisibleTurns(events, limit);
  if (!turns.length) return null;
  const text = [
    '【跨会话关联：最近 3 次对话】',
    ...turns.map((turn, index) => [
      `第 ${index + 1} 次`,
      ...turn.user.map(text => '用户：' + text),
      ...turn.assistant.map(answer => '助手：' + answer),
    ].join('\n')),
  ].join('\n\n');
  // This is plugin-injected context, not a new human prompt. Keep it out of
  // route/memory extraction using the same plugin source namespace as the
  // other Hybrid injections.
  return { role: 'user', source: { kind: 'plugin:dsh-hybrid-workspace' }, content: [{ type: 'text', text }] };
}
