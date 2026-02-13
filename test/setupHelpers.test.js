import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import { resolveBinaryPath, mergePluginEntry, buildInstallHints } from '../tooling/setup-helpers.js';

test('binary resolution precedence env > repo > PATH', () => {
  const envPath = resolveBinaryPath('foo', {
    envVar: 'FOO_BIN',
    env: { FOO_BIN: '/env/foo' },
    repoCandidates: ['/repo/foo'],
    pathLookup: () => '/path/foo'
  });
  assert.equal(envPath, path.resolve('/env/foo'));

  const repoPath = resolveBinaryPath('foo', {
    envVar: 'FOO_BIN',
    env: {},
    repoCandidates: [path.join(process.cwd(), 'index.js')],
    pathLookup: () => '/path/foo'
  });
  assert.equal(repoPath, path.resolve(process.cwd(), 'index.js'));
});

test('plugin merge is idempotent', () => {
  const once = mergePluginEntry({ plugin: ['a'] }, 'b');
  assert.deepEqual(once.plugin, ['a', 'b']);

  const twice = mergePluginEntry(once, 'b');
  assert.deepEqual(twice.plugin, ['a', 'b']);
});

test('nix hints are prioritized when nix detected', () => {
  const hints = buildInstallHints({ platform: 'linux', isNix: true });
  assert.match(hints.tmux[0], /nix profile install/);
  assert.match(hints.node[0], /nix profile install/);
});
