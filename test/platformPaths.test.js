import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import { getConfigRoot, getCacheRoot } from '../tooling/platform-paths.js';

test('config/cache default roots on linux use home', () => {
  const env = { HOME: '/home/alice' };
  assert.equal(getConfigRoot({ env, platform: 'linux' }), path.resolve('/home/alice/.config'));
  assert.equal(getCacheRoot({ env, platform: 'linux' }), path.resolve('/home/alice/.cache'));
});

test('config/cache default roots on macOS use home', () => {
  const env = { HOME: '/Users/alice' };
  assert.equal(getConfigRoot({ env, platform: 'darwin' }), path.resolve('/Users/alice/.config'));
  assert.equal(getCacheRoot({ env, platform: 'darwin' }), path.resolve('/Users/alice/.cache'));
});

test('XDG overrides default roots', () => {
  const env = {
    HOME: '/home/alice',
    XDG_CONFIG_HOME: '/tmp/custom-config',
    XDG_CACHE_HOME: '/tmp/custom-cache'
  };
  assert.equal(getConfigRoot({ env, platform: 'linux' }), path.resolve('/tmp/custom-config'));
  assert.equal(getCacheRoot({ env, platform: 'linux' }), path.resolve('/tmp/custom-cache'));
});
