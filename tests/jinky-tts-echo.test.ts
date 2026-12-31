import test from 'node:test';
import assert from 'node:assert/strict';
import { isJinkyTtsEchoWindowActive, isLikelyJinkyTtsEcho, JINKY_TTS_ECHO_GRACE_MS, JINKY_STT_REQUEST_TIMEOUT_MS } from '../src/utils/jinkyVoice.ts';

test('recognizes an exact TTS phrase with Unicode-aware punctuation normalization', () => {
  assert.equal(isLikelyJinkyTtsEcho('Hello, Jinky — how are you?', ['Hello Jinky, how are you?']), true);
  assert.equal(isLikelyJinkyTtsEcho('CAFÉ — déjà vu!', ['Café, déjà vu!']), true);
});

test('recognizes a contiguous partial transcript and an ordered partial word sequence', () => {
  assert.equal(isLikelyJinkyTtsEcho('the quick brown fox', ['Hello, the quick brown fox jumps over the wall.']), true);
  assert.equal(isLikelyJinkyTtsEcho('quick fox jumps', ['the quick brown fox jumps']), true);
});

test('does not classify reordered or unrelated speech as playback echo', () => {
  assert.equal(isLikelyJinkyTtsEcho('fox brown quick', ['the quick brown fox jumps']), false);
  assert.equal(isLikelyJinkyTtsEcho('please open the project', ['Hello, the quick brown fox jumps']), false);
});

test('does not suppress short user utterances merely because words overlap', () => {
  assert.equal(isLikelyJinkyTtsEcho('yes please', ['Yes please, the project is ready']), false);
  assert.equal(isLikelyJinkyTtsEcho('stop', ['Stop when the render is complete']), false);
});

test('returns false for empty input or empty spoken history', () => {
  assert.equal(isLikelyJinkyTtsEcho('', ['hello there']), false);
  assert.equal(isLikelyJinkyTtsEcho('hello there', []), false);
});

test('keeps TTS echo matching active briefly after playback finishes for delayed STT results', () => {
  const endedAt = 10_000;
  const graceUntil = endedAt + JINKY_TTS_ECHO_GRACE_MS;
  assert.equal(isJinkyTtsEchoWindowActive(false, graceUntil, endedAt), true);
  assert.equal(isJinkyTtsEchoWindowActive(false, graceUntil, graceUntil), true);
  assert.equal(isJinkyTtsEchoWindowActive(false, graceUntil, graceUntil + 1), false);
});

test('keeps echo matching active during playback and disables it after cancellation', () => {
  assert.equal(isJinkyTtsEchoWindowActive(true, 0, 50_000), true);
  assert.equal(isJinkyTtsEchoWindowActive(false, 0, 50_000), false);
});

test('bounds a local STT request so a stalled sidecar cannot freeze microphone capture', () => {
  assert.equal(JINKY_STT_REQUEST_TIMEOUT_MS, 60_000);
});
