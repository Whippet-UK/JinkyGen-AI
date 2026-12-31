import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSandboxedPreviewHtml, extractPreviewArtifact } from '../src/components/jinky/JinkyCodePreviewPanel.tsx';
import { parseJinkySimulationActionProposal, sanitizeJinkySimulationActionCatalog, validateJinkySimulationActionArguments } from '../src/utils/jinkySimulationActions.ts';


function createPreviewBridge(previewId = 'bridge-test:0') {
  const listeners = new Map<string, Array<(event: { source: unknown; data: unknown }) => void>>();
  const outbound: Array<{ message: unknown; targetOrigin: string }> = [];
  const parent = {
    postMessage(message: unknown, targetOrigin: string) {
      outbound.push({ message, targetOrigin });
    },
  };
  const windowStub = {
    parent,
    localStorage: {
      setItem() {},
      removeItem() {},
    },
    addEventListener(type: string, listener: (event: { source: unknown; data: unknown }) => void) {
      const registered = listeners.get(type) ?? [];
      registered.push(listener);
      listeners.set(type, registered);
    },
  } as unknown as {
    parent: typeof parent;
    localStorage: { setItem(): void; removeItem(): void };
    addEventListener(type: string, listener: (event: { source: unknown; data: unknown }) => void): void;
    PanelForgeJinky: {
      registerStateAdapter(save: () => unknown, restore: (state: unknown) => unknown): unknown;
      registerAction(id: string, description: string, handler: (args: unknown) => unknown, argumentSchema?: Record<string, unknown>): unknown;
      reportState(state: unknown): void;
    };
  };
  const html = buildSandboxedPreviewHtml('<!doctype html><html><head></head><body></body></html>', previewId);
  const shim = html.match(/<script data-panelforge-preview-shim="1">([\s\S]*?)<\/script>/);
  assert.ok(shim, 'preview shim script should be present');
  new Script(shim[1]).runInNewContext({ window: windowStub });
  return {
    window: windowStub,
    outbound,
    dispatch(data: unknown, source: unknown = parent) {
      for (const listener of listeners.get('message') ?? []) listener({ source, data });
    },
    parent,
  };
}

function plainMessage(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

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
  assert.match(html, /registerAction: function\(id, description, handler, argumentSchema\)/);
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


test('runs the sandbox bridge save, restore, telemetry and approved action lifecycle', async () => {
  const bridge = createPreviewBridge();
  let state = { count: 2 };
  let restored: unknown = null;
  bridge.window.PanelForgeJinky.registerStateAdapter(
    () => ({ count: state.count }),
    (snapshot: unknown) => {
      restored = snapshot;
      state = snapshot as { count: number };
      return { restored: true };
    },
  );
  bridge.window.PanelForgeJinky.registerAction('set-count', 'Set the displayed count', (args: unknown) => {
    const payload = args as { count?: unknown };
    if (typeof payload.count !== 'number' || !Number.isInteger(payload.count) || payload.count < 0 || payload.count > 100) {
      throw new Error('Count must be an integer from 0 to 100.');
    }
    state = { count: payload.count };
    bridge.window.PanelForgeJinky.reportState({ metrics: { count: state.count } });
    return { count: state.count };
  }, { type: 'object', properties: { count: { type: 'integer', minimum: 0, maximum: 100 } }, required: ['count'], additionalProperties: false });

  const registered = bridge.outbound.map(item => plainMessage(item.message));
  assert.ok(registered.some(message => message.type === 'simulation-state-adapter' && message.available === true));
  const actionCatalogue = registered.find(message => message.type === 'simulation-actions');
  assert.ok(actionCatalogue && Array.isArray(actionCatalogue.actions));
  const publishedAction = (actionCatalogue?.actions as Array<Record<string, unknown>>).find(action => action.id === 'set-count');
  assert.deepEqual(plainMessage(publishedAction?.argumentSchema), { type: 'object', properties: { count: { type: 'integer', minimum: 0, maximum: 100 } }, required: ['count'], additionalProperties: false });

  bridge.dispatch({
    source: 'panelforge-jinky-parent',
    previewId: 'bridge-test:0',
    type: 'request-simulation-state-save',
    requestId: 'save-1',
  });
  await new Promise(resolve => setImmediate(resolve));
  const save = bridge.outbound.map(item => plainMessage(item.message)).find(message => message.type === 'simulation-state-save-result');
  assert.equal(save?.ok, true);
  assert.deepEqual(save?.state, { count: 2 });

  bridge.dispatch({
    source: 'panelforge-jinky-parent',
    previewId: 'bridge-test:0',
    type: 'restore-simulation-state',
    requestId: 'restore-1',
    state: { count: 9 },
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), { count: 9 });
  const restore = bridge.outbound.map(item => plainMessage(item.message)).find(message => message.type === 'simulation-state-restore-result');
  assert.equal(restore?.ok, true);

  bridge.dispatch({
    source: 'panelforge-jinky-command',
    previewId: 'bridge-test:0',
    commandId: 'command-1',
    actionId: 'set-count',
    payload: { count: 14 },
  });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(JSON.stringify(state)), { count: 14 });
  const messages = bridge.outbound.map(item => plainMessage(item.message));
  assert.ok(messages.some(message => message.type === 'simulation-state' && (message.state as { metrics?: { count?: number } })?.metrics?.count === 14));
  assert.ok(messages.some(message => message.type === 'simulation-command-result' && message.commandId === 'command-1' && message.ok === true));
});

