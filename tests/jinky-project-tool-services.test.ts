import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createJinkyProjectRecord, getJinkyProjectWorkspaceRoot } from '../server/services/jinky-project-services.ts';
import { registerJinkyProjectToolServices } from '../server/services/jinky-project-tool-services.ts';

test('requires a one-use, project-bound user approval ticket for project writes', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-jinky-tool-api-'));
  const previousRoot = process.env.JINKY_PROJECTS_DIR;
  process.env.JINKY_PROJECTS_DIR = root;
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  registerJinkyProjectToolServices(app, { isLocalRequest: () => true });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port.');
    const project = await createJinkyProjectRecord({ name: 'Tool API test' });
    const base = `http://127.0.0.1:${address.port}/api/jinky/projects/${project.id}/tools/`;
    const workspace = await getJinkyProjectWorkspaceRoot(project.id);

    const directWrite = await fetch(base + 'run', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: 'workspace.create', input: { path: 'note.md', content: 'hello' } }) });
    assert.equal(directWrite.status, 403);
    await assert.rejects(fs.access(path.join(workspace, 'note.md')));

    const preparedResponse = await fetch(base + 'prepare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: 'workspace.create', input: { path: 'note.md', content: 'hello' } }) });
    assert.equal(preparedResponse.status, 201);
    const prepared = await preparedResponse.json() as { approvalId: string; summary: { path: string; bytes: number } };
    assert.equal(prepared.summary.path, 'note.md');
    assert.equal(prepared.summary.bytes, 5);
    await assert.rejects(fs.access(path.join(workspace, 'note.md')));

    const cancelled = await fetch(base + 'approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approvalId: prepared.approvalId, approved: false }) });
    assert.equal(cancelled.status, 200);
    await assert.rejects(fs.access(path.join(workspace, 'note.md')));
    const replay = await fetch(base + 'approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }) });
    assert.equal(replay.status, 404);

    const secondPreparedResponse = await fetch(base + 'prepare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: 'workspace.create', input: { path: 'note.md', content: 'hello' } }) });
    const secondPrepared = await secondPreparedResponse.json() as { approvalId: string };
    const approved = await fetch(base + 'approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ approvalId: secondPrepared.approvalId, approved: true }) });
    assert.equal(approved.status, 200);
    const payload = await approved.json() as { tool: string; approved: boolean; result: { path: string }; elapsedMs: number };
    assert.equal(payload.approved, true);
    assert.equal(payload.tool, 'workspace.create');
    assert.equal(payload.result.path, 'note.md');
    assert.ok(Number.isFinite(payload.elapsedMs));
    assert.equal(await fs.readFile(path.join(workspace, 'note.md'), 'utf8'), 'hello');

    const directUpdate = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.update', input: { path: 'note.md', content: 'direct write', expectedSha256: 'a'.repeat(64) } }),
    });
    assert.equal(directUpdate.status, 403);
    const readResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.read', input: { path: 'note.md' } }),
    });
    const readPayload = await readResponse.json() as { result: { sha256: string } };
    const stalePreparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.update', input: { path: 'note.md', content: 'stale update', expectedSha256: readPayload.result.sha256 } }),
    });
    assert.equal(stalePreparedResponse.status, 201);
    const stalePrepared = await stalePreparedResponse.json() as { approvalId: string; summary: { expectedSha256: string } };
    assert.equal(stalePrepared.summary.expectedSha256, readPayload.result.sha256);
    await fs.writeFile(path.join(workspace, 'note.md'), 'external change', 'utf8');
    const staleApproval = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: stalePrepared.approvalId, approved: true }),
    });
    assert.equal(staleApproval.status, 400);
    assert.equal(await fs.readFile(path.join(workspace, 'note.md'), 'utf8'), 'external change');

    const currentReadResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.read', input: { path: 'note.md' } }),
    });
    const currentRead = await currentReadResponse.json() as { result: { sha256: string } };
    const updatePreparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.update', input: { path: 'note.md', content: 'approved update', expectedSha256: currentRead.result.sha256 } }),
    });
    assert.equal(updatePreparedResponse.status, 201);
    const updatePrepared = await updatePreparedResponse.json() as { approvalId: string };
    const updateApproval = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: updatePrepared.approvalId, approved: true }),
    });
    assert.equal(updateApproval.status, 200);
    const updatePayload = await updateApproval.json() as { tool: string; result: { backupPath: string; previousSha256: string } };
    assert.equal(updatePayload.tool, 'workspace.update');
    assert.equal(updatePayload.result.previousSha256, currentRead.result.sha256);
    assert.equal(await fs.readFile(path.join(workspace, 'note.md'), 'utf8'), 'approved update');

    const directCopy = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.copy', input: { sourcePath: 'note.md', destinationPath: 'copy.md', expectedSha256: currentRead.result.sha256 } }),
    });
    assert.equal(directCopy.status, 403);
    const copySourceResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.read', input: { path: 'note.md' } }),
    });
    const copySource = await copySourceResponse.json() as { result: { sha256: string } };
    const copyPreparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.copy', input: { sourcePath: 'note.md', destinationPath: 'copy.md', expectedSha256: copySource.result.sha256 } }),
    });
    assert.equal(copyPreparedResponse.status, 201);
    const copyPrepared = await copyPreparedResponse.json() as { approvalId: string; summary: { bytes: number; sourcePath: string; destinationPath: string } };
    assert.equal(copyPrepared.summary.sourcePath, 'note.md');
    assert.equal(copyPrepared.summary.destinationPath, 'copy.md');
    assert.equal(copyPrepared.summary.bytes, Buffer.byteLength('approved update'));
    const copyApproved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: copyPrepared.approvalId, approved: true }),
    });
    assert.equal(copyApproved.status, 200);
    assert.equal(await fs.readFile(path.join(workspace, 'note.md'), 'utf8'), 'approved update');
    assert.equal(await fs.readFile(path.join(workspace, 'copy.md'), 'utf8'), 'approved update');

    const moveReadResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.read', input: { path: 'note.md' } }),
    });
    const moveRead = await moveReadResponse.json() as { result: { sha256: string } };
    const directMove = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.move', input: { sourcePath: 'note.md', destinationPath: 'moved.md', expectedSha256: moveRead.result.sha256 } }),
    });
    assert.equal(directMove.status, 403);
    const movePrepareResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.move', input: { sourcePath: 'note.md', destinationPath: 'moved.md', expectedSha256: moveRead.result.sha256 } }),
    });
    assert.equal(movePrepareResponse.status, 201);
    const movePrepared = await movePrepareResponse.json() as { approvalId: string; summary: { operation: string; sourcePath: string; destinationPath: string } };
    assert.equal(movePrepared.summary.operation, 'move');
    assert.equal(movePrepared.summary.sourcePath, 'note.md');
    const moveApproved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: movePrepared.approvalId, approved: true }),
    });
    assert.equal(moveApproved.status, 200);
    assert.equal(await fs.readFile(path.join(workspace, 'moved.md'), 'utf8'), 'approved update');
    await assert.rejects(fs.access(path.join(workspace, 'note.md')));

    const renameReadResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.read', input: { path: 'moved.md' } }),
    });
    const renameRead = await renameReadResponse.json() as { result: { sha256: string } };
    const renamePrepareResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.rename', input: { sourcePath: 'moved.md', destinationPath: 'renamed.md', expectedSha256: renameRead.result.sha256 } }),
    });
    assert.equal(renamePrepareResponse.status, 201);
    const renamePrepared = await renamePrepareResponse.json() as { approvalId: string; summary: { operation: string } };
    assert.equal(renamePrepared.summary.operation, 'rename');
    const renameApproved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: renamePrepared.approvalId, approved: true }),
    });
    assert.equal(renameApproved.status, 200);
    assert.equal(await fs.readFile(path.join(workspace, 'renamed.md'), 'utf8'), 'approved update');
    await assert.rejects(fs.access(path.join(workspace, 'moved.md')));



    await fs.writeFile(path.join(workspace, 'delete-me.md'), 'recoverable content');
    const quarantineReadResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.read', input: { path: 'delete-me.md' } }),
    });
    const quarantineRead = await quarantineReadResponse.json() as { result: { sha256: string } };
    const directQuarantine = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.quarantine', input: { path: 'delete-me.md', expectedSha256: quarantineRead.result.sha256 } }),
    });
    assert.equal(directQuarantine.status, 403);
    const quarantinePrepareResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.quarantine', input: { path: 'delete-me.md', expectedSha256: quarantineRead.result.sha256 } }),
    });
    assert.equal(quarantinePrepareResponse.status, 201);
    const quarantinePrepared = await quarantinePrepareResponse.json() as { approvalId: string; summary: { operation: string; path: string } };
    assert.equal(quarantinePrepared.summary.operation, 'quarantine');
    assert.equal(quarantinePrepared.summary.path, 'delete-me.md');
    const quarantineApproved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: quarantinePrepared.approvalId, approved: true }),
    });
    assert.equal(quarantineApproved.status, 200);
    await assert.rejects(fs.access(path.join(workspace, 'delete-me.md')));

    const quarantineListResponse = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.quarantine.list', input: {} }),
    });
    assert.equal(quarantineListResponse.status, 200);
    const quarantineList = await quarantineListResponse.json() as { result: { records: Array<{ id: string; originalPath: string }> } };
    const deletedRecord = quarantineList.result.records.find(record => record.originalPath === 'delete-me.md');
    assert.ok(deletedRecord);
    const restorePrepareResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.restore', input: { id: deletedRecord.id } }),
    });
    assert.equal(restorePrepareResponse.status, 201);
    const restorePrepared = await restorePrepareResponse.json() as { approvalId: string; summary: { id: string; originalPath: string } };
    assert.equal(restorePrepared.summary.id, deletedRecord.id);
    const restoreApproved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: restorePrepared.approvalId, approved: true }),
    });
    assert.equal(restoreApproved.status, 200);
    assert.equal(await fs.readFile(path.join(workspace, 'delete-me.md'), 'utf8'), 'recoverable content');

    const deniedApp = express();
    deniedApp.use(express.json());
    registerJinkyProjectToolServices(deniedApp, { isLocalRequest: () => false });
    const deniedServer = deniedApp.listen(0, '127.0.0.1');
    try {
      await new Promise<void>(resolve => deniedServer.once('listening', resolve));
      const deniedAddress = deniedServer.address();
      if (!deniedAddress || typeof deniedAddress === 'string') throw new Error('Denied test server did not bind.');
      const denied = await fetch(`http://127.0.0.1:${deniedAddress.port}/api/jinky/projects/${project.id}/tools/prepare`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: 'workspace.create', input: { path: 'denied.md', content: 'no' } }) });
      assert.equal(denied.status, 403);
    } finally { await new Promise<void>((resolve, reject) => deniedServer.close(error => error ? reject(error) : resolve())); }
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previousRoot === undefined) delete process.env.JINKY_PROJECTS_DIR; else process.env.JINKY_PROJECTS_DIR = previousRoot;
    await fs.rm(root, { recursive: true, force: true });
  }
});


