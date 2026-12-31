import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chunkRagDocument,
  buildLocalKnowledgeGraph,
  computeLocalEmbeddingVector,
  cosineSimilarity,
  convertIcsCalendarToText,
  isAllowedRagFileName,
  isRagSourceMetadataUnchanged,
  mergeRagDocumentCollection,
  normalizeRagDocumentCollection,
  MAX_RAG_TOTAL_BYTES,
  removeMissingRagFolderDocuments,
  retrieveLocalRagContext,
  sanitizeRagDocument,
  upsertRagDocumentCollection,
  tokenizeRagText,
  type RagDocument,
} from '../src/utils/jinkyLocalRag.ts';

function makeDoc(overrides: Partial<RagDocument> & { name: string; content?: string }): RagDocument {
  const clean = sanitizeRagDocument({
    id: overrides.id ?? `doc-${overrides.name}`,
    content: overrides.content ?? 'Sample document content.',
    scope: overrides.scope ?? 'global',
    projectId: overrides.projectId ?? null,
    enabled: overrides.enabled ?? true,
    ...overrides,
  });
  assert.ok(clean);
  return clean;
}

test('tokenizeRagText strips stop words and short tokens', () => {
  assert.deepEqual(tokenizeRagText('How do we configure FFmpeg_bin for WAV?'), ['do', 'configure', 'ffmpeg_bin', 'wav']);
});

test('chunkRagDocument preserves 1-based line ranges with overlap', () => {
  const lines = Array.from({ length: 40 }, (_, i) => `Line ${i + 1}: ` + 'sample text '.repeat(6));
  const doc = makeDoc({ name: 'guide.md', content: lines.join('\n') });
  const chunks = chunkRagDocument(doc, 350);
  assert.ok(chunks.length >= 4);
  assert.equal(chunks[0].lineStart, 1);
  assert.equal(chunks[chunks.length - 1].lineEnd, 40);
  assert.ok(chunks[1].lineStart <= chunks[0].lineEnd, 'chunks should overlap');
});

test('retrieveLocalRagContext ranks relevant document first with line citations', () => {
  const docs = [
    makeDoc({
      name: 'audio-notes.md',
      content: 'Unrelated header\n\nKokoro sidecar runs on CPU only using loopback port 8765.\nKeep WAV PCM validation active.',
    }),
    makeDoc({
      name: 'blender-notes.md',
      content: 'Blender styled asset preset uses bevel and Principled BSDF materials.\nExports GLB and PNG sprites.',
    }),
  ];
  const result = retrieveLocalRagContext('Kokoro loopback port', docs, null, { topK: 2 });
  assert.equal(result.hits.length, 1);
  assert.equal(result.hits[0].docName, 'audio-notes.md');
  assert.equal(result.hits[0].lineStart, 1);
  assert.match(result.contextBlock, /\[Source: audio-notes\.md lines 1-4\]/);
  assert.match(result.contextBlock, /reference data only/);
});

test('retrieveLocalRagContext respects scope, enabled flag, unrelated queries, and char budget', () => {
  const docs = [
    makeDoc({
      name: 'proj-a.txt',
      scope: 'project',
      projectId: 'a',
      content: 'Secret turbine calibration offset is 42.5 degrees. ' + 'extra context '.repeat(60),
    }),
    makeDoc({
      name: 'disabled.txt',
      enabled: false,
      content: 'Turbine calibration offset is 99.9 degrees.',
    }),
  ];
  assert.equal(retrieveLocalRagContext('turbine calibration', docs, 'b').hits.length, 0);
  assert.equal(retrieveLocalRagContext('unrelated banana', docs, 'a').hits.length, 0);

  const bounded = retrieveLocalRagContext('turbine calibration', docs, 'a', { topK: 3, charBudget: 500 });
  assert.equal(bounded.hits.length, 1);
  assert.equal(bounded.truncated, true);
  assert.ok(bounded.totalChars <= 502);
});

test('isAllowedRagFileName permits text/code files and rejects binaries', () => {
  assert.equal(isAllowedRagFileName('README.md'), true);
  assert.equal(isAllowedRagFileName('server.ts'), true);
  assert.equal(isAllowedRagFileName('model.gguf'), false);
  assert.equal(isAllowedRagFileName('archive.zip'), false);
});

