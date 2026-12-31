import type { Express, Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { parseJinkyTaskPlan, proposeJinkyAllInOneDag, validateJinkyTaskPlan, type JinkyTaskPlan } from './jinky-task-orchestrator.ts';
import { buildJinkyContinuationPlan, compareJinkyTaskRuns, planJinkyTaskResume, type JinkyAssetIntegrityCheck } from './jinky-task-resume.ts';
import { resolveCreativeAssetFile } from './creative-asset-services.ts';
import { getRegisteredCreativeCapability, inspectCapabilityHealth, listRegisteredCreativeCapabilities, registerCreativeCapability } from './jinky-capability-registry.ts';
import { registerJinkyAudioDeckTaskExecutor } from './jinky-audio-deck-task-adapter.ts';
import { registerJinkyAudioDeckProjectSummaryExecutor } from './jinky-audio-deck-project-summary-adapter.ts';
import { registerJinkyAudioDeckJobStatusExecutor } from './jinky-audio-deck-job-status-adapter.ts';
import { registerJinkyAudioDeckProjectIndexExecutor } from './jinky-audio-deck-project-index-adapter.ts';
import { registerJinkyAudioDeckRecoveryStatusExecutor } from './jinky-audio-deck-recovery-status-adapter.ts';
import { registerJinkyAudioDeckAddSceneExecutor } from './jinky-audio-deck-add-scene-adapter.ts';
import { registerJinkyAudioDeckAddScriptRowExecutor } from './jinky-audio-deck-add-script-row-adapter.ts';
import { registerJinkyAudioDeckAddSpeakerExecutor } from './jinky-audio-deck-add-speaker-adapter.ts';
import { registerJinkyAudioDeckProjectOutlineExecutor } from './jinky-audio-deck-project-outline-adapter.ts';
import { registerJinkyAudioDeckMarkScriptRowReadyExecutor } from './jinky-audio-deck-mark-script-row-ready-adapter.ts';
import { registerJinkyAudioDeckGenerateScriptRowExecutor } from './jinky-audio-deck-generate-script-row-adapter.ts';
import { registerJinkyAudioDeckCancelGenerationExecutor } from './jinky-audio-deck-cancel-generation-adapter.ts';
import { registerJinkyBlenderPrimitivePresetExecutor } from './jinky-blender-sphere-preset-adapter.ts';
import { registerJinkyBlenderStyledAssetExecutor } from './jinky-blender-render-preset-adapter.ts';
import { registerJinkyBlenderSceneExecutor } from './jinky-blender-scene-adapter.ts';
import { registerJinkyBlenderStatusExecutor } from './jinky-blender-status-adapter.ts';
import { blenderPresetStatus } from './jinky-blender-presets.ts';
import { registerJinkyMusicStudioStatusExecutor } from './jinky-music-studio-status-adapter.ts';
import {
  createJinkyMusicStudioEnginesExecutor,
  createJinkyMusicStudioTracksExecutor,
  registerJinkyMusicStudioEnginesExecutor,
  registerJinkyMusicStudioTracksExecutor,
} from './jinky-music-studio-inventory-adapter.ts';
import { registerJinkyRenderStudioStatusExecutor } from './jinky-render-studio-status-adapter.ts';
import { registerJinkyRenderStudioGenerateExecutor } from './jinky-render-studio-generate-adapter.ts';
import { registerJinkyImageStudioStatusExecutor } from './jinky-image-studio-status-adapter.ts';
import { registerJinkyImageStudioTaskExecutor } from './jinky-image-studio-task-adapter.ts';
import { registerJinkyCreativeAssetInspectExecutor } from './jinky-creative-asset-inspect-adapter.ts';
import { registerJinkyCreativeAssetVerifyExecutor } from './jinky-creative-asset-verify-adapter.ts';
import { inspectAllStudiosHealth } from './jinky-studio-health.ts';
import {
  getActiveCuaSession,
  listPendingCuaConfirmations,
  resolvePendingCuaConfirmation,
  runCuaDryRunPreview,
} from './cua/cua-orchestrator.ts';
import { clearCuaAuditEntries } from './cua/cua-audit.ts';
import { registerJinkyGifStoryStatusExecutor } from './jinky-gif-story-status-adapter.ts';
import { registerJinkyGifStoryRunStatusExecutor } from './jinky-gif-story-run-status-adapter.ts';
import { registerJinkyGifStoryProjectsExecutor } from './jinky-gif-story-projects-adapter.ts';
import { registerJinkyGifStoryGeneratePanelExecutor } from './jinky-gif-story-generate-panel-adapter.ts';
import {
  createJinkyStreamInjectProjectsExecutor,
  createJinkyStreamInjectStatusExecutor,
  registerJinkyStreamInjectProjectsExecutor,
  registerJinkyStreamInjectStatusExecutor,
} from './jinky-stream-inject-adapter.ts';
import { registerJinkyMusicStudioGenerateExecutor } from './jinky-music-studio-generate-adapter.ts';
import { registerJinkyMusicStudioCancelExecutor } from './jinky-music-studio-cancel-adapter.ts';
import { registerJinkyImageStudioInpaintExecutor } from './jinky-image-studio-inpaint-adapter.ts';
import { registerJinkyImageStudioVectorizeExecutor } from './jinky-image-studio-vectorize-adapter.ts';
import { registerJinkyWebsiteBuilderExecutor } from './jinky-website-builder-adapter.ts';
import { registerJinkyProjectWorkspaceTaskExecutors, validateJinkyProjectWorkspaceTaskPlan } from './jinky-project-workspace-task-adapter.ts';
import { registerJinkyGameBuilderExecutor } from './jinky-game-starter-adapter.ts';
import { registerJinkyRenderStudioEditExecutor } from './jinky-render-studio-edit-adapter.ts';
import { registerJinkyRenderStudioSetModelExecutor } from './jinky-render-studio-model-adapter.ts';
import { registerJinkyRenderStudioInpaintExecutor } from './jinky-render-studio-inpaint-adapter.ts';
import { registerJinkyGifStoryStoryboardExecutor } from './jinky-gif-story-storyboard-adapter.ts';
import { registerJinkyGifStoryExportExecutor } from './jinky-gif-story-export-adapter.ts';
import { registerJinkyGifStoryCancelExportExecutor } from './jinky-gif-story-cancel-adapter.ts';
import { registerJinkyGifStoryInterpolateExecutor } from './jinky-gif-story-interpolate-adapter.ts';
import { executeJinkyTaskPlan, JinkyTaskExecutionError, listRegisteredJinkyTaskExecutors, registerJinkyTaskExecutor } from './jinky-task-execution.ts';
import { listJinkyMcpTaskTools, runJinkyMcpToolApproved, type JinkyMcpTaskTool } from './jinky-mcp-adapter.ts';
import { consumeJinkyTaskApproval, prepareJinkyTaskApproval } from './jinky-task-approval-services.ts';
import { appendJinkyTaskJobProgress, clearJinkyTaskJobs, createJinkyTaskJob, deleteJinkyTaskJob, finishJinkyTaskJob, getJinkyTaskJob, listJinkyTaskJobs, recordJinkyTaskNodeOutput, sanitizeJinkyNodeOutputSummary } from './jinky-task-job-store.ts';

let audioDeckExecutorUnregister: (() => void) | null = null;
let audioDeckSummaryExecutorUnregister: (() => void) | null = null;
let audioDeckJobStatusExecutorUnregister: (() => void) | null = null;
let audioDeckProjectIndexExecutorUnregister: (() => void) | null = null;
let audioDeckRecoveryStatusExecutorUnregister: (() => void) | null = null;
let audioDeckAddSceneExecutorUnregister: (() => void) | null = null;
let audioDeckAddScriptRowExecutorUnregister: (() => void) | null = null;
let audioDeckAddSpeakerExecutorUnregister: (() => void) | null = null;
let audioDeckProjectOutlineExecutorUnregister: (() => void) | null = null;
let audioDeckMarkScriptRowReadyExecutorUnregister: (() => void) | null = null;
let audioDeckGenerateScriptRowExecutorUnregister: (() => void) | null = null;
let audioDeckCancelGenerationExecutorUnregister: (() => void) | null = null;
let blenderPrimitivePresetExecutorUnregister: (() => void) | null = null;
let blenderStyledAssetExecutorUnregister: (() => void) | null = null;
let blenderSceneExecutorUnregister: (() => void) | null = null;
let blenderStatusExecutorUnregister: (() => void) | null = null;
let musicStudioStatusExecutorUnregister: (() => void) | null = null;
let musicStudioEnginesExecutorUnregister: (() => void) | null = null;
let musicStudioTracksExecutorUnregister: (() => void) | null = null;
let renderStudioStatusExecutorUnregister: (() => void) | null = null;
let renderStudioGenerateExecutorUnregister: (() => void) | null = null;
let imageStudioStatusExecutorUnregister: (() => void) | null = null;
let imageStudioGenerateExecutorUnregister: (() => void) | null = null;
let creativeAssetInspectExecutorUnregister: (() => void) | null = null;
let creativeAssetVerifyExecutorUnregister: (() => void) | null = null;
let gifStoryStatusExecutorUnregister: (() => void) | null = null;
let gifStoryRunStatusExecutorUnregister: (() => void) | null = null;
let gifStoryProjectsExecutorUnregister: (() => void) | null = null;
let gifStoryGeneratePanelExecutorUnregister: (() => void) | null = null;
let streamInjectStatusExecutorUnregister: (() => void) | null = null;
let streamInjectProjectsExecutorUnregister: (() => void) | null = null;
let musicStudioGenerateExecutorUnregister: (() => void) | null = null;
let musicStudioCancelExecutorUnregister: (() => void) | null = null;
let imageStudioInpaintExecutorUnregister: (() => void) | null = null;
let imageStudioVectorizeExecutorUnregister: (() => void) | null = null;
let websiteBuilderExecutorUnregister: (() => void) | null = null;
let gameBuilderExecutorUnregister: (() => void) | null = null;
let renderStudioEditExecutorUnregister: (() => void) | null = null;
let renderStudioSetModelExecutorUnregister: (() => void) | null = null;
let renderStudioInpaintExecutorUnregister: (() => void) | null = null;
let gifStoryStoryboardExecutorUnregister: (() => void) | null = null;
let gifStoryExportExecutorUnregister: (() => void) | null = null;
let gifStoryCancelExportExecutorUnregister: (() => void) | null = null;
let gifStoryInterpolateExecutorUnregister: (() => void) | null = null;
let projectWorkspaceExecutorsUnregister: (() => void) | null = null;
const mcpTaskCapabilityDisposers = new Map<string, { fingerprint: string; execute: typeof runJinkyMcpToolApproved; dispose: () => void }>();

function resolveMcpTaskArgumentReferences(
  value: unknown,
  node: { dependsOn: readonly string[] },
  dependencyResults: ReadonlyMap<string, unknown>,
): unknown {
  if (Array.isArray(value)) return value.map(item => resolveMcpTaskArgumentReferences(item, node, dependencyResults));
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, 'jinkyRef')) {
    if (Object.keys(record).length !== 1 || !record.jinkyRef || typeof record.jinkyRef !== 'object' || Array.isArray(record.jinkyRef)) {
      throw new Error('A Jinky dependency reference must be the only property in its marker object.');
    }
    const reference = record.jinkyRef as Record<string, unknown>;
    const nodeId = typeof reference.nodeId === 'string' ? reference.nodeId : '';
    const path = typeof reference.path === 'string' ? reference.path : '';
    if (Object.keys(reference).length !== 2 || !Object.prototype.hasOwnProperty.call(reference, 'nodeId') || !Object.prototype.hasOwnProperty.call(reference, 'path')) {
      throw new Error('A Jinky dependency reference must contain only nodeId and path.');
    }
    if (!nodeId || !node.dependsOn.includes(nodeId) || !path || path.length > 240 || !/^[A-Za-z0-9_-]+(?:\.(?:[A-Za-z0-9_-]+)|\[\d{1,4}\])*$/.test(path)) {
      throw new Error('A Jinky dependency reference must point to a declared direct dependency and a bounded result path.');
    }
    const segments = path.replace(/\[(\d{1,4})\]/g, '.$1').split('.').filter(Boolean);
    if (!segments.length || segments.length > 12 || segments.some(segment =>
      !/^[A-Za-z0-9_-]{1,80}$/.test(segment) || ['__proto__', 'prototype', 'constructor'].includes(segment)
    )) {
      throw new Error('The Jinky dependency reference path is invalid or unsafe.');
    }
    let resolved: unknown = dependencyResults.get(nodeId);
    for (const segment of segments) {
      if (Array.isArray(resolved) && /^\d+$/.test(segment)) {
        resolved = resolved[Number(segment)];
      } else if (resolved && typeof resolved === 'object' && Object.prototype.hasOwnProperty.call(resolved, segment)) {
        resolved = (resolved as Record<string, unknown>)[segment];
      } else {
        throw new Error(`The dependency result path "${path}" was not present in node "${nodeId}".`);
      }
    }
    if (resolved === undefined) throw new Error('The dependency reference resolved to no value.');
    try { return JSON.parse(JSON.stringify(resolved)); }
    catch { throw new Error('The referenced dependency result is not JSON-safe.'); }
  }
  const output: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw new Error('Unsafe key in MCP tool arguments.');
    output[key] = resolveMcpTaskArgumentReferences(item, node, dependencyResults);
  }
  return output;
}