test('workspace folder creation requires local one-use approval and never runs directly', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-jinky-folder-api-'));
  const previousRoot = process.env.JINKY_PROJECTS_DIR;
  process.env.JINKY_PROJECTS_DIR = root;
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  registerJinkyProjectToolServices(app, { isLocalRequest: () => true });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port.');
    const project = await createJinkyProjectRecord({ name: 'Folder approval API test' });
    const workspace = await getJinkyProjectWorkspaceRoot(project.id);
    await fs.mkdir(path.join(workspace, 'src'));
    const base = `http://127.0.0.1:${address.port}/api/jinky/projects/${project.id}/tools/`;

    const direct = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.mkdir', input: { path: 'src/components' } }),
    });
    assert.equal(direct.status, 403);
    await assert.rejects(fs.access(path.join(workspace, 'src', 'components')));

    const preparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.mkdir', input: { path: 'src/components' } }),
    });
    assert.equal(preparedResponse.status, 201);
    const prepared = await preparedResponse.json() as { approvalId: string; summary: { operation: string; path: string; recursive: boolean; overwrite: boolean } };
    assert.equal(prepared.summary.operation, 'create-folder');
    assert.equal(prepared.summary.path, 'src/components');
    assert.equal(prepared.summary.recursive, false);
    assert.equal(prepared.summary.overwrite, false);
    await assert.rejects(fs.access(path.join(workspace, 'src', 'components')));

    const approved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(approved.status, 200);
    assert.equal((await approved.json() as { result: { created: boolean } }).result.created, true);
    assert.equal((await fs.stat(path.join(workspace, 'src', 'components'))).isDirectory(), true);

    const replay = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(replay.status, 404);
  } finally {
    server.close();
    if (previousRoot === undefined) delete process.env.JINKY_PROJECTS_DIR; else process.env.JINKY_PROJECTS_DIR = previousRoot;
    await fs.rm(root, { recursive: true, force: true });
  }
});


