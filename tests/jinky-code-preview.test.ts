import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPreviewArtifact } from '../src/components/jinky/JinkyCodePreviewPanel.tsx';
import { parseJinkySimulationActionProposal } from '../src/utils/jinkySimulationActions.ts';

test('extracts fenced HTML documents for the sandboxed Jinky preview', () => {
  const artifact = extractPreviewArtifact('```html\n<!doctype html><html><head><title>Demo</title></head><body><main>Hello</main></body></html>\n```');
  assert.ok(artifact);
  assert.equal(artifact.kindLabel, 'Single-file HTML');
  assert.match(artifact.html, /<title>Demo<\/title>/);
});

test('wraps clearly unfenced HTML fragments for the sandboxed Jinky preview', () => {
  const artifact = extractPreviewArtifact('<main><h1>Generated page</h1><p>Visible without a code fence.</p></main>');
  assert.ok(artifact);
  assert.equal(artifact.kindLabel, 'Unfenced HTML fragment');
  assert.match(artifact.html, /<title>Jinky Preview<\/title>/);
  assert.match(artifact.html, /Generated page/);
});

test('does not treat ordinary prose or JSX/TSX as runnable HTML', () => {
  assert.equal(extractPreviewArtifact('I created a page for you.'), null);
  assert.equal(extractPreviewArtifact('const Page = () => <main>Hello</main>;'), null);
});

test('sandboxed preview exposes a bounded, explicitly registered simulation action bridge', async () => {
  const { buildSandboxedPreviewHtml } = await import('../src/components/jinky/JinkyCodePreviewPanel.tsx');
  const html = buildSandboxedPreviewHtml('<!doctype html><html><head></head><body></body></html>', 'preview-1:0');
  assert.match(html, /reportState: function\(state\)/);
  assert.match(html, /registerAction: function\(id, description, handler\)/);
  assert.match(html, /registerStateAdapter: function\(save, restore\)/);
  assert.match(html, /request-simulation-state-save/);
  assert.match(html, /restore-simulation-state/);
  assert.match(html, /simulation-state-save-result/);
  assert.match(html, /simulation-state-restore-result/);
  assert.match(html, /simulation-actions/);
  assert.match(html, /simulation-command-result/);
  assert.match(html, /request-simulation-actions/);
  assert.match(html, /event\.source !== window\.parent/);
  assert.match(html, /payloadJson\.length > 4000/);
  assert.match(html, /json\.length > 12000/);
  assert.match(html, /at most 20 actions/);
  assert.match(html, /entry\.handler\(JSON\.parse\(payloadJson\)\)/);
  assert.doesNotMatch(html, /\beval\s*\(/);
  assert.doesNotMatch(html, /new Function\s*\(/);
});

test('guards session-state restore against duplicate adapter handshakes and times out stalled saves', () => {
  const panelSource = readFileSync(new URL('../src/components/jinky/JinkyCodePreviewPanel.tsx', import.meta.url), 'utf8');
  assert.match(panelSource, /restoreRequestSentRef\.current !== expectedId/);
  assert.match(panelSource, /restoreRequestSentRef\.current = expectedId/);
  assert.match(panelSource, /stateSaveTimeoutRef = useRef<number \| null>\(null\)/);
  assert.match(panelSource, /}, 15000\)/);
  assert.match(panelSource, /Session state save timed out/);
  assert.match(panelSource, /window\.clearTimeout\(stateSaveTimeoutRef\.current\)/);
});

test('parses only bounded, allowlist-ready Jinky simulation action proposals', () => {
  const proposal = parseJinkySimulationActionProposal('A proposed adjustment:\n\n```jinky-action\n{"actionId":"set-weather","arguments":{"weather":"rain","intensity":0.4}}\n```');
  assert.deepEqual(proposal, { actionId: 'set-weather', arguments: { weather: 'rain', intensity: 0.4 } });
  assert.equal(parseJinkySimulationActionProposal('```jinky-action\n{"actionId":"unknown action","arguments":{}}\n```'), null);
  assert.equal(parseJinkySimulationActionProposal('```jinky-action\n{"actionId":"set-weather","arguments":[]}\n```'), null);
  const oversized = '```jinky-action\n{"actionId":"set-weather","arguments":{"value":"' + 'x'.repeat(4100) + '"}}\n```';
  assert.equal(parseJinkySimulationActionProposal(oversized), null);
});
