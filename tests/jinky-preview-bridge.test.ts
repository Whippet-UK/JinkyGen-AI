import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSandboxedPreviewHtml } from '../src/components/jinky/JinkyCodePreviewPanel.tsx';

test('preview bridge exposes state reporting and an explicit registered-action API', () => {
  const html = buildSandboxedPreviewHtml('<!doctype html><html><head></head><body></body></html>', 'preview-1:0');
  assert.match(html, /reportState: function\(state\)/);
  assert.match(html, /registerAction: function\(id, description, handler\)/);
  assert.match(html, /simulation-actions/);
  assert.match(html, /simulation-command-result/);
  assert.match(html, /event\.source !== window\.parent/);
  assert.match(html, /payloadJson\.length > 4000/);
  assert.match(html, /json\.length > 12000/);
});

test('preview bridge does not evaluate command payloads as code', () => {
  const html = buildSandboxedPreviewHtml('<html><head></head><body></body></html>', 'preview-2:0');
  assert.match(html, /entry\.handler\(JSON\.parse\(payloadJson\)\)/);
  assert.doesNotMatch(html, /\beval\s*\(/);
  assert.doesNotMatch(html, /new Function\s*\(/);
});
