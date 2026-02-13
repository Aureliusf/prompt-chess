import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import { isRepoEnabled } from '../src/config.js';

const repo = path.resolve('/tmp/work/repo');

test('enabled by default when no lists', () => {
  const enabled = isRepoEnabled(repo, {
    enabledByDefault: true,
    repoAllowlist: [],
    repoDenylist: []
  });
  assert.equal(enabled, true);
});

test('allowlist limits enabled repos', () => {
  const enabled = isRepoEnabled(repo, {
    enabledByDefault: true,
    repoAllowlist: [path.resolve('/tmp/work')],
    repoDenylist: []
  });
  assert.equal(enabled, true);

  const disabled = isRepoEnabled(path.resolve('/opt/other'), {
    enabledByDefault: true,
    repoAllowlist: [path.resolve('/tmp/work')],
    repoDenylist: []
  });
  assert.equal(disabled, false);
});

test('denylist overrides allowlist and default', () => {
  const enabled = isRepoEnabled(repo, {
    enabledByDefault: true,
    repoAllowlist: [path.resolve('/tmp/work')],
    repoDenylist: [path.resolve('/tmp/work/repo')]
  });
  assert.equal(enabled, false);
});
