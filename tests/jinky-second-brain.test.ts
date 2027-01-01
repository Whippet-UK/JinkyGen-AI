import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { registerJinkySecondBrainServices } from '../server/services/jinky-second-brain-services.ts';
import {
  buildHierarchicalBrainLayout,
  buildInitialBrainLayout,
  computeFolderRecursiveSizes,
  findShortestBrainPath,
  runBrainForceIterations,
} from '../src/components/jinky/secondBrainForceLayout.ts';
import {
  findDuplicateAndLargeFiles,
  getStudioHandoffForFile,
  sortAndFilterDrawerItems,
} from '../src/components/jinky/secondBrainUiHelpers.tsx';

test('Second Brain API scans a folder, builds links, enforces path containment, and hides sensitive files', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-brain-test-'));
  const docsDir = path.join(tmpDir, 'notes');
  const srcDir = path.join(tmpDir, 'src');
  const pyDir = path.join(tmpDir, 'py');
  const cppDir = path.join(tmpDir, 'cpp');
  fs.mkdirSync(docsDir);
  fs.mkdirSync(srcDir);
  fs.mkdirSync(pyDir);
  fs.mkdirSync(cppDir);

  fs.writeFileSync(path.join(docsDir, 'alpha.md'), '# Alpha\nSee [[beta]] and #roadmap\nUniqueNeedleToken\n');
  fs.writeFileSync(path.join(docsDir, 'beta.md'), '# Beta\nConnected note #roadmap\n');
  fs.writeFileSync(path.join(srcDir, 'index.ts'), "import { helper } from './helper';\nexport const x = helper;\n");
  fs.writeFileSync(path.join(srcDir, 'helper.ts'), 'export const helper = 42;\n');
  fs.writeFileSync(path.join(pyDir, 'main.py'), 'from .utils import greet\n');
  fs.writeFileSync(path.join(pyDir, 'utils.py'), 'def greet():\n  return "hi"\n');
  fs.writeFileSync(path.join(cppDir, 'engine.cpp'), '#include "engine.h"\nint main() { return 0; }\n');
  fs.writeFileSync(path.join(cppDir, 'engine.h'), '#pragma once\n');
  // Minimal 1x1 PNG buffer
  fs.writeFileSync(
    path.join(docsDir, 'dot.png'),
    Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c4944415408d763f8ffff3f0005fe02fea7d66b4d0000000049454e44ae426082', 'hex'),
  );
  fs.writeFileSync(path.join(tmpDir, '.env'), 'SECRET=should_not_appear\n');

  const app = express();
  app.use(express.json());
  registerJinkySecondBrainServices(app, { isLocalRequest: () => true });
  const server = app.listen(0);
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  try {
    const drivesRes = await fetch(`${baseUrl}/api/jinky/second-brain/drives`);
    assert.equal(drivesRes.status, 200);
    const drivesData = await drivesRes.json() as { drives: Array<{ label: string; path: string }> };
    assert.ok(Array.isArray(drivesData.drives) && drivesData.drives.length > 0);

    const browseRes = await fetch(`${baseUrl}/api/jinky/second-brain/browse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dirPath: tmpDir }),
    });
    assert.equal(browseRes.status, 200);
    const browseData = await browseRes.json() as { folders: Array<{ name: string; path: string }> };
    assert.deepEqual(browseData.folders.map((folder) => folder.name), ['cpp', 'notes', 'py', 'src']);

    const scanRes = await fetch(`${baseUrl}/api/jinky/second-brain/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: tmpDir, maxNodes: 100, maxDepth: 4 }),
    });
    assert.equal(scanRes.status, 200);
    const graph = await scanRes.json() as {
      rootPath: string;
      nodes: Array<{ id: string; name: string; path: string; isFile: boolean; sizeBytes: number; parentId: string | null; depth: number }>;
      edges: Array<{ source: string; target: string; kind: string }>;
    };

    const names = graph.nodes.map((node) => node.name);
    assert.ok(names.includes('alpha.md'));
    assert.ok(names.includes('beta.md'));
    assert.ok(names.includes('index.ts'));
    assert.ok(names.includes('helper.ts'));
    assert.ok(names.includes('main.py'));
    assert.ok(names.includes('engine.cpp'));
    assert.ok(!names.includes('.env'), '.env must be excluded from Second Brain scan');

    assert.ok(graph.edges.some((edge) => edge.kind === 'wikilink'), 'Should link [[beta]] wikilink');
    assert.ok(graph.edges.some((edge) => edge.kind === 'import'), 'Should link relative imports');

    const byName = new Map(graph.nodes.map((n) => [n.name, n]));
    const pyMain = byName.get('main.py')!;
    const pyUtils = byName.get('utils.py')!;
    assert.ok(
      graph.edges.some((e) => e.kind === 'import' && ((e.source === pyMain.id && e.target === pyUtils.id) || (e.source === pyUtils.id && e.target === pyMain.id))),
      'Should link Python relative import from .utils',
    );
    const cppEngine = byName.get('engine.cpp')!;
    const cppHeader = byName.get('engine.h')!;
    assert.ok(
      graph.edges.some((e) => e.kind === 'import' && ((e.source === cppEngine.id && e.target === cppHeader.id) || (e.source === cppHeader.id && e.target === cppEngine.id))),
      'Should link C++ local #include "engine.h"',
    );

    // Read an allowed file inside the scanned root.
    const alphaNode = byName.get('alpha.md')!;
    const readOk = await fetch(`${baseUrl}/api/jinky/second-brain/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, filePath: alphaNode.path }),
    });
    assert.equal(readOk.status, 200);
    const content = await readOk.json() as { isText: boolean; content: string };
    assert.equal(content.isText, true);
    assert.match(content.content, /Alpha/);

    // Block path traversal outside the scanned root.
    const readOutside = await fetch(`${baseUrl}/api/jinky/second-brain/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, filePath: path.join(tmpDir, '..', 'outside.txt') }),
    });
    assert.equal(readOutside.status, 403);

    // Block sensitive .env read even if caller guesses its exact path.
    const readSecret = await fetch(`${baseUrl}/api/jinky/second-brain/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, filePath: path.join(tmpDir, '.env') }),
    });
    assert.equal(readSecret.status, 403);

    // Full-text content search matches token + line number and skips .env secrets.
    const searchRes = await fetch(`${baseUrl}/api/jinky/second-brain/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, query: 'UniqueNeedleToken' }),
    });
    assert.equal(searchRes.status, 200);
    const searchData = await searchRes.json() as {
      matches: Array<{ name: string; lineNumber: number | null; matchKind: string; snippet: string }>;
    };
    assert.equal(searchData.matches.length, 1);
    assert.equal(searchData.matches[0].name, 'alpha.md');
    assert.equal(searchData.matches[0].lineNumber, 3);
    assert.equal(searchData.matches[0].matchKind, 'content');

    const secretSearch = await fetch(`${baseUrl}/api/jinky/second-brain/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, query: 'should_not_appear' }),
    });
    assert.equal(secretSearch.status, 200);
    const secretSearchData = await secretSearch.json() as { matches: unknown[] };
    assert.equal(secretSearchData.matches.length, 0, '.env contents must never appear in search results');

    // Safe media preview route serves allowlisted images with nosniff and blocks unsupported/outside paths.
    const dotPng = byName.get('dot.png')!;
    const mediaOk = await fetch(
      `${baseUrl}/api/jinky/second-brain/media?rootPath=${encodeURIComponent(graph.rootPath)}&filePath=${encodeURIComponent(dotPng.path)}`,
    );
    assert.equal(mediaOk.status, 200);
    assert.equal(mediaOk.headers.get('content-type'), 'image/png');
    assert.equal(mediaOk.headers.get('x-content-type-options'), 'nosniff');

    const mediaUnsupported = await fetch(
      `${baseUrl}/api/jinky/second-brain/media?rootPath=${encodeURIComponent(graph.rootPath)}&filePath=${encodeURIComponent(alphaNode.path)}`,
    );
    assert.equal(mediaUnsupported.status, 415);

    const mediaOutside = await fetch(
      `${baseUrl}/api/jinky/second-brain/media?rootPath=${encodeURIComponent(graph.rootPath)}&filePath=${encodeURIComponent(path.join(tmpDir, '..', 'outside.png'))}`,
    );
    assert.equal(mediaOutside.status, 403);

    // Verify force layout, hierarchical tree layout, recursive sizes, and shortest path tracing.
    const positions = buildInitialBrainLayout(graph.nodes as never, graph.edges as never);
    runBrainForceIterations(graph.nodes as never, graph.edges as never, positions, { repel: 140, linkLength: 20, iterations: 12 });
    assert.equal(positions.size, graph.nodes.length);

    const treePositions = buildHierarchicalBrainLayout(graph.nodes as never);
    assert.equal(treePositions.size, graph.nodes.length);
    const rootNode = graph.nodes.find((node) => node.depth === 0)!;
    assert.ok(treePositions.get(rootNode.id)!.y > treePositions.get(alphaNode.id)!.y, 'Root shelf should sit above child files in tree layout');

    const sizes = computeFolderRecursiveSizes(graph.nodes as never);
    const notesFolder = byName.get('notes')!;
    assert.ok((sizes.get(notesFolder.id) ?? 0) >= alphaNode.sizeBytes, 'Folder recursive size should roll up child files');
    assert.ok((sizes.get(rootNode.id) ?? 0) >= (sizes.get(notesFolder.id) ?? 0), 'Root size should include subfolder totals');

    const betaNode = byName.get('beta.md')!;
    const shortest = findShortestBrainPath(graph.edges as never, alphaNode.id, betaNode.id);
    assert.deepEqual(shortest, [alphaNode.id, betaNode.id]);

    // Recent-changes endpoint initializes snapshot then reports a newly modified file.
    const watchInit = await fetch(`${baseUrl}/api/jinky/second-brain/recent-changes?rootPath=${encodeURIComponent(graph.rootPath)}`);
    assert.equal(watchInit.status, 200);
    const watchInitData = await watchInit.json() as { initialized: boolean; changedPaths: string[] };
    assert.equal(watchInitData.initialized, false);
    assert.deepEqual(watchInitData.changedPaths, []);

    const bumped = new Date(Date.now() + 5000);
    fs.utimesSync(alphaNode.path, bumped, bumped);
    const watchNext = await fetch(`${baseUrl}/api/jinky/second-brain/recent-changes?rootPath=${encodeURIComponent(graph.rootPath)}`);
    assert.equal(watchNext.status, 200);
    const watchNextData = await watchNext.json() as { initialized: boolean; changedPaths: string[] };
    assert.equal(watchNextData.initialized, true);
    assert.ok(watchNextData.changedPaths.includes(alphaNode.path));

    const watchUnscanned = await fetch(`${baseUrl}/api/jinky/second-brain/recent-changes?rootPath=${encodeURIComponent(path.dirname(tmpDir))}`);
    assert.equal(watchUnscanned.status, 403);

    // Reveal endpoint blocks outside-root and sensitive files.
    const revealOutside = await fetch(`${baseUrl}/api/jinky/second-brain/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, filePath: path.join(tmpDir, '..', 'outside.txt') }),
    });
    assert.equal(revealOutside.status, 403);

    const revealSecret = await fetch(`${baseUrl}/api/jinky/second-brain/reveal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: graph.rootPath, filePath: path.join(tmpDir, '.env') }),
    });
    assert.equal(revealSecret.status, 403);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Second Brain UI helpers sort/filter pop-up grid, audit duplicates, and map studio hand-offs', () => {
  const sample = [
    { id: 'd1', name: 'z_folder', isFile: false, sizeBytes: 0, modifiedAt: '2026-01-01T00:00:00Z' },
    { id: 'f1', name: 'small.txt', isFile: true, sizeBytes: 100, modifiedAt: '2026-02-01T00:00:00Z' },
    { id: 'f2', name: 'model.gguf', isFile: true, sizeBytes: 5_000_000, modifiedAt: '2026-03-01T00:00:00Z' },
    { id: 'f3', name: 'MODEL.gguf', isFile: true, sizeBytes: 5_000_000, modifiedAt: '2026-04-01T00:00:00Z' },
  ] as never[];

  assert.equal(sortAndFilterDrawerItems(sample, 'name')[0].id, 'd1');
  assert.equal(sortAndFilterDrawerItems(sample, 'size')[0].id, 'f2');
  assert.equal(sortAndFilterDrawerItems(sample, 'recent')[0].id, 'f3');
  assert.equal(sortAndFilterDrawerItems(sample, 'name', 'small').length, 1);

  const audit = findDuplicateAndLargeFiles(sample);
  assert.equal(audit.duplicates.length, 1);
  assert.equal(audit.totalDuplicateWasteBytes, 5_000_000);
  assert.equal(audit.largestFiles[0].sizeBytes, 5_000_000);

  assert.equal(getStudioHandoffForFile('qwen.gguf')?.studioLabel, 'Local Models');
  assert.equal(getStudioHandoffForFile('prop.glb')?.studioLabel, 'Blender / C2C');
  assert.equal(getStudioHandoffForFile('clip.wav')?.studioLabel, 'AudioDeck');
  assert.equal(getStudioHandoffForFile('shot.png')?.studioLabel, 'Image Studio');
  assert.equal(getStudioHandoffForFile('notes.ics')?.studioLabel, 'Local Knowledge');
  assert.equal(getStudioHandoffForFile('readme.txt'), null);
});
