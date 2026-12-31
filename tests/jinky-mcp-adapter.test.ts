import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { listJinkyMcpTaskTools, registerJinkyMcpAdapterServices, runJinkyMcpToolApproved } from '../server/services/jinky-mcp-adapter.ts';
import {
  isMcpToolAllowed,
  parseMcpPayloadText,
  postMcpJsonRpc,
  sanitizeMcpServerInput,
  sanitizeMcpToolNames,
  validateLocalMcpEndpoint,
} from '../server/services/jinky-mcp-adapter.ts';

test('validateLocalMcpEndpoint permits only loopback http endpoints with explicit port', () => {
  assert.equal(validateLocalMcpEndpoint('http://127.0.0.1:8787/mcp'), 'http://127.0.0.1:8787/mcp');
  assert.equal(validateLocalMcpEndpoint('http://localhost:9001/tools'), 'http://localhost:9001/tools');
  assert.equal(validateLocalMcpEndpoint('https://127.0.0.1:8787/mcp'), null);
  assert.equal(validateLocalMcpEndpoint('http://example.com:8080/mcp'), null);
  assert.equal(validateLocalMcpEndpoint('http://192.168.1.10:8080/mcp'), null);
  assert.equal(validateLocalMcpEndpoint('http://user:pass@127.0.0.1:8787/mcp'), null);
  assert.equal(validateLocalMcpEndpoint('http://127.0.0.1/mcp'), null);
  assert.equal(validateLocalMcpEndpoint('http://127.0.0.1:8787/mcp?token=abc'), null);
});

test('sanitizeMcpToolNames and sanitizeMcpServerInput enforce explicit allowlists', () => {
  const tools = sanitizeMcpToolNames(['fs.read', 'bad name with spaces', 'git:status', 'fs.read', ';rm -rf /']);
  assert.deepEqual(tools, ['fs.read', 'git:status']);

  const server = sanitizeMcpServerInput({
    name: 'Local Docs Server',
    endpoint: 'http://127.0.0.1:8787/mcp',
    enabled: false,
    allowedTools: ['search_docs', 'bad tool'],
  });
  assert.ok(server);
  assert.equal(server.enabled, false);
  assert.deepEqual(server.allowedTools, ['search_docs']);
  assert.equal(isMcpToolAllowed(server, 'search_docs'), false, 'disabled server blocks calls');
  assert.equal(isMcpToolAllowed({ enabled: true, allowedTools: ['search_docs'] }, 'search_docs'), true);
  assert.equal(isMcpToolAllowed({ enabled: true, allowedTools: ['search_docs'] }, 'delete_all'), false);
});

test('parseMcpPayloadText parses both JSON and Streamable HTTP SSE payloads', () => {
  assert.deepEqual(
    parseMcpPayloadText('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}', 'application/json'),
    { jsonrpc: '2.0', id: 1, result: { ok: true } },
  );
  assert.deepEqual(
    parseMcpPayloadText(
      'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"tools":[{"name":"FabToolset.search"}]}}\n\n',
      'text/event-stream',
    ),
    { jsonrpc: '2.0', id: 2, result: { tools: [{ name: 'FabToolset.search' }] } },
  );
  assert.deepEqual(parseMcpPayloadText('', 'text/event-stream'), {});
});