test('queues a saved simulation snapshot until a late state adapter registers', async () => {
  const bridge = createPreviewBridge('late-adapter:0');
  bridge.dispatch({
    source: 'panelforge-jinky-parent',
    previewId: 'late-adapter:0',
    type: 'restore-simulation-state',
    requestId: 'restore-late',
    state: { level: 4 },
  });
  let restored: unknown = null;
  bridge.window.PanelForgeJinky.registerStateAdapter(
    () => ({ level: 1 }),
    (snapshot: unknown) => { restored = snapshot; return { restored: true }; },
  );
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(JSON.stringify(restored)), { level: 4 });
  assert.ok(bridge.outbound.map(item => plainMessage(item.message)).some(message =>
    message.type === 'simulation-state-restore-result' && message.requestId === 'restore-late' && message.ok === true,
  ));
});

test('rejects a preview bridge message sent by a non-parent window', () => {
  const bridge = createPreviewBridge();
  bridge.dispatch({
    source: 'panelforge-jinky-parent',
    previewId: 'bridge-test:0',
    type: 'request-simulation-actions',
  }, {});
  assert.equal(bridge.outbound.length, 0);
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

test('Jinky generation guidance specifies a deterministic simulation save/restore lifecycle', () => {
  const serverSource = readFileSync(new URL('../server.ts', import.meta.url), 'utf8');
  assert.match(serverSource, /initialise one authoritative state object/);
  assert.match(serverSource, /register the adapter before starting asynchronous setup/);
  assert.match(serverSource, /validate every field and allowed range/);
  assert.match(serverSource, /must not increment counters, replay events, or trigger external effects/);
  assert.match(serverSource, /Keep transient animation timers, DOM nodes and derived values out of the snapshot/);
});


test('validates simulation action proposals against their registered argument schema', () => {
  const schema = { type: 'object', properties: { count: { type: 'integer', minimum: 0, maximum: 100 }, mode: { type: 'string', enum: ['slow', 'fast'] } }, required: ['count'], additionalProperties: false };
  assert.equal(validateJinkySimulationActionArguments(schema, { count: 4, mode: 'fast' }), null);
  assert.match(validateJinkySimulationActionArguments(schema, { mode: 'fast' }) ?? '', /count is required/);
  assert.match(validateJinkySimulationActionArguments(schema, { count: 101 }) ?? '', /at most 100/);
  assert.match(validateJinkySimulationActionArguments(schema, { count: 4.5 }) ?? '', /must be integer/);
  assert.match(validateJinkySimulationActionArguments(schema, { count: 4, mode: 'turbo' }) ?? '', /enum values/);
  assert.match(validateJinkySimulationActionArguments(schema, { count: 4, extra: true }) ?? '', /not an allowed argument/);
  assert.equal(validateJinkySimulationActionArguments(undefined, { any: 'legacy' }), null);
});


test('rejects malformed and oversized simulation argument schemas at registration', () => {
  const bridge = createPreviewBridge();
  assert.throws(() => bridge.window.PanelForgeJinky.registerAction('bad-schema', 'Bad schema', () => ({}), { type: 'string' }), /must describe a JSON object/);
  assert.throws(() => bridge.window.PanelForgeJinky.registerAction('large-schema', 'Large schema', () => ({}), { type: 'object', note: 'x'.repeat(2100) }), /2,000 characters or fewer/);
});


test('sanitizes the simulation action catalogue consistently and rejects ambiguous entries', () => {
  const valid = sanitizeJinkySimulationActionCatalog([
    { id: 'set-count', description: ' Set the count ', argumentSchema: { type: 'object', properties: { count: { type: 'integer' } }, required: ['count'] } },
    { id: 'reset', description: 'Reset simulation' },
  ]);
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.deepEqual(valid.actions.map(action => action.id), ['set-count', 'reset']);
    assert.equal(valid.actions[0].description, 'Set the count');
  }
  assert.equal(sanitizeJinkySimulationActionCatalog({}).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'duplicate', description: 'One' }, { id: 'duplicate', description: 'Two' }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'bad schema', description: 'Bad' }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'bad-schema', description: 'Bad', argumentSchema: { type: 'string' } }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'large-schema', description: 'Large', argumentSchema: { type: 'object', note: 'x'.repeat(2100) } }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog(Array.from({ length: 21 }, (_, index) => ({ id: 'action-' + index, description: 'Action' }))).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'empty-description', description: '  ' }]).ok, false);
});


test('rejects unsupported and malformed nested simulation argument schema definitions', () => {
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'bad-child', description: 'Bad child', argumentSchema: { type: 'object', properties: { value: 'integer' } } }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'bad-required', description: 'Bad required', argumentSchema: { type: 'object', properties: { value: { type: 'number' } }, required: ['missing'] } }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'bad-range', description: 'Bad range', argumentSchema: { type: 'object', properties: { value: { type: 'number', minimum: 9, maximum: 2 } } } }]).ok, false);
  assert.equal(sanitizeJinkySimulationActionCatalog([{ id: 'unknown-key', description: 'Unknown key', argumentSchema: { type: 'object', magicalConstraint: true } }]).ok, false);
});
