import { registerCreativeCapability } from './jinky-capability-registry.ts';
import { registerJinkyTaskExecutor } from './jinky-task-execution.ts';
import { runProjectTool, validateProjectToolInput } from './jinky-tool-runner.ts';

const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const READ_TOOLS = ['workspace.list', 'workspace.read', 'workspace.export', 'workspace.quarantine.list'] as const;
const WRITE_TOOLS = ['workspace.create', 'workspace.mkdir', 'workspace.import', 'workspace.update', 'workspace.copy', 'workspace.move', 'workspace.rename', 'workspace.quarantine', 'workspace.restore'] as const;

const PROJECT_TOOL_BY_CAPABILITY: Record<string, Record<string, string>> = {
  'project-workspace-read': {
    list: 'workspace.list',
    read: 'workspace.read',
    export: 'workspace.export',
    'quarantine-list': 'workspace.quarantine.list',
  },
  'project-workspace-write': {
    create: 'workspace.create',
    mkdir: 'workspace.mkdir',
    import: 'workspace.import',
    update: 'workspace.update',
    copy: 'workspace.copy',
    move: 'workspace.move',
    rename: 'workspace.rename',
    quarantine: 'workspace.quarantine',
    restore: 'workspace.restore',
  },
};

/** Validate the exact project tool contract before an approval ticket is issued. */
export function validateJinkyProjectWorkspaceTaskPlan(plan: unknown, expectedProjectId?: string): string[] {
  if (!plan || typeof plan !== 'object' || !Array.isArray((plan as { nodes?: unknown }).nodes)) return [];
  const errors: string[] = [];
  for (const [index, rawNode] of (plan as { nodes: unknown[] }).nodes.entries()) {
    if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) continue;
    const node = rawNode as Record<string, unknown>;
    const capabilityId = typeof node.capabilityId === 'string' ? node.capabilityId : '';
    if (capabilityId !== 'project-workspace-read' && capabilityId !== 'project-workspace-write') continue;
    if (!expectedProjectId || !PROJECT_ID_PATTERN.test(expectedProjectId)) {
      errors.push(`Node ${index + 1}: the active project context is missing; workspace operations cannot be planned without an open project.`);
      continue;
    }
    const operation = typeof node.operation === 'string' ? node.operation : '';
    const expectedTool = PROJECT_TOOL_BY_CAPABILITY[capabilityId][operation];
    const inputs = node.inputs && typeof node.inputs === 'object' && !Array.isArray(node.inputs)
      ? node.inputs as Record<string, unknown> : {};
    if (Object.keys(inputs).some(key => !['projectId', 'tool', 'input'].includes(key)) ||
        !Object.prototype.hasOwnProperty.call(inputs, 'projectId') ||
        !Object.prototype.hasOwnProperty.call(inputs, 'tool') ||
        !Object.prototype.hasOwnProperty.call(inputs, 'input')) {
      errors.push(`Node ${index + 1}: workspace node inputs must contain only projectId, tool and input.`);
      continue;
    }
    if (!expectedTool || inputs.tool !== expectedTool) {
      errors.push(`Node ${index + 1}: workspace operation does not match its registered capability operation.`);
      continue;
    }
    if (typeof inputs.projectId !== 'string' || !PROJECT_ID_PATTERN.test(inputs.projectId)) {
      errors.push(`Node ${index + 1}: workspace operation requires the active project identifier.`);
    } else if (expectedProjectId && inputs.projectId !== expectedProjectId) {
      errors.push(`Node ${index + 1}: workspace operation targets a different project than the active conversation.`);
    }
    try {
      validateProjectToolInput(expectedTool, inputs.input ?? {});
    } catch (error) {
      errors.push(`Node ${index + 1}: ${error instanceof Error ? error.message : 'workspace tool input is invalid'}`);
    }
  }
  return errors;
}

const readCapability = registerCreativeCapability({
  id: 'project-workspace-read',
  purpose: 'Inspect the active managed project workspace and read bounded text files.',
  operations: ['list', 'read', 'export', 'quarantine-list'],
  outputs: ['workspace-index', 'text', 'file-metadata', 'quarantine-index'],
  accepts: ['text', 'document'],
  dependencies: ['managed-project-storage'],
  execution: 'local-service',
  resource: 'low',
  resourceDemand: { estimatedRamMb: 128, canRunSequentially: true },
  availability: 'implemented',
  permission: 'read',
  notes: 'Project ID must come from the active project context. Reads are bounded to the managed workspace; no arbitrary filesystem paths, shell, network or process execution.',
});

const writeCapability = registerCreativeCapability({
  id: 'project-workspace-write',
  purpose: 'Create, organise, update or quarantine files in the active managed project workspace.',
  operations: ['create', 'mkdir', 'import', 'update', 'copy', 'move', 'rename', 'quarantine', 'restore'],
  outputs: ['workspace-change', 'file-metadata', 'quarantine-record'],
  accepts: ['text', 'document'],
  dependencies: ['managed-project-storage'],
  execution: 'local-service',
  resource: 'low',
  resourceDemand: { estimatedRamMb: 128, canRunSequentially: true },
  availability: 'implemented',
  permission: 'project-write',
  notes: 'Every operation is limited by the managed workspace tool allowlist and path/content/checksum validation. The exact proposed operation and inputs require one-use user approval before execution.',
});

function register(capabilityId: string, tool: string) {
  return registerJinkyTaskExecutor(capabilityId, (tool === 'workspace.quarantine.list' ? 'quarantine-list' : tool.slice('workspace.'.length)), async (node, context) => {
    const projectId = node.inputs.projectId;
    const suppliedTool = node.inputs.tool;
    const input = node.inputs.input ?? {};
    if (typeof projectId !== 'string' || !PROJECT_ID_PATTERN.test(projectId)) {
      throw new Error('This workspace operation needs a valid active project. Open the intended project and try again.');
    }
    if (suppliedTool !== tool) throw new Error('The planned workspace tool does not match its registered operation.');
    const outcome = await runProjectTool(projectId, tool, input, { signal: context.signal });
    const result = outcome.result as Record<string, unknown>;
    const message = tool === 'workspace.list'
      ? `Listed ${Array.isArray(result.files) ? result.files.length : 0} workspace file(s) and ${Array.isArray(result.folders) ? result.folders.length : 0} folder(s).`
      : tool === 'workspace.read' || tool === 'workspace.export'
        ? `Read managed workspace file ${typeof result.path === 'string' ? result.path : ''}.`
        : tool === 'workspace.quarantine.list'
          ? `Retrieved the managed workspace quarantine index (${Array.isArray(result.records) ? result.records.length : 0} record(s)).`
          : `Completed ${tool} in the managed project workspace.`;
    return {
      message,
      tool,
      result: outcome.result,
      elapsedMs: outcome.elapsedMs,
      retries: outcome.retries,
    };
  });
}

export function registerJinkyProjectWorkspaceTaskExecutors(): () => void {
  const unregister: Array<() => void> = [];
  try {
    for (const tool of READ_TOOLS) unregister.push(register('project-workspace-read', tool));
    for (const tool of WRITE_TOOLS) unregister.push(register('project-workspace-write', tool));
  } catch (error) {
    for (const dispose of unregister.reverse()) dispose();
    throw error;
  }
  return () => {
    for (const dispose of unregister.reverse()) dispose();
    readCapability();
    writeCapability();
  };
}