test('local hashed n-gram vectors match morphological variants offline and separate unrelated text', () => {
  const v1 = computeLocalEmbeddingVector('turbine calibration procedure');
  const v2 = computeLocalEmbeddingVector('calibrating turbines offset');
  const v3 = computeLocalEmbeddingVector('chocolate banana milkshake');
  assert.equal(v1.length, 128);
  assert.ok(cosineSimilarity(v1, v2) > cosineSimilarity(v1, v3));
  assert.ok(cosineSimilarity(v1, v2) > 0.25);

  const docs = [
    makeDoc({ name: 'engine.md', content: 'Turbine calibration procedure uses offset sensors.' }),
    makeDoc({ name: 'recipes.md', content: 'Chocolate banana milkshake with cold vanilla cream.' }),
  ];
  const vecOnly = retrieveLocalRagContext('calibrating turbines', docs, null, { mode: 'vector' });
  assert.equal(vecOnly.mode, 'vector');
  assert.equal(vecOnly.hits[0]?.docName, 'engine.md');
  assert.ok((vecOnly.hits[0]?.vectorScore ?? 0) > 0.2);

  const lexOnly = retrieveLocalRagContext('calibrating turbines', docs, null, { mode: 'lexical' });
  assert.equal(lexOnly.mode, 'lexical');
  assert.equal(lexOnly.hits.length, 0);
});


test('backup merge refreshes matching source content without duplicating it', () => {
  const current = makeDoc({ id: 'stable-backup-id', name: 'Docs/plan.md', content: 'old plan', addedAt: '2026-01-01T00:00:00.000Z' });
  const result = mergeRagDocumentCollection([current], [
    { id: 'different-export-id', name: 'docs/PLAN.md', content: 'updated plan', scope: 'global', enabled: true },
    { id: 'new-backup-id', name: 'Docs/risks.md', content: 'risk register', scope: 'global', enabled: true },
    { id: 'bad', name: '../', content: '', scope: 'global' },
  ]);
  assert.equal(result.added, 1);
  assert.equal(result.updated, 1);
  assert.equal(result.skipped, 1);
  assert.equal(result.documents.length, 2);
  assert.equal(result.documents[0].id, 'stable-backup-id');
  assert.equal(result.documents[0].addedAt, '2026-01-01T00:00:00.000Z');
  assert.equal(result.documents[0].content, 'updated plan');
});

test('backup merge does not let a colliding ID overwrite another project scope', () => {
  const projectOne = makeDoc({ id: 'shared-export-id', name: 'plan.md', content: 'project one', scope: 'project', projectId: 'one' });
  const result = mergeRagDocumentCollection([projectOne], [
    { id: 'shared-export-id', name: 'plan.md', content: 'project two', scope: 'project', projectId: 'two', enabled: true },
  ]);
  assert.equal(result.added, 1);
  assert.equal(result.updated, 0);
  assert.equal(result.documents.length, 2);
  assert.equal(result.documents.find(doc => doc.projectId === 'one')?.content, 'project one');
  assert.equal(result.documents.find(doc => doc.projectId === 'two')?.content, 'project two');
});

test('backup merge preserves document identity when an exported source was renamed', () => {
  const current = makeDoc({ id: 'renamed-source', name: 'old-name.md', content: 'old text' });
  const result = mergeRagDocumentCollection([current], [
    { id: 'renamed-source', name: 'new-name.md', content: 'new text', scope: 'global', enabled: true },
  ]);
  assert.equal(result.updated, 1);
  assert.equal(result.documents.length, 1);
  assert.equal(result.documents[0].name, 'new-name.md');
  assert.equal(result.documents[0].id, 'renamed-source');
});

test('source metadata survives sanitisation and skips only exact file metadata matches', () => {
  const doc = makeDoc({ name: 'src/index.ts', content: 'const value = 1;', sourceSizeBytes: 42, sourceLastModified: 1700000000000 });
  assert.equal(doc.sourceSizeBytes, 42);
  assert.equal(doc.sourceLastModified, 1700000000000);
  assert.equal(isRagSourceMetadataUnchanged(doc, 42, 1700000000000), true);
  assert.equal(isRagSourceMetadataUnchanged(doc, 43, 1700000000000), false);
  assert.equal(isRagSourceMetadataUnchanged(doc, 42, 1700000000001), false);
  const legacy = makeDoc({ name: 'legacy.md', content: 'old backup' });
  assert.equal(isRagSourceMetadataUnchanged(legacy, 10, 1700000000000), false);
  const sanitised = sanitizeRagDocument({ ...doc, sourceSizeBytes: -1, sourceLastModified: 'yesterday' });
  assert.ok(sanitised);
  assert.equal(sanitised.sourceSizeBytes, undefined);
  assert.equal(sanitised.sourceLastModified, undefined);
});