function validateMcpTaskDependencyReferences(plan: JinkyTaskPlan): string[] {
  const errors: string[] = [];
  const visit = (value: unknown, node: JinkyTaskPlan['nodes'][number]) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, node);
      return;
    }
    if (!value || typeof value !== 'object') return;
    const record = value as Record<string, unknown>;
    if (Object.prototype.hasOwnProperty.call(record, 'jinkyRef')) {
      if (!node.capabilityId.startsWith('mcp-tool-')) {
        errors.push(`Node "${node.id}" uses an MCP result reference but is not an MCP tool node.`);
        return;
      }
      const reference = record.jinkyRef;
      if (Object.keys(record).length !== 1 || !reference || typeof reference !== 'object' || Array.isArray(reference)) {
        errors.push(`Node "${node.id}" has a malformed Jinky result reference.`);
        return;
      }
      const ref = reference as Record<string, unknown>;
      if (Object.keys(ref).length !== 2 || !Object.prototype.hasOwnProperty.call(ref, 'nodeId') || !Object.prototype.hasOwnProperty.call(ref, 'path')) {
        errors.push(`Node "${node.id}" has a malformed Jinky result reference.`);
        return;
      }
      const nodeId = typeof ref.nodeId === 'string' ? ref.nodeId : '';
      const path = typeof ref.path === 'string' ? ref.path : '';
      const segments = path.replace(/\[(\d{1,4})\]/g, '.$1').split('.').filter(Boolean);
      if (!nodeId || !node.dependsOn.includes(nodeId) || !path || path.length > 240
        || !/^[A-Za-z0-9_-]+(?:\.(?:[A-Za-z0-9_-]+)|\[\d{1,4}\])*$/.test(path)
        || !segments.length || segments.length > 12
        || segments.some(segment => !/^[A-Za-z0-9_-]{1,80}$/.test(segment) || ['__proto__', 'prototype', 'constructor'].includes(segment))) {
        errors.push(`Node "${node.id}" must reference a safe result path from one of its declared direct dependencies.`);
      }
      return;
    }
    for (const [key, item] of Object.entries(record)) {
      if (['__proto__', 'prototype', 'constructor'].includes(key)) {
        errors.push(`Node "${node.id}" contains an unsafe argument key.`);
        continue;
      }
      visit(item, node);
    }
  };
  for (const node of plan.nodes) if (node.inputs) visit(node.inputs, node);
  return errors.slice(0, 24);
}

