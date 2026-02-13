import test from 'node:test';
import assert from 'node:assert/strict';
import { getOverlayAction } from '../src/events.js';

test('session.idle always maps to down', () => {
  assert.equal(getOverlayAction({ type: 'session.idle', properties: {} }), 'down');
});

test('session.status running maps to up', () => {
  assert.equal(
    getOverlayAction({
      type: 'session.status',
      properties: { status: 'running' }
    }),
    'up'
  );
});

test('session.status idle maps to down', () => {
  assert.equal(
    getOverlayAction({
      type: 'session.status',
      properties: { status: 'idle' }
    }),
    'down'
  );
});

test('unknown status returns null', () => {
  assert.equal(
    getOverlayAction({
      type: 'session.status',
      properties: { status: 'pending_review' }
    }),
    null
  );
});
