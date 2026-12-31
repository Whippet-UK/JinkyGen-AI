import { registerCreativeCapability } from './jinky-capability-registry.ts';
import { registerJinkyTaskExecutor } from './jinky-task-execution.ts';
import { runProjectTool } from './jinky-tool-runner.ts';

const PROJECT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const READ_TOOLS = ['workspace.list', 'workspace.read', 'workspace.export', 'workspace.quarantine.list'] as const;
const WRITE_TOOLS = ['workspace.create', 'workspace.mkdir', 'workspace.import', 'workspace.update', 'workspace.copy', 'workspace.move', 'workspace.rename', 'workspace.quarantine', 'workspace.restore'] as const;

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
