import { createHash } from 'node:crypto';
import path from 'node:path';
import { registerCreativeCapability } from './jinky-capability-registry.ts';
import { registerJinkyTaskExecutor } from './jinky-task-execution.ts';
import { listJinkyMcpTaskTools, runJinkyMcpToolApproved } from './jinky-mcp-adapter.ts';

type McpTaskTool = ReturnType<typeof listJinkyMcpTaskTools>[number];
type RegisteredServer = {
  fingerprint: string;
  unregister: Array<() => void>;
  operations: Map<string, McpTaskTool>;
};

const registered = new Map<string, RegisteredServer>();
const MAX_MCP_TASK_ARGUMENTS_BYTES = 16 * 1024;

function capabilityIdFor(serverId: string): string {
  return `mcp-${serverId.toLowerCase()}`;
}

function operationIdFor(toolName: string): string {
  return `call-${createHash('sha256').update(toolName).digest('hex').slice(0, 12)}`;
}

function disposeServer(serverId: string): void {
  const current = registered.get(serverId);
  if (!current) return;
  for (const dispose of current.unregister.reverse()) dispose();
  registered.delete(serverId);
}

/**
 * Refreshes dynamic MCP task capabilities from the currently enabled, online,
 * discovered and allowlisted tools. Each registered call still rechecks the
 * live server/tool policy at execution time.
 */
export function refreshJinkyMcpTaskExecutors(storageDir = path.join(process.cwd(), 'server', 'storage')): void {
  const tools = listJinkyMcpTaskTools(storageDir);
  const byServer = new Map<string, McpTaskTool[]>();
  for (const tool of tools) {
    const items = byServer.get(tool.serverId) ?? [];
    items.push(tool);
    byServer.set(tool.serverId, items);
  }

  for (const serverId of [...registered.keys()]) {
    if (!byServer.has(serverId)) disposeServer(serverId);
  }

  for (const [serverId, serverTools] of byServer) {
    const sorted = [...serverTools].sort((a, b) => a.toolName.localeCompare(b.toolName));
    const fingerprint = JSON.stringify(sorted.map(tool => ({
      serverName: tool.serverName,
      toolName: tool.toolName,
      description: tool.description,
      inputSchemaSummary: tool.inputSchemaSummary,
    })));
    if (registered.get(serverId)?.fingerprint === fingerprint) continue;
    disposeServer(serverId);

    const capabilityId = capabilityIdFor(serverId);
    const operations = new Map<string, McpTaskTool>();
    for (const tool of sorted) {
      const operation = operationIdFor(tool.toolName);
      if (operations.has(operation)) throw new Error('MCP task operation hash collision; no tool was registered.');
      operations.set(operation, tool);
    }
    const unregister: Array<() => void> = [];
    try {
      unregister.push(registerCreativeCapability({
        id: capabilityId,
        purpose: `Explicitly approved calls to the enabled local MCP server ${sorted[0].serverName}.`,
        operations: [...operations.keys()],
        outputs: ['mcp-result'],
        accepts: ['text', 'document'],
        dependencies: ['local-mcp-server'],
        execution: 'external-provider',
        resource: 'low',
        resourceDemand: { estimatedRamMb: 64, canRunSequentially: true },
        availability: 'implemented',
        permission: 'external-write',
        notes: `serverId: ${serverId}. ` + sorted.map(tool => `${tool.toolName}: ${tool.description}. Input schema: ${tool.inputSchemaSummary}`).join(' | ').slice(0, 1760)
          + ' Every call requires explicit one-use task approval. The exact server and tool are rechecked against the live enabled, online and allowlisted configuration at dispatch.',
      }));
      for (const [operation, tool] of operations) {
        unregister.push(registerJinkyTaskExecutor(capabilityId, operation, async (node, context) => {
          const inputs = node.inputs;
          if (inputs.serverId !== serverId || inputs.toolName !== tool.toolName ||
              !inputs.arguments || typeof inputs.arguments !== 'object' || Array.isArray(inputs.arguments)) {
            throw new Error('MCP task node does not match its registered server and tool.');
          }
          const args = inputs.arguments as Record<string, unknown>;
          if (Buffer.byteLength(JSON.stringify(args), 'utf8') > MAX_MCP_TASK_ARGUMENTS_BYTES) {
            throw new Error('MCP tool arguments exceeded the 16 KB safety limit.');
          }
          if (context.signal?.aborted) throw new DOMException('Task cancelled.', 'AbortError');
          const result = await runJinkyMcpToolApproved(serverId, tool.toolName, args, true, storageDir, context.signal);
          if (context.signal?.aborted) throw new DOMException('Task cancelled.', 'AbortError');
          return {
            message: `Completed the explicitly approved MCP tool call ${tool.toolName} on ${tool.serverName}.`,
            serverId,
            tool: tool.toolName,
            result: result.result,
          };
        }));
      }
      registered.set(serverId, { fingerprint, unregister, operations });
    } catch (error) {
      for (const dispose of unregister.reverse()) dispose();
      throw error;
    }
  }
}

/** Validate dynamic MCP node identity and arguments before issuing an approval ticket. */
export function validateJinkyMcpTaskPlan(plan: unknown): string[] {
  if (!plan || typeof plan !== 'object' || !Array.isArray((plan as { nodes?: unknown }).nodes)) return [];
  const errors: string[] = [];
  for (const [index, rawNode] of (plan as { nodes: unknown[] }).nodes.entries()) {
    if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) continue;
    const node = rawNode as Record<string, unknown>;
    const capabilityId = typeof node.capabilityId === 'string' ? node.capabilityId : '';
    if (!capabilityId.startsWith('mcp-')) continue;
    const serverId = capabilityId.slice(4);
    const operation = typeof node.operation === 'string' ? node.operation : '';
    const inputs = node.inputs && typeof node.inputs === 'object' && !Array.isArray(node.inputs)
      ? node.inputs as Record<string, unknown> : {};
    const current = registered.get(serverId);
    const tool = current?.operations.get(operation);
    if (!tool || inputs.serverId !== serverId || inputs.toolName !== tool.toolName ||
        Object.keys(inputs).some(key => !['serverId', 'toolName', 'arguments'].includes(key)) ||
        !inputs.arguments || typeof inputs.arguments !== 'object' || Array.isArray(inputs.arguments)) {
      errors.push(`Node ${index + 1}: MCP task must match a currently enabled, online and allowlisted server/tool with a JSON arguments object.`);
      continue;
    }
    try {
      if (Buffer.byteLength(JSON.stringify(inputs.arguments), 'utf8') > MAX_MCP_TASK_ARGUMENTS_BYTES) {
        errors.push(`Node ${index + 1}: MCP arguments exceed the 16 KB limit.`);
      }
    } catch {
      errors.push(`Node ${index + 1}: MCP arguments are not valid JSON data.`);
    }
  }
  return errors;
}