test('folder reconciliation removes only missing paths inside the selected scope', () => {
  const docs = [
    makeDoc({ id: 'keep', name: 'ProjectA/src/keep.ts', scope: 'project', projectId: 'alpha' }),
    makeDoc({ id: 'stale', name: 'ProjectA/src/stale.ts', scope: 'project', projectId: 'alpha' }),
    makeDoc({ id: 'other-project', name: 'ProjectA/src/stale.ts', scope: 'project', projectId: 'beta' }),
    makeDoc({ id: 'other-folder', name: 'ProjectB/src/stale.ts', scope: 'project', projectId: 'alpha' }),
    makeDoc({ id: 'global', name: 'ProjectA/src/stale.ts', scope: 'global', projectId: null }),
  ];
  const result = removeMissingRagFolderDocuments(docs, 'ProjectA', new Set(['ProjectA/src/keep.ts']), 'project', 'alpha');
  assert.equal(result.removed, 1);
  assert.deepEqual(result.documents.map(doc => doc.id), ['keep', 'other-project', 'other-folder', 'global']);
});

test('folder reconciliation rejects unsafe prefixes and preserves all documents', () => {
  const docs = [makeDoc({ id: 'one', name: 'ProjectA/one.md' })];
  const result = removeMissingRagFolderDocuments(docs, '../', new Set(), 'global', null);
  assert.equal(result.removed, 0);
  assert.deepEqual(result.documents, docs);
});

test('normalizeRagDocumentCollection deduplicates IDs and enforces the total byte budget', () => {
  const first = makeDoc({ id: 'same-id', name: 'first.md', content: 'first source' });
  const duplicate = makeDoc({ id: 'same-id', name: 'duplicate.md', content: 'duplicate source' });
  const fullDocs = Array.from({ length: 11 }, (_, index) =>
    makeDoc({ id: `large-${index}`, name: `large-${index}.md`, content: 'x'.repeat(200 * 1024) }),
  );
  const later = makeDoc({ id: 'later', name: 'later.md', content: 'later source' });
  const bounded = normalizeRagDocumentCollection([first, duplicate, ...fullDocs, later]);
  assert.equal(bounded[0].id, 'same-id');
  assert.equal(bounded.filter(doc => doc.id.startsWith('large-')).length, 10);
  assert.equal(bounded.at(-1)?.id, 'later');
  assert.ok(bounded.reduce((sum, doc) => sum + doc.sizeBytes, 0) <= MAX_RAG_TOTAL_BYTES);
});

test('knowledge graph relationships retain line-level evidence citations', () => {
  const doc = makeDoc({
    name: 'game-pipeline.md',
    content: 'Blender exports assets for UnrealEngine integration.\nThe material pipeline uses Blender and UnrealEngine together.',
  });
  const graph = buildLocalKnowledgeGraph([doc], null);
  const blender = graph.nodes.find(node => node.id === 'blender');
  const unreal = graph.nodes.find(node => node.id === 'unrealengine');
  assert.ok(blender);
  assert.ok(unreal);
  assert.ok(blender.sources.some(source => source.startsWith('game-pipeline.md:')));
  const edge = graph.edges.find(item =>
    (item.source === 'blender' && item.target === 'unrealengine') ||
    (item.source === 'unrealengine' && item.target === 'blender'),
  );
  assert.ok(edge);
  assert.ok(edge.sources.some(source => /^game-pipeline\.md:\d+-\d+$/.test(source)));
});

