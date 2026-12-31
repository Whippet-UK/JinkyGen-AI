import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCuaDriverSessionArgs, requiresFreshCaptureAfterAction } from '../../server/services/cua/cua-driver-adapters.ts';

test('Cua Driver invalidates screenshot-bound coordinates after text and keyboard input', () => {
  assert.equal(requiresFreshCaptureAfterAction('type'), true);
  assert.equal(requiresFreshCaptureAfterAction('press_key'), true);
  assert.equal(requiresFreshCaptureAfterAction('click'), false);
  assert.equal(requiresFreshCaptureAfterAction('scroll'), false);
  assert.equal(requiresFreshCaptureAfterAction('wait'), false);
  assert.equal(requiresFreshCaptureAfterAction('done'), false);
});

test('Cua Driver attaches a shared session label so capture_id stays valid across CLI calls', () => {
  const sessionId = 'panelforge-test-session';
  const captureArgs = buildCuaDriverSessionArgs(sessionId, { max_image_dimension: 1280 });
  const clickArgs = buildCuaDriverSessionArgs(sessionId, {
    x: 959,
    y: 395,
    scope: 'desktop',
    button: 'left',
    capture_id: 'capture_123',
  });
  assert.deepEqual(captureArgs, { max_image_dimension: 1280, session: sessionId });
  assert.deepEqual(clickArgs, {
    x: 959,
    y: 395,
    scope: 'desktop',
    button: 'left',
    capture_id: 'capture_123',
    session: sessionId,
  });
});

