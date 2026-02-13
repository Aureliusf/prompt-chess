export const ACTIVE_STATUSES = new Set([
  'active',
  'busy',
  'running',
  'working',
  'in_progress',
  'in-progress',
  'streaming',
  'processing'
]);

export const IDLE_STATUSES = new Set([
  'idle',
  'ready',
  'done',
  'completed',
  'complete',
  'stopped'
]);

function collectStrings(input, output = []) {
  if (typeof input === 'string') {
    output.push(input.toLowerCase());
    return output;
  }

  if (Array.isArray(input)) {
    for (const item of input) collectStrings(item, output);
    return output;
  }

  if (input && typeof input === 'object') {
    for (const value of Object.values(input)) collectStrings(value, output);
  }

  return output;
}

export function getOverlayAction(event) {
  const type = String(event?.type || '').toLowerCase();

  if (type === 'session.idle') {
    return 'down';
  }

  if (type !== 'session.status') {
    return null;
  }

  const strings = collectStrings(event?.properties || {});
  if (strings.some((v) => ACTIVE_STATUSES.has(v))) {
    return 'up';
  }

  if (strings.some((v) => IDLE_STATUSES.has(v))) {
    return 'down';
  }

  return null;
}

export function getSessionId(event) {
  const props = event?.properties || {};
  return (
    props.sessionID ||
    props.sessionId ||
    props.session?.id ||
    props.session?.sessionID ||
    process.env.OPENCODE_SESSION_ID ||
    'default'
  );
}

export function getRepoPath(event) {
  const props = event?.properties || {};
  return (
    props.cwd ||
    props.worktree ||
    props.repoPath ||
    props.path ||
    process.cwd()
  );
}