test('knowledge graph bounds retained evidence while preserving full citation counts', () => {
  const docs = Array.from({ length: 45 }, (_, index) => makeDoc({
    id: 'graph-evidence-' + index,
    name: 'source-' + index + '.md',
    content: 'Blender works with UnrealEngine.',
  }));
  const graph = buildLocalKnowledgeGraph(docs, null);
  const blender = graph.nodes.find(node => node.id === 'blender');
  const edge = graph.edges.find(item =>
    (item.source === 'blender' && item.target === 'unrealengine') ||
    (item.source === 'unrealengine' && item.target === 'blender'),
  );
  assert.ok(blender);
  assert.ok(edge);
  assert.equal(blender.sourceCount, 45);
  assert.equal(edge.sourceCount, 45);
  assert.equal(blender.sources.length, 40);
  assert.equal(edge.sources.length, 40);
});


test('retrieval avoids filling context with overlapping chunks from the same source', () => {
  const repeatedPassages = Array.from({ length: 15 }, (_, index) =>
    `Section ${index + 1}: turbine calibration reference ${'detail '.repeat(35)}`,
  );
  const doc = makeDoc({ name: 'long-manual.md', content: repeatedPassages.join('\n') });
  const result = retrieveLocalRagContext('turbine calibration', [doc], null, { topK: 6, mode: 'lexical' });
  assert.ok(result.hits.length >= 2);
  for (let i = 0; i < result.hits.length; i += 1) {
    for (let j = i + 1; j < result.hits.length; j += 1) {
      const left = result.hits[i];
      const right = result.hits[j];
      const intersection = Math.max(0, Math.min(left.lineEnd, right.lineEnd) - Math.max(left.lineStart, right.lineStart) + 1);
      const smaller = Math.min(left.lineEnd - left.lineStart + 1, right.lineEnd - right.lineStart + 1);
      assert.ok(intersection / smaller < 0.5, 'selected passages should not substantially overlap');
    }
  }
});


test('vector retrieval reflects edited document content when its ID is unchanged', () => {
  const original = makeDoc({
    id: 'editable-source',
    name: 'notes.md',
    content: 'Chocolate banana milkshake with vanilla cream.',
  });
  const edited = makeDoc({
    id: 'editable-source',
    name: 'notes.md',
    content: 'Turbine calibration procedure uses offset sensors.',
  });
  const before = retrieveLocalRagContext('chocolate banana', [original], null, { mode: 'vector' });
  const after = retrieveLocalRagContext('turbine calibration', [edited], null, { mode: 'vector' });
  assert.equal(before.hits[0]?.docId, 'editable-source');
  assert.equal(after.hits[0]?.docId, 'editable-source');
  assert.match(after.hits[0]?.text ?? '', /Turbine calibration/);
});


test('retrieval boosts exact multi-term phrases and broader query concept coverage', () => {
  const docs = [
    makeDoc({
      id: 'exact-phrase',
      name: 'exact.md',
      content: 'The Unreal Engine asset import pipeline validates local FBX files before import.',
    }),
    makeDoc({
      id: 'partial-match',
      name: 'partial.md',
      content: 'Unreal assets are useful. FBX export can be configured separately.',
    }),
  ];
  const exact = retrieveLocalRagContext('asset import pipeline', docs, null, { mode: 'lexical', topK: 2 });
  assert.equal(exact.hits[0]?.docId, 'exact-phrase');
  assert.ok((exact.hits[0]?.score ?? 0) > (exact.hits[1]?.score ?? 0));

  const coverage = retrieveLocalRagContext('Unreal FBX import pipeline', [
    makeDoc({ id: 'wide', name: 'wide.md', content: 'Unreal FBX import pipeline supports repeatable game asset handoff.' }),
    makeDoc({ id: 'narrow', name: 'narrow.md', content: 'Unreal FBX export is available.' }),
  ], null, { mode: 'lexical', topK: 2 });
  assert.equal(coverage.hits[0]?.docId, 'wide');
});


test('vector retrieval applies query concept coverage independently of lexical BM25 scoring', () => {
  const docs = [
    makeDoc({ id: 'broad-vector', name: 'broad.md', content: 'Turbine calibration offset sensors provide a repeatable diagnostic procedure.' }),
    makeDoc({ id: 'narrow-vector', name: 'narrow.md', content: 'Turbine inspection is useful for maintenance.' }),
  ];
  const result = retrieveLocalRagContext('turbine calibration offset sensors', docs, null, { mode: 'vector', topK: 2 });
  const broad = result.hits.find(hit => hit.docId === 'broad-vector');
  const narrow = result.hits.find(hit => hit.docId === 'narrow-vector');
  assert.ok(broad);
  assert.ok(narrow);
  assert.ok((broad.lexicalScore ?? 0) > (narrow.lexicalScore ?? 0));
  assert.ok((broad.score ?? 0) > (narrow.score ?? 0));
});