/** Keep the DAG registry aligned with the currently online, enabled and allowlisted MCP tools. */
function validateJinkyMcpTaskPlan(plan: unknown): string[] {
  if (!plan || typeof plan !== 'object' || !Array.isArray((plan as { nodes?: unknown }).nodes)) return [];
  const errors: string[] = [];
  for (const [index, rawNode] of (plan as { nodes: unknown[] }).nodes.entries()) {
    if (!rawNode || typeof rawNode !== 'object' || Array.isArray(rawNode)) continue;
    const node = rawNode as Record<string, unknown>;
    const capabilityId = typeof node.capabilityId === 'string' ? node.capabilityId : '';
    if (!capabilityId.startsWith('mcp-tool-')) continue;
    const registered = mcpTaskCapabilityDisposers.get(capabilityId);
    if (!registered || node.operation !== 'call' || !node.inputs || typeof node.inputs !== 'object' || Array.isArray(node.inputs)) {
      errors.push(`Node ${index + 1}: MCP operation is no longer enabled, online and allowlisted, or its arguments are not a JSON object.`);
      continue;
    }
    try {
      if (Buffer.byteLength(JSON.stringify(node.inputs), 'utf8') > 16 * 1024) {
        errors.push(`Node ${index + 1}: MCP arguments exceed the 16 KB limit.`);
      }
    } catch {
      errors.push(`Node ${index + 1}: MCP arguments are not valid JSON data.`);
    }
  }
  return errors;
}

function syncJinkyMcpTaskCapabilities(
  getTools: () => JinkyMcpTaskTool[] = listJinkyMcpTaskTools,
  executeTool: typeof runJinkyMcpToolApproved = runJinkyMcpToolApproved,
): void {
  const tools = getTools();
  const currentIds = new Set<string>();
  for (const tool of tools) {
    const fingerprint = JSON.stringify(tool);
    const capabilityId = `mcp-tool-${createHash('sha1').update(`${tool.serverId}\\0${tool.endpoint}\\0${tool.toolName}\\0${tool.inputSchemaSummary}\\0${tool.outputSchemaSummary}\\0${tool.description}`).digest('hex').slice(0, 20)}`;
    currentIds.add(capabilityId);
    const current = mcpTaskCapabilityDisposers.get(capabilityId);
    if (current?.fingerprint === fingerprint && current.execute === executeTool) continue;
    current?.dispose();
    mcpTaskCapabilityDisposers.delete(capabilityId);
    const unregisterCapability = registerCreativeCapability({
      id: capabilityId,
      purpose: `Call allowlisted MCP tool ${tool.toolName} on ${tool.serverName}.`,
      operations: ['call'],
      outputs: ['mcp-result'],
      accepts: [],
      dependencies: [],
      execution: 'external-provider',
      resource: 'low',
      resourceDemand: { estimatedRamMb: 64, canRunSequentially: true },
      availability: 'implemented',
      permission: 'external-write',
      notes: `MCP serverId=${tool.serverId}; endpoint=${tool.endpoint}; exact toolName=${tool.toolName}; input schema=${tool.inputSchemaSummary}; output schema=${tool.outputSchemaSummary || 'MCP content/structuredContent result'}; description=${tool.description}. node.inputs must be the exact JSON argument object for this tool. The server and tool are rechecked against the live allowlist at execution.`,
      healthCheck: async () => getTools().some(item =>
        item.serverId === tool.serverId && item.endpoint === tool.endpoint && item.toolName === tool.toolName &&
        item.inputSchemaSummary === tool.inputSchemaSummary && item.outputSchemaSummary === tool.outputSchemaSummary && item.description === tool.description
      ) ? 'available' : 'unavailable',
    });
    const unregisterExecutor = registerJinkyTaskExecutor(capabilityId, 'call', async (node, context) => {
      if (!node.inputs || typeof node.inputs !== 'object' || Array.isArray(node.inputs)) {
        throw new Error('The approved MCP task node must contain a JSON object of tool arguments.');
      }
      const resolvedArguments = resolveMcpTaskArgumentReferences(node.inputs, node, context.dependencyResults);
      if (!resolvedArguments || typeof resolvedArguments !== 'object' || Array.isArray(resolvedArguments)) {
        throw new Error('Resolved MCP tool arguments must remain a JSON object.');
      }
      if (Buffer.byteLength(JSON.stringify(resolvedArguments), 'utf8') > 16 * 1024) throw new Error('Resolved MCP tool arguments exceeded the 16 KB safety limit.');
      const liveTool = getTools().find(item =>
        item.serverId === tool.serverId && item.endpoint === tool.endpoint && item.toolName === tool.toolName &&
        item.inputSchemaSummary === tool.inputSchemaSummary && item.outputSchemaSummary === tool.outputSchemaSummary &&
        item.description === tool.description
      );
      if (!liveTool) throw new Error('The MCP endpoint, tool description or input/output schema changed after approval. Refresh the allowlist and prepare a new task.');
      if (context.signal?.aborted) throw new DOMException('MCP tool execution was cancelled before dispatch.', 'AbortError');
      const result = await executeTool(tool.serverId, tool.toolName, resolvedArguments as Record<string, unknown>, true, undefined, context.signal, tool.endpoint);
      const toolResult = result && typeof result === 'object' && Object.prototype.hasOwnProperty.call(result, 'result')
        ? (result as { result: unknown }).result
        : result;
      return {
        message: `Completed allowlisted MCP tool ${tool.toolName} on ${tool.serverName}.`,
        serverId: tool.serverId,
        tool: tool.toolName,
        result: toolResult,
      };
    });
    mcpTaskCapabilityDisposers.set(capabilityId, {
      fingerprint,
      execute: executeTool,
      dispose: () => { unregisterExecutor(); unregisterCapability(); },
    });
  }
  for (const [id, entry] of mcpTaskCapabilityDisposers) {
    if (!currentIds.has(id)) {
      entry.dispose();
      mcpTaskCapabilityDisposers.delete(id);
    }
  }
}

export interface JinkyTaskServicesDeps {
  isLocalRequest: (req: Request) => boolean;
  appendDebugLog?: (subsystem: 'Jinky / Project tools', severity: 'info' | 'error', message: string, detail?: string) => unknown;
  /** Optional local-model planner. Its JSON is always parsed and validated before approval. */
  planWithLocalModel?: (
    prompt: string,
    capabilityCatalogue: ReadonlyArray<{ id: string; purpose: string; operations: readonly string[]; permission: string; outputs: readonly string[]; notes: string }>,
    hints: { jobMode?: string; preferredCapabilityId?: string; preferredOperation?: string; projectId?: string; knowledgeContext?: string },
    signal?: AbortSignal,
  ) => Promise<string>;
  /** Injectable MCP registry/executor adapters for the unified task planner. */
  listMcpTaskTools?: () => JinkyMcpTaskTool[];
  executeMcpTool?: typeof runJinkyMcpToolApproved;
  /** Optional post-run evidence review; it never changes execution state or retries actions. */
  reviewWithLocalModel?: (
    plan: JinkyTaskPlan,
    outputs: ReadonlyArray<{ nodeId: string; capabilityId: string; operation: string; summary: unknown }>,
  ) => Promise<{ status: 'reviewed' | 'needs-attention'; summary: string; checks: string[] }>;
}

