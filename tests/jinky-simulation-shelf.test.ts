import test from 'node:test';
import assert from 'node:assert/strict';
import {
  inferJinkySimulationTitle,
  loadJinkySimulationShelf,
  removeJinkySimulationShelfItem,
  saveJinkySimulationShelfItem,
  saveJinkySimulationRuntimeState,
  type JinkySavedSimulation,
} from '../src/utils/jinkySimulationShelf.ts';

const item = (id: string, html = '<html><body>demo</body></html>'): JinkySavedSimulation => ({
  id, title: id, html, kindLabel: 'HTML document', characterCount: html.length, savedAt: '2026-12-31T00:00:00.000Z',
});

test('saves simulations newest-first, replaces the same identity and caps the shelf at twelve', () => {
  let shelf: JinkySavedSimulation[] = [];
  for (let i = 0; i < 14; i += 1) shelf = saveJinkySimulationShelfItem(shelf, item('sim-' + i));
  assert.equal(shelf.length, 12);
  assert.equal(shelf[0].id, 'sim-13');
  assert.equal(shelf[shelf.length - 1]?.id, 'sim-2');
  shelf = saveJinkySimulationShelfItem(shelf, item('sim-13', '<html>updated</html>'));
  assert.equal(shelf.length, 12);
  assert.equal(shelf[0].html, '<html>updated</html>');
});

test('rejects empty or oversized simulations and removes only the selected item', () => {
  assert.throws(() => saveJinkySimulationShelfItem([], item('empty', '  ')), /empty/);
  assert.throws(() => saveJinkySimulationShelfItem([], item('large', 'x'.repeat(500_001))), /500,000/);
  const shelf = [item('one'), item('two')];
  assert.deepEqual(removeJinkySimulationShelfItem(shelf, 'one').map(entry => entry.id), ['two']);
});

test('infers a readable simulation title from its HTML document', () => {
  assert.equal(inferJinkySimulationTitle('<html><head><title>  Solar System Demo </title></head></html>'), 'Solar System Demo');
  assert.equal(inferJinkySimulationTitle('<html></html>', 'My fallback'), 'My fallback');
});
test('saves bounded JSON runtime state against an existing shelf item', () => {
  const shelf = [item('one'), item('two')];
  const saved = saveJinkySimulationRuntimeState(shelf, 'one', { level: 4, paused: true }, '2026-12-31T01:00:00.000Z');
  assert.deepEqual(saved[0]?.runtimeState, { level: 4, paused: true });
  assert.equal(saved[0]?.runtimeStateSavedAt, '2026-12-31T01:00:00.000Z');
  assert.equal(saved[1]?.runtimeState, undefined);
  assert.throws(() => saveJinkySimulationRuntimeState(shelf, 'missing', {}), /Save this simulation/);
  assert.throws(() => saveJinkySimulationRuntimeState(shelf, 'one', { value: 'x'.repeat(12001) }), /12,000/);
});

test('loads a valid saved runtime snapshot and ignores an oversized optional snapshot', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const stored = [
    { ...item('restorable'), runtimeState: { scene: 'night', tick: 42 }, runtimeStateSavedAt: '2026-12-31T01:00:00.000Z' },
    { ...item('html-only'), runtimeState: { payload: 'x'.repeat(12001) }, runtimeStateSavedAt: '2026-12-31T01:00:00.000Z' },
  ];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify(stored) },
  });
  try {
    const loaded = loadJinkySimulationShelf();
    assert.deepEqual(loaded[0]?.runtimeState, { scene: 'night', tick: 42 });
    assert.equal(loaded[0]?.runtimeStateSavedAt, '2026-12-31T01:00:00.000Z');
    assert.equal(loaded[1]?.runtimeState, undefined);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});