test('workspace text import is approval-gated and export is local, bounded and checksum-verified', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-jinky-import-export-api-'));
  const previousRoot = process.env.JINKY_PROJECTS_DIR;
  process.env.JINKY_PROJECTS_DIR = root;
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  registerJinkyProjectToolServices(app, { isLocalRequest: () => true });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port.');
    const project = await createJinkyProjectRecord({ name: 'Import export API test' });
    const workspace = await getJinkyProjectWorkspaceRoot(project.id);
    await fs.mkdir(path.join(workspace, 'incoming'));
    const base = `http://127.0.0.1:${address.port}/api/jinky/projects/${project.id}/tools/`;
    const content = 'approved import payload';

    const directImport = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.import', input: { path: 'incoming/note.txt', content } }),
    });
    assert.equal(directImport.status, 403);
    await assert.rejects(fs.access(path.join(workspace, 'incoming', 'note.txt')));

    const preparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.import', input: { path: 'incoming/note.txt', content } }),
    });
    assert.equal(preparedResponse.status, 201);
    const prepared = await preparedResponse.json() as { approvalId: string; summary: { operation: string; path: string; bytes: number; sha256: string; overwrite: boolean } };
    assert.equal(prepared.summary.operation, 'import');
    assert.equal(prepared.summary.path, 'incoming/note.txt');
    assert.equal(prepared.summary.bytes, Buffer.byteLength(content, 'utf8'));
    assert.equal(prepared.summary.sha256, crypto.createHash('sha256').update(content).digest('hex'));
    assert.equal(prepared.summary.overwrite, false);

    const approved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(approved.status, 200);
    assert.equal(await fs.readFile(path.join(workspace, 'incoming', 'note.txt'), 'utf8'), content);

    const replay = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(replay.status, 404);

    const exported = await fetch(base + 'run', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.export', input: { path: 'incoming/note.txt', expectedSha256: crypto.createHash('sha256').update(content).digest('hex') } }),
    });
    assert.equal(exported.status, 200);
    const payload = await exported.json() as { result: { path: string; content: string; sourceBytes: number; sha256: string } };
    assert.equal(payload.result.path, 'incoming/note.txt');
    assert.equal(payload.result.content, content);
    assert.equal(payload.result.sha256, crypto.createHash('sha256').update(content).digest('hex'));
  } finally {
    server.close();
    if (previousRoot === undefined) delete process.env.JINKY_PROJECTS_DIR; else process.env.JINKY_PROJECTS_DIR = previousRoot;
    await fs.rm(root, { recursive: true, force: true });
  }
});