test('local knowledge accepts common game-development source formats but excludes binary assets and secrets', () => {
  for (const name of ['CharacterController.cs', 'robot.gd', 'robot.tscn', 'surface.gdshader', 'asset.uproject', 'pipeline.uplugin', 'lighting.hlsl', 'material.glsl', 'notes.mdx', 'design.rst']) assert.equal(isAllowedRagFileName(name), true, name);
  for (const name of ['character.uasset', 'models.fbx', 'weights.blend', '.env', 'weights.gguf']) assert.equal(isAllowedRagFileName(name), false, name);
});

test('re-indexing a source refreshes content while preserving citation identity', () => {
  const original = makeDoc({ id: 'stable-source-id', name: 'Project/Scripts/robot.gd', content: 'old robot controller', addedAt: '2026-01-01T00:00:00.000Z' });
  const result = upsertRagDocumentCollection([original], { name: 'Project/Scripts/robot.gd', content: 'new robot controller with pathfinding', scope: 'global', enabled: true });
  assert.equal(result.status, 'updated');
  assert.equal(result.documents.length, 1);
  assert.equal(result.documents[0].id, 'stable-source-id');
  assert.equal(result.documents[0].addedAt, '2026-01-01T00:00:00.000Z');
  assert.match(result.documents[0].content, /pathfinding/);
});

test('same-named sources in separate project scopes remain independent', () => {
  const first = makeDoc({ id: 'project-one', name: 'Docs/design.md', content: 'project one', scope: 'project', projectId: 'one' });
  const result = upsertRagDocumentCollection([first], { name: 'Docs/design.md', content: 'project two', scope: 'project', projectId: 'two' });
  assert.equal(result.status, 'added');
  assert.equal(result.documents.length, 2);
});

test('refreshing a source is allowed at the document-count limit but adding another is rejected', () => {
  const docs = Array.from({ length: 30 }, (_, index) => makeDoc({ id: 'source-' + index, name: 'source-' + index + '.md', content: 'source text' }));
  const refreshed = upsertRagDocumentCollection(docs, { name: 'source-0.md', content: 'refreshed source text', scope: 'global', enabled: true });
  assert.equal(refreshed.status, 'updated');
  assert.equal(refreshed.documents.length, 30);
  const rejected = upsertRagDocumentCollection(refreshed.documents, { name: 'new-source.md', content: 'new', scope: 'global', enabled: true });
  assert.equal(rejected.status, 'rejected');
  assert.equal(rejected.reason, 'document-limit');
});


test('RAG upsert refreshes case-only path changes without duplicating a source', () => {
  const original = makeDoc({ id: 'case-path', name: 'Assets/Robot/Readme.md', content: 'Original notes.' });
  const result = upsertRagDocumentCollection([original], {
    name: 'assets/robot/README.MD',
    content: 'Refreshed notes.',
    scope: 'global',
    enabled: true,
  });
  assert.equal(result.status, 'updated');
  assert.equal(result.documents.length, 1);
  assert.equal(result.documents[0].id, original.id);
  assert.equal(result.documents[0].addedAt, original.addedAt);
  assert.equal(result.documents[0].name, 'assets/robot/README.MD');
  assert.equal(result.documents[0].content, 'Refreshed notes.');
});