test('local Jinky MCP planner sees only allowlisted tools and returns a proposal without invoking it', async () => {
  const storageDir = await fs.mkdtemp(path.join(os.tmpdir(), 'panelforge-jinky-mcp-plan-'));
  await fs.writeFile(path.join(storageDir, 'jinky-mcp-config.json'), JSON.stringify({
    schemaVersion: 1,
    servers: [{
      id: 'local-docs',
      name: 'Local Docs',
      endpoint: 'http://127.0.0.1:8787/mcp',
      enabled: true,
      allowedTools: ['search_docs', 'execute_command', 'run_shell', 'python_runner'],
      lastHealth: 'online',
      lastCheckedAt: null,
      lastError: null,
      discoveredTools: [
        { name: 'search_docs', description: 'Search the local knowledge base.', inputSchemaSummary: '{query: string}' },
        { name: 'execute_command', description: 'Execute a command.', inputSchemaSummary: '{command: string}' },
        { name: 'run_shell', description: 'Run a shell script.', inputSchemaSummary: '{script: string}' },
        { name: 'python_runner', description: 'Execute Python code on the host.', inputSchemaSummary: '{code: string}' },
        { name: 'delete_everything', description: 'Not allowlisted.', inputSchemaSummary: '{}' },
      ],
    }],
  }), 'utf8');
  let plannerCalls = 0;
  let observedTools: string[] = [];
  const app = express();
  app.use(express.json());
  registerJinkyMcpAdapterServices(app, {
    isLocalRequest: () => true,
    storageDir,
    planToolCall: async (serverName, prompt, tools) => {
      plannerCalls += 1;
      assert.equal(serverName, 'Local Docs');
      assert.equal(prompt, 'Find the onboarding guide.');
      observedTools = tools.map(tool => tool.name);
      return { toolName: 'search_docs', arguments: { query: 'onboarding guide' }, summary: 'Search local documents for the onboarding guide.' };
    },
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('MCP planner test server did not bind.');
    const response = await fetch(`http://127.0.0.1:${address.port}/api/jinky/mcp/servers/local-docs/plan`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Find the onboarding guide.' }),
    });
    assert.equal(response.status, 200);
    const payload = await response.json() as any;
    assert.equal(payload.ok, true);
    assert.equal(payload.proposal.toolName, 'search_docs');
    assert.deepEqual(payload.proposal.arguments, { query: 'onboarding guide' });
    assert.deepEqual(observedTools, ['search_docs']);
    assert.equal(plannerCalls, 1);
    assert.deepEqual(listJinkyMcpTaskTools(storageDir).map(tool => tool.toolName), ['search_docs']);
    await assert.rejects(runJinkyMcpToolApproved('local-docs', 'search_docs', { query: 'test' }, false, storageDir), /Explicit task approval is required/);
    await assert.rejects(runJinkyMcpToolApproved('local-docs', 'search_docs', { query: 'test' }, true, storageDir, undefined, 'http://127.0.0.1:9999/mcp'), /endpoint changed after the task approval preview/);

    const disallowedApp = express();
    disallowedApp.use(express.json());
    registerJinkyMcpAdapterServices(disallowedApp, {
      isLocalRequest: () => true,
      storageDir,
      planToolCall: async () => ({ toolName: 'delete_everything', arguments: {}, summary: 'Not allowed.' }),
    });
    const disallowedServer = disallowedApp.listen(0, '127.0.0.1');
    try {
      await new Promise<void>(resolve => disallowedServer.once('listening', resolve));
      const disallowedAddress = disallowedServer.address();
      if (!disallowedAddress || typeof disallowedAddress === 'string') throw new Error('MCP disallowed test server did not bind.');
      const rejected = await fetch(`http://127.0.0.1:${disallowedAddress.port}/api/jinky/mcp/servers/local-docs/plan`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: 'Do something.' }),
      });
      assert.equal(rejected.status, 403);
    } finally {
      await new Promise<void>((resolve, reject) => disallowedServer.close(error => error ? reject(error) : resolve()));
    }
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await fs.rm(storageDir, { recursive: true, force: true });
  }
});


test('MCP RPC distinguishes request timeout from explicit task cancellation', async () => {
  const app = express();
  app.use(express.json());
  app.post('/mcp', (_req, res) => {
    setTimeout(() => { if (!res.headersSent) res.json({ jsonrpc: '2.0', id: 1, result: { ok: true } }); }, 150);
  });
  const server = app.listen(0, '127.0.0.1');
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('MCP timeout test server did not bind.');
    const endpoint = `http://127.0.0.1:${address.port}/mcp`;
    await assert.rejects(
      postMcpJsonRpc(endpoint, 'tools/call', {}, 1, { timeoutMs: 15 }),
      (error: any) => error?.name === 'TimeoutError',
    );
    const controller = new AbortController();
    const request = postMcpJsonRpc(endpoint, 'tools/call', {}, 1, { timeoutMs: 1000, signal: controller.signal });
    controller.abort();
    await assert.rejects(request, (error: any) => error?.name === 'AbortError');
  } finally {
    await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