test('local Jinky file editing returns a proposal only and preserves one-use versioned approval', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-jinky-ai-edit-'));
  const previousRoot = process.env.JINKY_PROJECTS_DIR;
  process.env.JINKY_PROJECTS_DIR = root;
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  let plannerCalls = 0;
  registerJinkyProjectToolServices(app, {
    isLocalRequest: () => true,
    planWorkspaceUpdate: async (instruction, filePath, currentContent, currentSha256) => {
      plannerCalls += 1;
      assert.equal(instruction, 'Add a short introduction at the top.');
      assert.equal(filePath, 'README.md');
      assert.equal(currentContent, '# Project\n\nExisting content.\n');
      assert.match(currentSha256, /^[a-f0-9]{64}$/);
      return { status: 'ready', message: 'Added a concise introduction while preserving the existing section.', content: '# Project\n\nA short introduction.\n\nExisting content.\n' };
    },
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port.');
    const project = await createJinkyProjectRecord({ name: 'Local AI edit test' });
    const workspace = await getJinkyProjectWorkspaceRoot(project.id);
    const filePath = path.join(workspace, 'README.md');
    const original = '# Project\n\nExisting content.\n';
    await fs.writeFile(filePath, original, 'utf8');
    const base = `http://127.0.0.1:${address.port}/api/jinky/projects/${project.id}/tools/`;

    const proposalResponse = await fetch(base + 'plan-update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'README.md', instruction: 'Add a short introduction at the top.' }),
    });
    assert.equal(proposalResponse.status, 200);
    const proposalPayload = await proposalResponse.json() as any;
    assert.equal(proposalPayload.ok, true);
    assert.equal(proposalPayload.proposal.path, 'README.md');
    assert.equal(proposalPayload.proposal.proposedContent, '# Project\n\nA short introduction.\n\nExisting content.\n');
    assert.equal(await fs.readFile(filePath, 'utf8'), original);
    assert.equal(plannerCalls, 1);

    const preparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tool: 'workspace.update',
        input: {
          path: proposalPayload.proposal.path,
          content: proposalPayload.proposal.proposedContent,
          expectedSha256: proposalPayload.proposal.originalSha256,
        },
      }),
    });
    assert.equal(preparedResponse.status, 201);
    const prepared = await preparedResponse.json() as { approvalId: string };
    assert.equal(await fs.readFile(filePath, 'utf8'), original);

    const approved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(approved.status, 200);
    assert.equal(await fs.readFile(filePath, 'utf8'), proposalPayload.proposal.proposedContent);

    const sensitive = await fetch(base + 'plan-update', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'secrets.json', instruction: 'Update this file.' }),
    });
    assert.equal(sensitive.status, 400);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previousRoot === undefined) delete process.env.JINKY_PROJECTS_DIR; else process.env.JINKY_PROJECTS_DIR = previousRoot;
    await fs.rm(root, { recursive: true, force: true });
  }
});


