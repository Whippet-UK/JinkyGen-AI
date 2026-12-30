import test from 'node:test';
import assert from 'node:assert/strict';
import { requiresFreshCaptureAfterAction } from '../../server/services/cua/cua-driver-adapters.ts';

test('Cua Driver invalidates screenshot-bound coordinates after text and keyboard input', () => {
  assert.equal(requiresFreshCaptureAfterAction('type'), true);
  assert.equal(requiresFreshCaptureAfterAction('press_key'), true);
  assert.equal(requiresFreshCaptureAfterAction('click'), false);
  assert.equal(requiresFreshCaptureAfterAction('scroll'), false);
  assert.equal(requiresFreshCaptureAfterAction('wait'), false);
  assert.equal(requiresFreshCaptureAfterAction('done'), false);
});