/** Local-only task preview and explicit one-use execution approval gateway. */
export function registerJinkyTaskServices(app: Express, deps: JinkyTaskServicesDeps): void {
  if (!projectWorkspaceExecutorsUnregister) projectWorkspaceExecutorsUnregister = registerJinkyProjectWorkspaceTaskExecutors();
  syncJinkyMcpTaskCapabilities(deps.listMcpTaskTools, deps.executeMcpTool);
  if (!audioDeckExecutorUnregister) audioDeckExecutorUnregister = registerJinkyAudioDeckTaskExecutor();
  if (!audioDeckSummaryExecutorUnregister) audioDeckSummaryExecutorUnregister = registerJinkyAudioDeckProjectSummaryExecutor();
  if (!audioDeckJobStatusExecutorUnregister) audioDeckJobStatusExecutorUnregister = registerJinkyAudioDeckJobStatusExecutor();
  if (!audioDeckProjectIndexExecutorUnregister) audioDeckProjectIndexExecutorUnregister = registerJinkyAudioDeckProjectIndexExecutor();
  if (!audioDeckRecoveryStatusExecutorUnregister) audioDeckRecoveryStatusExecutorUnregister = registerJinkyAudioDeckRecoveryStatusExecutor();
  if (!audioDeckAddSceneExecutorUnregister) audioDeckAddSceneExecutorUnregister = registerJinkyAudioDeckAddSceneExecutor();
  if (!audioDeckAddScriptRowExecutorUnregister) audioDeckAddScriptRowExecutorUnregister = registerJinkyAudioDeckAddScriptRowExecutor();
  if (!audioDeckAddSpeakerExecutorUnregister) audioDeckAddSpeakerExecutorUnregister = registerJinkyAudioDeckAddSpeakerExecutor();
  if (!audioDeckProjectOutlineExecutorUnregister) audioDeckProjectOutlineExecutorUnregister = registerJinkyAudioDeckProjectOutlineExecutor();
  if (!audioDeckMarkScriptRowReadyExecutorUnregister) audioDeckMarkScriptRowReadyExecutorUnregister = registerJinkyAudioDeckMarkScriptRowReadyExecutor();
  if (!audioDeckGenerateScriptRowExecutorUnregister) audioDeckGenerateScriptRowExecutorUnregister = registerJinkyAudioDeckGenerateScriptRowExecutor();
  if (!audioDeckCancelGenerationExecutorUnregister) audioDeckCancelGenerationExecutorUnregister = registerJinkyAudioDeckCancelGenerationExecutor();
  if (!blenderPrimitivePresetExecutorUnregister) blenderPrimitivePresetExecutorUnregister = registerJinkyBlenderPrimitivePresetExecutor();
  if (!blenderStyledAssetExecutorUnregister) blenderStyledAssetExecutorUnregister = registerJinkyBlenderStyledAssetExecutor();
  if (!blenderSceneExecutorUnregister) blenderSceneExecutorUnregister = registerJinkyBlenderSceneExecutor();
  if (!blenderStatusExecutorUnregister) blenderStatusExecutorUnregister = registerJinkyBlenderStatusExecutor();
  if (!gifStoryStatusExecutorUnregister) gifStoryStatusExecutorUnregister = registerJinkyGifStoryStatusExecutor();
  if (!gifStoryRunStatusExecutorUnregister) gifStoryRunStatusExecutorUnregister = registerJinkyGifStoryRunStatusExecutor();
  if (!gifStoryProjectsExecutorUnregister) gifStoryProjectsExecutorUnregister = registerJinkyGifStoryProjectsExecutor();
  if (!gifStoryGeneratePanelExecutorUnregister) gifStoryGeneratePanelExecutorUnregister = registerJinkyGifStoryGeneratePanelExecutor();
  if (!streamInjectStatusExecutorUnregister) streamInjectStatusExecutorUnregister = registerJinkyStreamInjectStatusExecutor();
  if (!streamInjectProjectsExecutorUnregister) streamInjectProjectsExecutorUnregister = registerJinkyStreamInjectProjectsExecutor();
  if (!renderStudioStatusExecutorUnregister) renderStudioStatusExecutorUnregister = registerJinkyRenderStudioStatusExecutor();
  if (!renderStudioGenerateExecutorUnregister) renderStudioGenerateExecutorUnregister = registerJinkyRenderStudioGenerateExecutor();
  if (!imageStudioStatusExecutorUnregister) imageStudioStatusExecutorUnregister = registerJinkyImageStudioStatusExecutor();
  if (!imageStudioGenerateExecutorUnregister) imageStudioGenerateExecutorUnregister = registerJinkyImageStudioTaskExecutor();
  if (!creativeAssetInspectExecutorUnregister) creativeAssetInspectExecutorUnregister = registerJinkyCreativeAssetInspectExecutor();
  if (!creativeAssetVerifyExecutorUnregister) creativeAssetVerifyExecutorUnregister = registerJinkyCreativeAssetVerifyExecutor();
  if (!musicStudioStatusExecutorUnregister) musicStudioStatusExecutorUnregister = registerJinkyMusicStudioStatusExecutor();
  if (!musicStudioEnginesExecutorUnregister) musicStudioEnginesExecutorUnregister = registerJinkyMusicStudioEnginesExecutor();
  if (!musicStudioTracksExecutorUnregister) musicStudioTracksExecutorUnregister = registerJinkyMusicStudioTracksExecutor();
  if (!musicStudioGenerateExecutorUnregister) musicStudioGenerateExecutorUnregister = registerJinkyMusicStudioGenerateExecutor();
  if (!musicStudioCancelExecutorUnregister) musicStudioCancelExecutorUnregister = registerJinkyMusicStudioCancelExecutor();
  if (!imageStudioInpaintExecutorUnregister) imageStudioInpaintExecutorUnregister = registerJinkyImageStudioInpaintExecutor();
  if (!imageStudioVectorizeExecutorUnregister) imageStudioVectorizeExecutorUnregister = registerJinkyImageStudioVectorizeExecutor();
  if (!websiteBuilderExecutorUnregister) websiteBuilderExecutorUnregister = registerJinkyWebsiteBuilderExecutor();
  if (!gameBuilderExecutorUnregister) gameBuilderExecutorUnregister = registerJinkyGameBuilderExecutor();
  if (!renderStudioEditExecutorUnregister) renderStudioEditExecutorUnregister = registerJinkyRenderStudioEditExecutor();
  if (!renderStudioSetModelExecutorUnregister) renderStudioSetModelExecutorUnregister = registerJinkyRenderStudioSetModelExecutor();
  if (!renderStudioInpaintExecutorUnregister) renderStudioInpaintExecutorUnregister = registerJinkyRenderStudioInpaintExecutor();
  if (!gifStoryStoryboardExecutorUnregister) gifStoryStoryboardExecutorUnregister = registerJinkyGifStoryStoryboardExecutor();
  if (!gifStoryExportExecutorUnregister) gifStoryExportExecutorUnregister = registerJinkyGifStoryExportExecutor();
  if (!gifStoryCancelExportExecutorUnregister) gifStoryCancelExportExecutorUnregister = registerJinkyGifStoryCancelExportExecutor();
  if (!gifStoryInterpolateExecutorUnregister) gifStoryInterpolateExecutorUnregister = registerJinkyGifStoryInterpolateExecutor();
  app.get('/api/jinky/tasks/catalogue', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task route catalogue is available only on this PC.' });
    syncJinkyMcpTaskCapabilities(deps.listMcpTaskTools, deps.executeMcpTool);
    const registeredExecutors = listRegisteredJinkyTaskExecutors();
    const executorKeys = new Set(registeredExecutors.map(item => `${item.capabilityId}:${item.operation}`));
    const capabilities = await Promise.all(listRegisteredCreativeCapabilities().map(async capability => ({
      id: capability.id,
      health: await inspectCapabilityHealth(capability),
      purpose: capability.purpose,
      availability: capability.availability,
      permission: capability.permission,
      dependencies: capability.dependencies,
      notes: capability.notes,
      operations: capability.operations.map(operation => ({
        id: operation,
        executorRegistered: executorKeys.has(`${capability.id}:${operation}`),
      })),
    })));
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ checkedAt: new Date().toISOString(), capabilities, registeredExecutorCount: registeredExecutors.length });
  });

  app.get('/api/jinky/blender/status', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Blender status inspection is available only on this PC.' });
    try {
      const status = await blenderPresetStatus();
      res.setHeader('Cache-Control', 'no-store');
      return res.json({ status });
    } catch {
      return res.status(503).json({ error: 'Blender status inspection is unavailable.' });
    }
  });

  app.get('/api/jinky/studios/health', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Studio health inspection is available only on this PC.' });
    try {
      const health = await inspectAllStudiosHealth();
      res.setHeader('Cache-Control', 'no-store');
      return res.json(health);
    } catch {
      return res.status(503).json({ error: 'Studio health inspection is unavailable.' });
    }
  });

  app.get('/api/jinky/stream-inject/summary', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'StreamInject summary inspection is available only on this PC.' });
    const parsedPort = Number(process.env.PORT || 3000);
    const port = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 3000;
    const baseUrl = `http://127.0.0.1:${port}`;
    const statusExec = createJinkyStreamInjectStatusExecutor(baseUrl);
    const projectsExec = createJinkyStreamInjectProjectsExecutor(baseUrl);
    const noopProgress = () => undefined;
    const [statusSettled, projectsSettled] = await Promise.allSettled([
      statusExec({ id: 'stream-inject-status', capabilityId: 'stream-inject-read', operation: 'stream-inject-status', purpose: 'Inspect StreamInject FFmpeg readiness', dependsOn: [], inputAssets: [], inputs: {}, outputFormats: ['status'] }, { dependencyResults: new Map(), onProgress: noopProgress }),
      projectsExec({ id: 'stream-inject-projects', capabilityId: 'stream-inject-read', operation: 'stream-inject-projects', purpose: 'Inspect StreamInject project index', dependsOn: [], inputAssets: [], inputs: {}, outputFormats: ['project-index'] }, { dependencyResults: new Map(), onProgress: noopProgress }),
    ]);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      checkedAt: new Date().toISOString(),
      status: statusSettled.status === 'fulfilled' ? (statusSettled.value as Record<string, unknown>).status ?? null : null,
      canRenderMp4: statusSettled.status === 'fulfilled' ? Boolean((statusSettled.value as Record<string, unknown>).canRenderMp4) : false,
      statusError: statusSettled.status === 'rejected' ? 'StreamInject capabilities are unavailable.' : null,
      projects: projectsSettled.status === 'fulfilled' ? (projectsSettled.value as Record<string, unknown>).projects ?? [] : [],
      totalProjects: projectsSettled.status === 'fulfilled' ? Number((projectsSettled.value as Record<string, unknown>).totalCount ?? 0) : 0,
      seeded: projectsSettled.status === 'fulfilled' ? Boolean((projectsSettled.value as Record<string, unknown>).seeded) : false,
      projectsTruncated: projectsSettled.status === 'fulfilled' ? Boolean((projectsSettled.value as Record<string, unknown>).truncated) : false,
      projectsError: projectsSettled.status === 'rejected' ? 'StreamInject project index is unavailable.' : null,
    });
  });

  app.get('/api/jinky/music-studio/inventory', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Music Studio inventory inspection is available only on this PC.' });
    const parsedPort = Number(process.env.PORT || 3000);
    const port = Number.isInteger(parsedPort) && parsedPort >= 1 && parsedPort <= 65535 ? parsedPort : 3000;
    const baseUrl = `http://127.0.0.1:${port}`;
    const enginesExec = createJinkyMusicStudioEnginesExecutor(baseUrl);
    const tracksExec = createJinkyMusicStudioTracksExecutor(baseUrl);
    const noopProgress = () => undefined;
    const [enginesSettled, tracksSettled] = await Promise.allSettled([
      enginesExec({ id: 'music-engines', capabilityId: 'music-studio-read', operation: 'inspect-engines', purpose: 'Inspect cached Music Studio engines', dependsOn: [], inputAssets: [], inputs: {}, outputFormats: ['model-inventory'] }, { dependencyResults: new Map(), onProgress: noopProgress }),
      tracksExec({ id: 'music-tracks', capabilityId: 'music-studio-read', operation: 'inspect-tracks', purpose: 'Inspect Music Studio track library', dependsOn: [], inputAssets: [], inputs: { limit: 30 }, outputFormats: ['track-inventory'] }, { dependencyResults: new Map(), onProgress: noopProgress }),
    ]);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      checkedAt: new Date().toISOString(),
      engines: enginesSettled.status === 'fulfilled' ? (enginesSettled.value as Record<string, unknown>).engines ?? null : null,
      enginesError: enginesSettled.status === 'rejected' ? 'Music Studio engine status is unavailable.' : null,
      tracks: tracksSettled.status === 'fulfilled' ? (tracksSettled.value as Record<string, unknown>).tracks ?? [] : [],
      totalTracks: tracksSettled.status === 'fulfilled' ? Number((tracksSettled.value as Record<string, unknown>).totalCount ?? 0) : 0,
      tracksTruncated: tracksSettled.status === 'fulfilled' ? Boolean((tracksSettled.value as Record<string, unknown>).truncated) : false,
      tracksError: tracksSettled.status === 'rejected' ? 'Music Studio track library is unavailable.' : null,
    });
  });

  // Status, audit and emergency-stop routes are owned by registerJinkyCuaServices.
  // Keeping duplicate handlers here would shadow its Cua Driver-aware runtime and
  // make the workspace report stale native-only readiness.
  app.post('/api/jinky/cua/dry-run', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'CUA dry-run verification is available only on this PC.' });
    res.setHeader('Cache-Control', 'no-store');
    try {
      const result = await runCuaDryRunPreview({
        goal: typeof req.body?.goal === 'string' ? req.body.goal : undefined,
        windowTitle: typeof req.body?.windowTitle === 'string' ? req.body.windowTitle : undefined,
        x: typeof req.body?.x === 'number' ? req.body.x : undefined,
        y: typeof req.body?.y === 'number' ? req.body.y : undefined,
      });
      return res.json(result);
    } catch (error) {
      return res.status(400).json({ error: error instanceof Error ? error.message : 'Unable to run CUA dry-run preview.' });
    }
  });

  app.post('/api/jinky/cua/audit/clear', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'CUA audit controls are available only on this PC.' });
    clearCuaAuditEntries();
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ cleared: true });
  });

  app.get('/api/jinky/cua/confirmations', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'CUA confirmations are available only on this PC.' });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ confirmations: listPendingCuaConfirmations() });
  });

  app.post('/api/jinky/cua/confirmations/:id', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'CUA confirmations are available only on this PC.' });
    res.setHeader('Cache-Control', 'no-store');
    const approved = req.body?.approved;
    if (typeof approved !== 'boolean') {
      return res.status(400).json({ error: 'Confirmation decision requires boolean approved: true or false.' });
    }
    const result = resolvePendingCuaConfirmation(String(req.params.id || ''), approved);
    if (!result.resolved) {
      return res.status(404).json({ error: 'Pending CUA confirmation was not found or has expired.' });
    }
    return res.json(result);
  });

  // Live desktop sessions are exposed only by registerJinkyCuaServices.
  // This avoids a second native-only execution path bypassing Cua Driver selection.

  app.get('/api/jinky/tasks/jobs', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task history is available only on this PC.' });
    const limit = Number(req.query.limit);
    return res.json({ jobs: await listJinkyTaskJobs(Number.isFinite(limit) && limit > 0 ? limit : 30) });
  });

  app.post('/api/jinky/tasks/jobs/clear', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task history controls are available only on this PC.' });
    const result = await clearJinkyTaskJobs();
    deps.appendDebugLog?.('Jinky / Project tools', 'info', `Cleared ${result.clearedCount} task history record(s).`, result.keptRunningCount > 0 ? `Kept ${result.keptRunningCount} running job(s).` : undefined);
    return res.json({ cleared: true, ...result });
  });

  app.delete('/api/jinky/tasks/jobs/:jobId', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task history controls are available only on this PC.' });
    const result = await deleteJinkyTaskJob(req.params.jobId);
    if (result === 'not-found') return res.status(404).json({ error: 'Task history record was not found.' });
    if (result === 'running') return res.status(409).json({ error: 'Cannot delete a running task job.' });
    return res.json({ deleted: true, jobId: req.params.jobId });
  });

  app.get('/api/jinky/tasks/jobs/:jobId', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task history is available only on this PC.' });
    const job = await getJinkyTaskJob(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Task history record was not found.' });
    return res.json({ job });
  });

  // Read-only: describes where an interrupted task stands. It never starts, re-runs or approves anything.
  app.get('/api/jinky/tasks/jobs/:jobId/resume-plan', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task history is available only on this PC.' });
    const job = await getJinkyTaskJob(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Task history record was not found.' });
    res.setHeader('Cache-Control', 'no-store');
    const resumePlan = planJinkyTaskResume(job);
    return res.json({
      resumePlan: {
        ...resumePlan,
        hasPlanSnapshot: Boolean(job.planSnapshot),
        parentJobId: job.parentJobId ?? null,
        skippedNodeIds: job.skippedNodeIds ?? [],
      },
    });
  });

  // Verifies retained asset hashes, builds a fresh self-contained continuation DAG, and issues a
  // fresh one-use approval ticket. Never auto-executes any step.
  app.post('/api/jinky/tasks/jobs/:jobId/prepare-resume', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task continuation is available only on this PC.' });
    const job = await getJinkyTaskJob(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'Task history record was not found.' });

    const assetChecks = new Map<string, JinkyAssetIntegrityCheck>();
    if (job.nodeOutputs && typeof job.nodeOutputs === 'object') {
      for (const output of Object.values(job.nodeOutputs)) {
        for (const asset of output?.assets ?? []) {
          const key = `${asset.assetId}@${asset.version}`;
          if (assetChecks.has(key)) continue;
          try {
            const resolved = await resolveCreativeAssetFile(asset.assetId, asset.version);
            const matchesHash = resolved.record.sha256.toLowerCase() === asset.sha256.toLowerCase();
            assetChecks.set(key, {
              assetId: asset.assetId,
              version: asset.version,
              expectedSha256: asset.sha256,
              verified: matchesHash,
              ...(matchesHash ? {} : { reason: 'Recorded SHA-256 does not match the registered asset version.' }),
            });
          } catch (error) {
            assetChecks.set(key, {
              assetId: asset.assetId,
              version: asset.version,
              expectedSha256: asset.sha256,
              verified: false,
              reason: error instanceof Error ? error.message.slice(0, 200) : 'Asset could not be verified.',
            });
          }
        }
      }
    }

    const retryNodeIds = Array.isArray(req.body?.retryNodeIds)
      ? req.body.retryNodeIds.filter((id: unknown): id is string => typeof id === 'string' && /^[a-z][a-z0-9-]{0,39}$/.test(id)).slice(0, 12)
      : undefined;
    const skipAssetlessCompleted = typeof req.body?.skipAssetlessCompleted === 'boolean' ? req.body.skipAssetlessCompleted : true;

    const continuation = buildJinkyContinuationPlan(job, {
      retryNodeIds,
      skipAssetlessCompleted,
      assetChecks,
    });
    if (!continuation.ok) {
      return res.status(409).json({ ok: false, error: continuation.reason, missingAssetRefs: continuation.missingAssetRefs ?? [] });
    }

    const preview = validateJinkyTaskPlan(continuation.plan);
    if (!preview.ok) {
      return res.status(400).json({ ok: false, error: 'Continuation plan failed validation.', errors: preview.errors });
    }

    try {
      const ticket = prepareJinkyTaskApproval(preview, Date.now(), {
        parentJobId: job.id,
        skippedNodeIds: continuation.skippedNodeIds,
      });
      res.setHeader('Cache-Control', 'no-store');
      return res.status(201).json({
        ...ticket,
        preview,
        continuation: {
          parentJobId: continuation.parentJobId,
          skippedNodeIds: continuation.skippedNodeIds,
          rerunNodeIds: continuation.rerunNodeIds,
          verifyFirstNodeIds: continuation.verifyFirstNodeIds,
          assetChecks: continuation.assetChecks,
          warnings: continuation.warnings,
          requiresFreshApproval: true,
          autoExecutes: false,
        },
      });
    } catch (error) {
      return res.status(429).json({ error: error instanceof Error ? error.message : 'Unable to prepare continuation approval.' });
    }
  });

  // Read-only side-by-side comparison of two recorded task runs.
  app.get('/api/jinky/tasks/jobs/:baseJobId/compare/:candidateJobId', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task history is available only on this PC.' });
    const [base, candidate] = await Promise.all([
      getJinkyTaskJob(req.params.baseJobId),
      getJinkyTaskJob(req.params.candidateJobId),
    ]);
    if (!base || !candidate) return res.status(404).json({ error: 'One or both task history records were not found.' });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ comparison: compareJinkyTaskRuns(base, candidate) });
  });

  app.post('/api/jinky/tasks/prepare', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task planning is available only on this PC.' });
    syncJinkyMcpTaskCapabilities(deps.listMcpTaskTools, deps.executeMcpTool);
    const preview = validateJinkyTaskPlan(req.body?.plan);
    if (!preview.ok) return res.status(400).json({ ok: false, errors: preview.errors });
    const mcpReferenceErrors = validateMcpTaskDependencyReferences(preview.plan);
    if (mcpReferenceErrors.length) return res.status(400).json({ ok: false, errors: mcpReferenceErrors });
    const expectedProjectId = typeof req.body?.projectId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.body.projectId)
      ? req.body.projectId : undefined;
    const workspaceErrors = validateJinkyProjectWorkspaceTaskPlan(preview.plan, expectedProjectId);
    if (workspaceErrors.length) return res.status(400).json({ ok: false, errors: workspaceErrors });
    const mcpErrors = validateJinkyMcpTaskPlan(preview.plan);
    if (mcpErrors.length) return res.status(400).json({ ok: false, errors: mcpErrors });
    try {
      const ticket = prepareJinkyTaskApproval(preview);
      return res.status(201).json({ ...ticket, preview });
    } catch (error) {
      return res.status(429).json({ error: error instanceof Error ? error.message : 'Unable to prepare task approval.' });
    }
  });

  // Advisory All-in-One multi-stage DAG proposal enriched with live read-only health probes.
  app.post('/api/jinky/tasks/propose-dag', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky DAG planning is available only on this PC.' });
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 6000) {
      return res.status(400).json({ ok: false, error: 'A creative brief between 1 and 6000 characters is required.' });
    }
    syncJinkyMcpTaskCapabilities(deps.listMcpTaskTools, deps.executeMcpTool);
    const registeredExecutors = listRegisteredJinkyTaskExecutors();
    const executorKeys = new Set(registeredExecutors.map(item => `${item.capabilityId}:${item.operation}`));
    const allCapabilities = listRegisteredCreativeCapabilities();
    const promptTerms = new Set((prompt.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [])
      .filter(term => !['the', 'and', 'for', 'with', 'that', 'from', 'into', 'please', 'help', 'make', 'this', 'then'].includes(term)));
    const visibleMcpCapabilityIds = new Set(allCapabilities
      .filter(capability => capability.id.startsWith('mcp-tool-'))
      .map(capability => {
        const purpose = capability.purpose.toLowerCase();
        const notes = capability.notes.toLowerCase();
        const score = [...promptTerms].reduce((total, term) =>
          total + (purpose.includes(term) ? 3 : notes.includes(term) ? 1 : 0), 0);
        return { id: capability.id, score };
      })
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .slice(0, 12)
      .map(item => item.id));
    const capabilityCatalogue = allCapabilities
      .filter(capability => !capability.id.startsWith('mcp-tool-') || visibleMcpCapabilityIds.has(capability.id))
      .map(capability => ({
        id: capability.id,
        purpose: capability.purpose.slice(0, 180),
        operations: capability.operations.filter(operation => executorKeys.has(`${capability.id}:${operation}`)).slice(0, 24),
        permission: capability.permission,
        outputs: capability.outputs.slice(0, 12),
        notes: capability.notes.slice(0, (capability.id.startsWith('mcp-tool-') ? 800 : 200)),
      })).filter(capability => capability.operations.length > 0);
    const deterministicExecutors = registeredExecutors.filter(item => !item.capabilityId.startsWith('mcp-tool-'));
    let proposal = proposeJinkyAllInOneDag(prompt, deterministicExecutors);
    let plannerSource: 'local-model' | 'deterministic-fallback' = 'deterministic-fallback';
    let plannerWarning: string | null = null;
    const plannerController = new AbortController();
    const abortPlannerOnDisconnect = () => { if (!res.writableEnded) plannerController.abort(); };
    req.on('aborted', abortPlannerOnDisconnect);
    res.on('close', abortPlannerOnDisconnect);
    try {
    if (deps.planWithLocalModel) {
      try {
        const hints = {
          ...(typeof req.body?.jobMode === 'string' && req.body.jobMode.length <= 40 ? { jobMode: req.body.jobMode } : {}),
          ...(typeof req.body?.preferredCapabilityId === 'string' && req.body.preferredCapabilityId.length <= 80 ? { preferredCapabilityId: req.body.preferredCapabilityId } : {}),
          ...(typeof req.body?.preferredOperation === 'string' && req.body.preferredOperation.length <= 80 ? { preferredOperation: req.body.preferredOperation } : {}),
          ...(typeof req.body?.projectId === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.body.projectId) ? { projectId: req.body.projectId } : {}),
          ...(typeof req.body?.knowledgeContext === 'string' && req.body.knowledgeContext.length <= 12_000 ? { knowledgeContext: req.body.knowledgeContext } : {}),
        };
        const rawPlan = await deps.planWithLocalModel(prompt, capabilityCatalogue, hints, plannerController.signal);
        const parsedPlan = parseJinkyTaskPlan(rawPlan);
        const unlistedMcpNodes = parsedPlan.nodes.filter(node => node.capabilityId.startsWith('mcp-tool-') && !visibleMcpCapabilityIds.has(node.capabilityId));
        if (unlistedMcpNodes.length) throw new Error('The local model proposed an MCP tool outside the current relevant allowlisted catalogue.');
        const validatedPlan = validateJinkyTaskPlan(parsedPlan);
        if (!validatedPlan.ok) throw new Error(validatedPlan.errors.join(' '));
        const mcpReferenceErrors = validateMcpTaskDependencyReferences(validatedPlan.plan);
        if (mcpReferenceErrors.length) throw new Error(mcpReferenceErrors.join(' '));
        const workspaceErrors = validateJinkyProjectWorkspaceTaskPlan(validatedPlan.plan, hints.projectId);
        if (workspaceErrors.length) throw new Error(workspaceErrors.join(' '));
        const mcpErrors = validateJinkyMcpTaskPlan(validatedPlan.plan);
        if (mcpErrors.length) throw new Error(mcpErrors.join(' '));
        const displayPlan: JinkyTaskPlan = {
          ...validatedPlan.plan,
          nodes: validatedPlan.plan.nodes.map(node => {
            const capability = getRegisteredCreativeCapability(node.capabilityId);
            return capability?.id.startsWith('mcp-tool-')
              ? { ...node, purpose: `${capability.purpose} [${capability.notes.slice(0, 300)}] ${node.purpose}`.slice(0, 500) }
              : node;
          }),
        };
        const nodeReadiness = validatedPlan.plan.nodes.map(node => {
          const capability = getRegisteredCreativeCapability(node.capabilityId)!;
          return {
            nodeId: node.id,
            capabilityId: node.capabilityId,
            operation: node.operation,
            dependsOn: [...node.dependsOn],
            executorRegistered: executorKeys.has(`${node.capabilityId}:${node.operation}`),
            permission: capability.permission,
            availability: capability.availability,
            capabilityPurpose: capability.purpose,
            capabilityNotes: capability.notes.slice(0, 800),
          };
        });
        proposal = {
          ok: true,
          prompt,
          clauses: [prompt],
          unmatchedClauses: [],
          preview: { ...validatedPlan, plan: displayPlan },
          errors: [],
          nodeReadiness,
          allExecutorsRegistered: nodeReadiness.every(item => item.executorRegistered),
          autoExecutes: false,
        };
        plannerSource = 'local-model';
      } catch (error) {
        if (plannerController.signal.aborted) return;
        plannerWarning = error instanceof Error ? error.message.slice(0, 500) : 'Local model planning was unavailable or returned an invalid plan.';
        deps.appendDebugLog?.('Jinky / Project tools', 'error', 'Local-model DAG planning was rejected; using the bounded deterministic planner instead.', plannerWarning);
      }
    }
    if (plannerController.signal.aborted) return;
    const healthByCapability = new Map<string, 'available' | 'unavailable' | 'unknown'>();
    const enrichedReadiness = await Promise.all(proposal.nodeReadiness.map(async item => {
      let health = healthByCapability.get(item.capabilityId);
      if (!health) {
        const cap = getRegisteredCreativeCapability(item.capabilityId);
        health = cap ? await inspectCapabilityHealth(cap) : 'unknown';
        healthByCapability.set(item.capabilityId, health);
      }
      return { ...item, health };
    }));
    res.setHeader('Cache-Control', 'no-store');
    return res.status(proposal.ok ? 200 : 422).json({
      ...proposal,
      plannerSource,
      plannerWarning,
      nodeReadiness: enrichedReadiness,
    });
    } finally {
      req.off('aborted', abortPlannerOnDisconnect);
      res.off('close', abortPlannerOnDisconnect);
    }
  });

  const approve = async (req: Request, res: Response, stream: boolean) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Jinky task execution is available only on this PC.' });
    if (typeof req.body?.approvalId !== 'string' || typeof req.body?.approved !== 'boolean') {
      return res.status(400).json({ error: 'A task approval identifier and explicit approval decision are required.' });
    }
    const approval = consumeJinkyTaskApproval(req.body.approvalId, req.body.approved);
    if (approval.status === 'invalid') return res.status(404).json({ error: 'Task approval is missing, expired or already used.' });
    if (approval.status === 'rejected') return res.json({ ok: false, approved: false, message: 'Task execution was declined; no nodes were started.' });

    let job;
    try {
      job = await createJinkyTaskJob({
        summary: approval.preview.plan.summary,
        capabilityIds: approval.preview.plan.nodes.map(node => node.capabilityId),
        nodeIds: approval.preview.executionOrder,
        parentJobId: approval.metadata?.parentJobId,
        skippedNodeIds: approval.metadata?.skippedNodeIds,
        planSnapshot: approval.preview.plan,
      });
    } catch (error) {
      deps.appendDebugLog?.('Jinky / Project tools', 'error', 'Unable to create the local task history record.', error instanceof Error ? error.message : 'task-history-error');
      return res.status(503).json({ error: 'Task history storage is unavailable; no task nodes were started.', code: 'task-history-unavailable' });
    }

    if (stream) {
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders();
    }

    const sendEvent = (event: string, data: unknown) => {
      if (!stream || res.writableEnded || res.destroyed) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };
    sendEvent('job', { jobId: job.id, status: job.status, createdAt: job.createdAt });
    const controller = new AbortController();
    const abortIfClosed = () => { if (!res.writableEnded) controller.abort(); };
    res.on('close', abortIfClosed);
    const allowLowResources = req.body?.allowLowResources === true;
    const outputEvidence: Array<{ nodeId: string; capabilityId: string; operation: string; summary: unknown }> = [];
    try {
      const result = await executeJinkyTaskPlan(approval.preview, {
        approvedNodeIds: approval.preview.approvalsRequired.map(item => item.nodeId),
        allowLowResources,
        signal: controller.signal,
        onNodeComplete: info => {
          const summary = sanitizeJinkyNodeOutputSummary(info);
          outputEvidence.push({
            nodeId: info.nodeId,
            capabilityId: info.capabilityId,
            operation: info.operation,
            summary,
          });
          void recordJinkyTaskNodeOutput(job.id, info.nodeId, summary).catch(error =>
            deps.appendDebugLog?.('Jinky / Project tools', 'error', 'Unable to persist completed node output summary.', error instanceof Error ? error.message : 'task-output-write-error'),
          );
        },
        onProgress: progress => {
          void appendJinkyTaskJobProgress(job.id, progress).catch(error => deps.appendDebugLog?.('Jinky / Project tools', 'error', 'Unable to persist task progress.', error instanceof Error ? error.message : 'task-history-write-error'));
          deps.appendDebugLog?.(
            'Jinky / Project tools',
            progress.stage === 'failed' ? 'error' : 'info',
            progress.message,
            JSON.stringify({ stage: progress.stage, nodeId: progress.nodeId, completedNodeIds: progress.completedNodeIds, totalNodes: progress.totalNodes }),
          );
          sendEvent('progress', progress);
        },
      });
      sendEvent('progress', {
        stage: 'running',
        message: 'All execution steps returned. Jinky is reviewing the recorded output evidence.',
        completedNodeIds: [...result.completedNodeIds],
        totalNodes: approval.preview.plan.nodes.length,
      });
      let verification: { status: 'reviewed' | 'needs-attention' | 'unavailable'; summary: string; checks: string[] } = {
        status: 'unavailable',
        summary: 'No local-model output review was available; inspect the retained task outputs.',
        checks: [],
      };
      const expectedNodeIds = approval.preview.executionOrder;
      const observedNodeIds = outputEvidence.map(item => item.nodeId);
      const observedSet = new Set(observedNodeIds);
      const expectedNodes = new Map(approval.preview.plan.nodes.map(node => [node.id, node]));
      const missingEvidence = expectedNodeIds.filter(id => !observedSet.has(id));
      const duplicateEvidence = observedNodeIds.filter((id, index) => observedNodeIds.indexOf(id) !== index);
      const mismatchedEvidence = outputEvidence.filter(item => {
        const expected = expectedNodes.get(item.nodeId);
        return !expected || expected.capabilityId !== item.capabilityId || expected.operation !== item.operation;
      }).map(item => item.nodeId);
      if (missingEvidence.length || duplicateEvidence.length || mismatchedEvidence.length || observedNodeIds.length !== expectedNodeIds.length) {
        verification = {
          status: 'needs-attention',
          summary: 'Execution returned, but the recorded node-output evidence does not match the approved execution plan.',
          checks: [
            ...(missingEvidence.length ? [`Missing output evidence: ${missingEvidence.join(', ')}.`] : []),
            ...(duplicateEvidence.length ? [`Duplicate output evidence: ${[...new Set(duplicateEvidence)].join(', ')}.`] : []),
            ...(mismatchedEvidence.length ? [`Capability/operation evidence mismatch: ${[...new Set(mismatchedEvidence)].join(', ')}.`] : []),
          ],
        };
      } else if (deps.reviewWithLocalModel) {
        try {
          const reviewed = await deps.reviewWithLocalModel(approval.preview.plan, outputEvidence);
          verification = {
            status: reviewed.status === 'needs-attention' ? 'needs-attention' : 'reviewed',
            summary: typeof reviewed.summary === 'string' ? reviewed.summary.slice(0, 800) : 'The local model reviewed the task output evidence.',
            checks: Array.isArray(reviewed.checks)
              ? reviewed.checks.filter((item): item is string => typeof item === 'string').slice(0, 8).map(item => item.slice(0, 300))
              : [],
          };
        } catch (error) {
          const detail = error instanceof Error ? error.message.slice(0, 300) : 'Local output review failed.';
          verification = { status: 'unavailable', summary: `Local-model review was unavailable: ${detail}`, checks: [] };
          deps.appendDebugLog?.('Jinky / Project tools', 'error', 'Task execution completed but local-model output review failed.', detail);
        }
      }
      const completionMessage = (
        verification.status === 'needs-attention'
          ? 'Task execution completed; local-model review flagged output evidence for user attention.'
          : verification.status === 'reviewed'
            ? 'Task execution completed and local-model output evidence was reviewed.'
            : 'Task execution completed; local-model output review was unavailable.'
      ) + ` ${verification.summary}`;
      await finishJinkyTaskJob(job.id, 'completed', {
        completedNodeIds: result.completedNodeIds,
        message: completionMessage,
      }).catch(error => deps.appendDebugLog?.('Jinky / Project tools', 'error', 'Unable to persist the completed task state.', error instanceof Error ? error.message : 'task-history-write-error'));
      const payload = { ok: true, approved: true, jobId: job.id, result, verification };
      if (stream) {
        sendEvent('complete', payload);
        res.end();
        return;
      }
      return res.json(payload);
    } catch (error) {
      const taskError = error instanceof JinkyTaskExecutionError ? error : null;
      if (controller.signal.aborted || (error instanceof Error && error.name === 'AbortError')) {
        await finishJinkyTaskJob(job.id, 'cancelled', { errorCode: 'cancelled', message: 'Task cancelled after the client disconnected.' }).catch(() => undefined);
        return;
      }
      await finishJinkyTaskJob(job.id, taskError?.code === 'cancelled' ? 'cancelled' : 'failed', {
        errorCode: taskError?.code || 'execution-failed',
        message: taskError?.message || 'Jinky task execution failed.',
      }).catch(() => undefined);
      const status = taskError?.code === 'executor-unavailable' || taskError?.code === 'capability-unavailable' || taskError?.code === 'resource-unavailable' ? 503
        : taskError?.code === 'cancelled' ? 409
          : taskError?.code === 'node-failed' ? 502 : 400;
      const message = taskError?.message || 'Jinky task execution failed.';
      const canOverrideResources = Boolean(taskError?.code === 'resource-unavailable' && taskError.canOverrideResources);
      deps.appendDebugLog?.('Jinky / Project tools', 'error', message, taskError?.code || 'unexpected-error');
      if (stream) {
        sendEvent('error', { ok: false, approved: true, jobId: job.id, error: message, code: taskError?.code || 'execution-failed', canOverrideResources });
        res.end();
        return;
      }
      return res.status(status).json({ ok: false, approved: true, jobId: job.id, error: message, code: taskError?.code || 'execution-failed', canOverrideResources });
    } finally {
      res.off('close', abortIfClosed);
    }
  };

  app.post('/api/jinky/tasks/approve', (req, res) => { void approve(req, res, false); });
  app.post('/api/jinky/tasks/approve/stream', (req, res) => { void approve(req, res, true); });
}