test('RAG upsert enforces total byte budget after subtracting the source being replaced', () => {
  const fillers = Array.from({ length: 9 }, (_, index) =>
    makeDoc({ id: `filler-${index}`, name: `filler-${index}.md`, content: 'f'.repeat(200 * 1024) }),
  );
  const original = makeDoc({ id: 'replace-me', name: 'large.md', content: 'a'.repeat(1024) });
  const companion = makeDoc({ id: 'companion', name: 'companion.md', content: 'b'.repeat(60 * 1024) });
  const existing = [...fillers, original, companion];
  const replacement = upsertRagDocumentCollection(existing, {
    name: 'LARGE.md',
    content: 'c'.repeat(150 * 1024),
    scope: 'global',
    enabled: true,
  });
  assert.equal(replacement.status, 'updated');
  assert.equal(replacement.documents.length, existing.length);
  assert.ok(replacement.documents.reduce((sum, doc) => sum + doc.sizeBytes, 0) <= MAX_RAG_TOTAL_BYTES);

  const rejected = upsertRagDocumentCollection(existing, {
    name: 'large.md',
    content: 'd'.repeat(200 * 1024),
    scope: 'global',
    enabled: true,
  });
  assert.equal(rejected.status, 'rejected');
  assert.equal(rejected.reason, 'total-byte-limit');
  assert.equal(rejected.documents.find(doc => doc.id === original.id)?.content, original.content);
});


test('chunkRagDocument starts a fresh chunk at Markdown section headings near a boundary', () => {
  const doc = makeDoc({
    name: 'sections.md',
    content: [
      'Overview ' + 'a'.repeat(25),
      'Background ' + 'b'.repeat(25),
      '## Gameplay',
      'Gameplay systems include navigation, combat and inventory.',
      '## Audio',
      'Audio uses spatial attenuation and mixer buses.',
    ].join('\n'),
  });
  const chunks = chunkRagDocument(doc, 80);
  const gameplayChunk = chunks.find(chunk => chunk.text.includes('Gameplay systems'));
  const audioChunk = chunks.find(chunk => chunk.text.includes('spatial attenuation'));
  assert.ok(gameplayChunk);
  assert.ok(audioChunk);
  assert.match(gameplayChunk.text, /^## Gameplay\n/);
  assert.match(audioChunk.text, /^## Audio\n/);
  assert.equal(gameplayChunk.lineStart, 3);
  assert.equal(audioChunk.lineStart, 5);
});


test('iCalendar import produces readable event notes with escaped text and timestamps', () => {
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'BEGIN:VEVENT',
    'SUMMARY:Project review\\, Q1',
    'DTSTART:20270115T093000Z',
    'DTEND:20270115T101500Z',
    'LOCATION:Room 4',
    'DESCRIPTION:Discuss roadmap\\nRisks and delivery',
    'RRULE:FREQ=WEEKLY;COUNT=4',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  const text = convertIcsCalendarToText(ics);
  assert.match(text, /exported snapshot; not live calendar data/);
  assert.match(text, /Event: Project review, Q1/);
  assert.match(text, /Start: 2027-01-15 09:30 UTC/);
  assert.match(text, /Location: Room 4/);
  assert.match(text, /Discuss roadmap\nRisks and delivery/);
  assert.match(text, /Recurrence rule: FREQ=WEEKLY;COUNT=4/);
});

test('iCalendar import unfolds folded lines and rejects malformed or empty calendars', () => {
  const ics = 'BEGIN:VCALENDAR\nBEGIN:VEVENT\nSUMMARY:Quarterly\n review\nEND:VEVENT\nEND:VCALENDAR';
  assert.match(convertIcsCalendarToText(ics), /Event: Quarterlyreview/);
  assert.throws(() => convertIcsCalendarToText('not a calendar'), /valid iCalendar/);
  assert.throws(() => convertIcsCalendarToText('BEGIN:VCALENDAR\nEND:VCALENDAR'), /no VEVENT/);
});

test('iCalendar import preserves TZID wall-clock times and marks all-day events', () => {
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT',
    'SUMMARY:Local planning',
    'DTSTART;TZID="America/New_York":20270115T093000',
    'DTEND;TZID=America/New_York:20270115T103000', 'END:VEVENT',
    'BEGIN:VEVENT', 'SUMMARY:Bank holiday',
    'DTSTART;VALUE=DATE:20270118', 'DTEND;VALUE=DATE:20270119',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\n');
  const text = convertIcsCalendarToText(ics);
  assert.match(text, /Start: 2027-01-15 09:30 \(America\/New_York\)/);
  assert.match(text, /End: 2027-01-15 10:30 \(America\/New_York\)/);
  assert.match(text, /Start: 2027-01-18 \(all-day\)/);
  assert.match(text, /End: 2027-01-19 \(all-day\)/);
});

test('iCalendar extension is accepted by the local knowledge file filter', () => {
  assert.equal(isAllowedRagFileName('personal-calendar.ics'), true);
});
