import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { registerJinkySecondBrainServices } from '../server/services/jinky-second-brain-services.ts';
import { buildInitialBrainLayout, findShortestBrainPath, runBrainForceIterations } from '../src/components/jinky/secondBrainForceLayout.ts';

test('Second Brain API scans a folder, builds links, enforces path containment, and hides sensitive files', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pf-brain-test-'));
  const docsDir = path.join(tmpDir, 'notes');
  const srcDir = path.join(tmpDir, 'src');
  fs.mkdirSync(docsDir);
  fs.mkdirSync(srcDir);

  fs.writeFileSync(path.join(docsDir, 'alpha.md'), '# Alpha\nSee [[beta]] and #roadmap\n');
  fs.writeFileSync(path.join(docsDir, 'beta.md'), '# Beta\nConnected note #roadmap\n');
  fs.writeFileSync(path.join(srcDir, 'index.ts'), "import { helper } from './helper';\nexport const x = helper;\n");
  fs.writeFileSync(path.join(srcDir, 'helper.ts'), 'export const helper = 42;\n');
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
    assert.deepEqual(browseData.folders.map((folder) => folder.name), ['notes', 'src']);

    const scanRes = await fetch(`${baseUrl}/api/jinky/second-brain/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rootPath: tmpDir, maxNodes: 100, maxDepth: 4 }),
    });
    assert.equal(scanRes.status, 200);
    const graph = await scanRes.json() as {
      rootPath: string;
      nodes: Array<{ id: string; name: string; path: string }>;
      edges: Array<{ source: string; target: string; kind: string }>;
    };

    const names = graph.nodes.map((node) => node.name);
    assert.ok(names.includes('alpha.md'));
    assert.ok(names.includes('beta.md'));
    assert.ok(names.includes('index.ts'));
    assert.ok(names.includes('helper.ts'));
    assert.ok(!names.includes('.env'), '.env must be excluded from Second Brain scan');

    assert.ok(graph.edges.some((edge) => edge.kind === 'wikilink'), 'Should link [[beta]] wikilink');
    assert.ok(graph.edges.some((edge) => edge.kind === 'import'), 'Should link relative TS import');

    // Read an allowed file inside the scanned root.
    const alphaNode = graph.nodes.find((node) => node.name === 'alpha.md')!;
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

    // Verify force layout and shortest path tracing.
    const positions = buildInitialBrainLayout(graph.nodes as never, graph.edges as never);
    runBrainForceIterations(graph.nodes as never, graph.edges as never, positions, { repel: 140, linkLength: 20, iterations: 12 });
    assert.equal(positions.size, graph.nodes.length);
    const betaNode = graph.nodes.find((node) => node.name === 'beta.md')!;
    const shortest = findShortestBrainPath(graph.edges as never, alphaNode.id, betaNode.id);
    assert.deepEqual(shortest, [alphaNode.id, betaNode.id]);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
