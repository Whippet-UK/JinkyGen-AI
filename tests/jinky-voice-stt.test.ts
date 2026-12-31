import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_JINKY_STT_AUDIO_BASE64_CHARS, validateJinkySttAudioPayload } from '../src/utils/jinkyVoice.ts';

const validBase64Wav = 'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=';

test('accepts a bounded base64 WAV recording and normalizes its MIME type', () => {
  assert.deepEqual(validateJinkySttAudioPayload(validBase64Wav, ' Audio/WAV; codecs=1 '), {
    ok: true,
    audioBase64: validBase64Wav,
    mimeType: 'audio/wav',
  });
  assert.deepEqual(validateJinkySttAudioPayload(validBase64Wav, undefined), {
    ok: true,
    audioBase64: validBase64Wav,
    mimeType: 'audio/wav',
  });
});

test('rejects missing, malformed and oversized STT payloads before sidecar forwarding', () => {
  assert.equal(validateJinkySttAudioPayload('', 'audio/wav').ok, false);
  assert.equal(validateJinkySttAudioPayload('not base64!', 'audio/wav').ok, false);
  assert.equal(validateJinkySttAudioPayload('abc', 'audio/wav').ok, false);
  const tooLarge = validateJinkySttAudioPayload('A'.repeat(MAX_JINKY_STT_AUDIO_BASE64_CHARS + 4), 'audio/wav');
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.equal(tooLarge.status, 413);
});

test('rejects unsupported audio MIME types without forwarding them to the local sidecar', () => {
  const result = validateJinkySttAudioPayload(validBase64Wav, 'audio/webm');
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 415);
});

test('rejects non-string MIME metadata rather than silently defaulting it', () => {
  const result = validateJinkySttAudioPayload(validBase64Wav, { type: 'audio/wav' });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 415);
});

test('accepts the WAV MIME alias but always forwards the canonical MIME type', () => {
  const result = validateJinkySttAudioPayload(validBase64Wav, 'audio/x-wav');
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.mimeType, 'audio/wav');
});
