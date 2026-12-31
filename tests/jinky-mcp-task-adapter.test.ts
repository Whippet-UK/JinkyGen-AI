import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refreshJinkyMcpTaskExecutors, validateJinkyMcpTaskPlan } from '../server/services/jinky-mcp-task-adapter.ts';
import { listRegisteredJinkyTaskExecutors } from '../server/services/jinky-task-execution.ts';
import { listJinkyMcpTaskTools } from '../server/services/jinky-mcp-adapter.ts';

test('enabled allowlisted MCP tools become exact approval-gated task operations', () => {
  const storageDir = mkdtempSync(join(tmpdir(), 'jinky-mcp-task-'));
  const emptyStorageDir = mkdtempSync(join(tmpdir(), 'jinky-mcp-empty-'));
  const serverId = '123e4567-e89b-42d3-a456-426614174000';
  const toolName = 'issues.list';
  try {
    mkdirSync(storageDir, { recursive: true });
    writeFileSync(join(storageDir, 'jinky-mcp-config.json'), JSON.stringify({
      schemaVersion: 1,
      servers: [{
        id: serverId,
        name: 'Local GitHub Bridge',
        endpoint: 'http://127.0.0.1:43123/mcp',
        enabled: true,
        allowedTools: [toolName],
        lastHealth: 'online',
        lastCheckedAt: new Date().toISOString(),
        lastError: null,
        discoveredTools: [{
          name: toolName,
          description: 'List repository issues.',
          inputSchemaSummary: 'object { owner: string, repo: string, state?: string }',
        }],
      }],
    }), 'utf8');

    refreshJinkyMcpTaskExecutors(storageDir);
    const tools = listJinkyMcpTaskTools(storageDir);
    assert.equal(tools.length, 1);
    assert.equal(tools[0].serverId, serverId);
    assert.equal(tools[0].toolName, toolName);

    const capabilityId = `mcp-${serverId}`;
    const operation = `call-${createHash('sha256').update(toolName).digest('hex').slice(0, 12)}`;
    assert.ok(listRegisteredJinkyTaskExecutors().some(item => item.capabilityId === capabilityId && item.operation === operation));

    const plan = {
      schemaVersion: 1,
      summary: 'Inspect repository issues using the approved MCP bridge.',
      nodes: [{
        id: 'list-issues',
        capabilityId,
        operation,
        purpose: 'Read the repository issue list using the allowlisted tool.',
        outputFormats: ['mcp-result'],
        inputs: { serverId, toolName, arguments: { owner: 'Whippet-UK', repo: 'PanelForge', state: 'open' } },
      }],
    };
    assert.deepEqual(validateJinkyMcpTaskPlan(plan), []);
    assert.ok(validateJinkyMcpTaskPlan({
      ...plan,
      nodes: [{ ...plan.nodes[0], inputs: { ...plan.nodes[0].inputs, toolName: 'unallowlisted.call' } }],
    }).length > 0);
    assert.ok(validateJinkyMcpTaskPlan({
      ...plan,
      nodes: [{ ...plan.nodes[0], inputs: { ...plan.nodes[0].inputs, arguments: { oversized: 'x'.repeat(17_000) } } }],
    }).length > 0);
  } finally {
    refreshJinkyMcpTaskExecutors(emptyStorageDir);
    rmSync(storageDir, { recursive: true, force: true });
    rmSync(emptyStorageDir, { recursive: true, force: true });
  }
});