test('local Jinky new-file drafting creates proposals only and uses the existing approval ticket to write', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-jinky-ai-create-'));
  const previousRoot = process.env.JINKY_PROJECTS_DIR;
  process.env.JINKY_PROJECTS_DIR = root;
  const app = express();
  app.use(express.json({ limit: '256kb' }));
  let plannerCalls = 0;
  registerJinkyProjectToolServices(app, {
    isLocalRequest: () => true,
    planWorkspaceCreate: async (instruction, filePath) => {
      plannerCalls += 1;
      assert.equal(instruction, 'Create a concise project notes document.');
      assert.equal(filePath, 'docs/NOTES.md');
      return { status: 'ready', message: 'Drafted a concise notes document.', content: '# Project notes\n\n- First item\n' };
    },
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Test server did not bind to a TCP port.');
    const project = await createJinkyProjectRecord({ name: 'Local AI create test' });
    const workspace = await getJinkyProjectWorkspaceRoot(project.id);
    await fs.mkdir(path.join(workspace, 'docs'));
    const filePath = path.join(workspace, 'docs', 'NOTES.md');
    const base = `http://127.0.0.1:${address.port}/api/jinky/projects/${project.id}/tools/`;

    const proposalResponse = await fetch(base + 'plan-create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'docs/NOTES.md', instruction: 'Create a concise project notes document.' }),
    });
    assert.equal(proposalResponse.status, 200);
    const proposalPayload = await proposalResponse.json() as any;
    assert.equal(proposalPayload.ok, true);
    assert.equal(proposalPayload.proposal.path, 'docs/NOTES.md');
    assert.equal(proposalPayload.proposal.proposedContent, '# Project notes\n\n- First item\n');
    assert.equal(plannerCalls, 1);
    await assert.rejects(fs.access(filePath));

    const existing = await fetch(base + 'plan-create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'docs/NOTES.md', instruction: 'Create a concise project notes document.' }),
    });
    // The path is still absent because proposal generation does not write.
    assert.equal(existing.status, 200);

    const preparedResponse = await fetch(base + 'prepare', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tool: 'workspace.create', input: { path: proposalPayload.proposal.path, content: proposalPayload.proposal.proposedContent } }),
    });
    assert.equal(preparedResponse.status, 201);
    const prepared = await preparedResponse.json() as { approvalId: string };
    await assert.rejects(fs.access(filePath));

    const approved = await fetch(base + 'approve', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ approvalId: prepared.approvalId, approved: true }),
    });
    assert.equal(approved.status, 200);
    assert.equal(await fs.readFile(filePath, 'utf8'), proposalPayload.proposal.proposedContent);
    const conflict = await fetch(base + 'plan-create', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'docs/NOTES.md', instruction: 'Create a concise project notes document.' }),
    });
    assert.equal(conflict.status, 409);
    assert.equal(plannerCalls, 2);
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    if (previousRoot === undefined) delete process.env.JINKY_PROJECTS_DIR; else process.env.JINKY_PROJECTS_DIR = previousRoot;
    await fs.rm(root, { recursive: true, force: true });
  }
});
