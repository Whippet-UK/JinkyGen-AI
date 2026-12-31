/**
 * Local-first MCP (Model Context Protocol, JSON-RPC 2.0 2024-11-05) Server Adapter (Phase 23).
 *
 * Security & trust boundaries:
 * - Loopback HTTP endpoints ONLY (`http://127.0.0.1:<port>/...` or `http://localhost:<port>/...`).
 * - No arbitrary command spawning, no remote URLs, no unapproved tool execution.
 * - Explicit per-server enablement AND per-tool allowlist.
 * - Every `tools/call` invocation requires `confirmed: true` from the local UI.
 */
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Express, Request } from 'express';

export const MCP_PROTOCOL_VERSION = '2024-11-05';
export const MAX_MCP_SERVERS = 16;
export const MAX_MCP_ALLOWED_TOOLS = 64;
export const MCP_TIMEOUT_MS = 5000;
export const MCP_TOOL_CALL_TIMEOUT_MS = 60000;
export const MCP_MAX_RESPONSE_BYTES = 256 * 1024;
const MCP_TOOL_NAME_RE = /^[a-zA-Z0-9._:/-]{1,80}$/;
const MCP_UNSAFE_TOOL_NAME_RE = /(^|[_\s./:-])(shell|command|exec|execute|spawn|process|powershell|terminal|cmd)([_\s./:-]|$)|(^|[_\s./:-])(run|launch|invoke)[_\s./:-]*script([_\s./:-]|$)/i;

export interface McpDiscoveredTool {
  name: string;
  description: string;
  inputSchemaSummary: string;
  outputSchemaSummary?: string;
}

export interface McpServerConfig {
  id: string;
  name: string;
  endpoint: string;
  enabled: boolean;
  allowedTools: string[];
  lastHealth: 'unknown' | 'online' | 'offline' | 'error';
  lastCheckedAt: string | null;
  lastError: string | null;
  discoveredTools: McpDiscoveredTool[];
}

export interface McpConfigFile {
  schemaVersion: 1;
  servers: McpServerConfig[];
}

export interface JinkyMcpAdapterDeps {
  isLocalRequest: (req: Request) => boolean;
  storageDir?: string;
  /** Proposes one call from the server's existing allowlisted tool catalogue; never invokes it. */
  planToolCall?: (
    serverName: string,
    prompt: string,
    tools: ReadonlyArray<{ name: string; description: string; inputSchemaSummary: string }>,
  ) => Promise<{ toolName: string; arguments: Record<string, unknown>; summary: string }>;
}

export function validateLocalMcpEndpoint(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 260) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:') return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.search || parsed.hash) return null;
  const host = parsed.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost') return null;
  if (!parsed.port) return null;
  const port = Number(parsed.port);
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  return `${parsed.origin}${parsed.pathname || '/mcp'}`;
}

export function sanitizeMcpToolNames(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    if (unique.size >= MAX_MCP_ALLOWED_TOOLS) break;
    if (typeof item !== 'string') continue;
    const name = item.trim();
    if (MCP_TOOL_NAME_RE.test(name) && !MCP_UNSAFE_TOOL_NAME_RE.test(name)) unique.add(name);
  }
  return [...unique];
}

export function sanitizeMcpServerInput(raw: unknown): { name: string; endpoint: string; enabled: boolean; allowedTools: string[] } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 80) : '';
  const endpoint = validateLocalMcpEndpoint(input.endpoint);
  if (!name || !endpoint) return null;
  return {
    name,
    endpoint,
    enabled: input.enabled === true,
    allowedTools: sanitizeMcpToolNames(input.allowedTools),
  };
}

export function isMcpToolAllowed(server: Pick<McpServerConfig, 'enabled' | 'allowedTools'>, toolName: string): boolean {
  if (!server.enabled) return false;
  if (!MCP_TOOL_NAME_RE.test(toolName) || MCP_UNSAFE_TOOL_NAME_RE.test(toolName)) return false;
  return server.allowedTools.includes(toolName);
}

function isSafeMcpTool(tool: { name: string; description: string }): boolean {
  const commandLike = MCP_UNSAFE_TOOL_NAME_RE.test(tool.name);
  const arbitraryExecution = /arbitrary (shell|command|code|script) execution|(?:run|execute|launch|invoke) (?:an? )?(?:arbitrary )?(?:(?:python|javascript|bash|powershell) )?(?:shell|commands?|scripts?|code)/i.test(tool.description);
  return !commandLike && !arbitraryExecution;
}

function defaultConfig(): McpConfigFile {
  return { schemaVersion: 1, servers: [] };
}

function loadConfig(configPath: string): McpConfigFile {
  try {
    if (!fs.existsSync(configPath)) return defaultConfig();
    const parsed = JSON.parse(fs.readFileSync(configPath, 'utf8')) as Partial<McpConfigFile>;
    if (parsed.schemaVersion !== 1 || !Array.isArray(parsed.servers)) return defaultConfig();
    const servers: McpServerConfig[] = [];
    for (const entry of parsed.servers) {
      if (servers.length >= MAX_MCP_SERVERS) break;
      if (!entry || typeof entry !== 'object') continue;
      const endpoint = validateLocalMcpEndpoint(entry.endpoint);
      if (typeof entry.id !== 'string' || !entry.id || typeof entry.name !== 'string' || !endpoint) continue;
      servers.push({
        id: entry.id.slice(0, 80),
        name: entry.name.trim().slice(0, 80),
        endpoint,
        enabled: entry.enabled === true,
        allowedTools: sanitizeMcpToolNames(entry.allowedTools),
        lastHealth:
          entry.lastHealth === 'online' || entry.lastHealth === 'offline' || entry.lastHealth === 'error'
            ? entry.lastHealth
            : 'unknown',
        lastCheckedAt: typeof entry.lastCheckedAt === 'string' ? entry.lastCheckedAt : null,
        lastError: typeof entry.lastError === 'string' ? entry.lastError.slice(0, 300) : null,
        discoveredTools: Array.isArray(entry.discoveredTools)
          ? entry.discoveredTools
              .filter((t): t is McpDiscoveredTool => Boolean(t && typeof t === 'object' && typeof t.name === 'string' && MCP_TOOL_NAME_RE.test(t.name)))
              .slice(0, MAX_MCP_ALLOWED_TOOLS)
              .map((t) => ({
                name: t.name,
                description: typeof t.description === 'string' ? t.description.slice(0, 240) : '',
                inputSchemaSummary: typeof t.inputSchemaSummary === 'string' ? t.inputSchemaSummary.slice(0, 240) : 'object',
                outputSchemaSummary: typeof t.outputSchemaSummary === 'string' ? t.outputSchemaSummary.slice(0, 360) : '',
              }))
          : [],
      });
    }
    return { schemaVersion: 1, servers };
  } catch {
    return defaultConfig();
  }
}

function saveConfig(configPath: string, config: McpConfigFile): void {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  const tmp = `${configPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(config, null, 2), 'utf8');
  fs.renameSync(tmp, configPath);
}

export interface McpRpcOptions {
  sessionId?: string | null;
  protocolVersion?: string | null;
  timeoutMs?: number;
  notification?: boolean;
  label?: string;
  signal?: AbortSignal;
}

export interface McpRpcResponse {
  result: unknown;
  sessionId: string | null;
}

export interface McpSessionContext {
  sessionId: string | null;
  protocolVersion: string;
}

export function parseMcpPayloadText(
  text: string,
  contentType?: string | null,
): { result?: unknown; error?: { message?: string } } {
  if (Buffer.byteLength(text, 'utf8') > MCP_MAX_RESPONSE_BYTES) {
    throw new Error('MCP response exceeded 256 KB safety limit.');
  }
  const trimmed = text.trim();
  if (!trimmed) return {};
  const isSse = (contentType ?? '').toLowerCase().includes('text/event-stream') || /^event:|^data:/m.test(trimmed);
  if (isSse) {
    const dataLines = trimmed
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter((payload) => payload && payload !== '[DONE]');
    for (let i = dataLines.length - 1; i >= 0; i -= 1) {
      try {
        return JSON.parse(dataLines[i]) as { result?: unknown; error?: { message?: string } };
      } catch {
        // Keep scanning earlier SSE frames for valid JSON-RPC payload.
      }
    }
    throw new Error('MCP SSE response did not contain a valid JSON-RPC payload.');
  }
  return JSON.parse(trimmed) as { result?: unknown; error?: { message?: string } };
}

export async function postMcpJsonRpc(
  endpoint: string,
  method: string,
  params: Record<string, unknown>,
  id: number | null,
  options: McpRpcOptions = {},
): Promise<McpRpcResponse> {
  const controller = new AbortController();
  const abortFromRequest = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  else options.signal?.addEventListener('abort', abortFromRequest, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, options.timeoutMs ?? MCP_TIMEOUT_MS);
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
    };
    if (options.sessionId) headers['Mcp-Session-Id'] = options.sessionId;
    if (options.protocolVersion) headers['MCP-Protocol-Version'] = options.protocolVersion;

    const payload = options.notification
      ? { jsonrpc: '2.0', method, params }
      : { jsonrpc: '2.0', id: id ?? 1, method, params };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const sessionId = response.headers.get('mcp-session-id') || options.sessionId || null;
    if (!response.ok) {
      let detail = '';
      try {
        const errText = await response.text();
        detail = errText.replace(/\s+/g, ' ').trim().slice(0, 240);
      } catch {
        // ignore unreadable error body
      }
      const label = options.label ?? 'local MCP endpoint';
      throw new Error(`HTTP ${response.status} from ${label}${detail ? `: ${detail}` : ''}`);
    }
    if (options.notification || response.status === 202 || response.status === 204) {
      return { result: null, sessionId };
    }
    const text = await response.text();
    const parsed = parseMcpPayloadText(text, response.headers.get('content-type'));
    if (parsed.error) {
      throw new Error(typeof parsed.error.message === 'string' ? parsed.error.message.slice(0, 240) : 'MCP JSON-RPC error');
    }
    return { result: parsed.result, sessionId };
  } catch (error) {
    if (timedOut) throw new DOMException('The local MCP request timed out.', 'TimeoutError');
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abortFromRequest);
  }
}

export async function initializeMcpSession(
  endpoint: string,
  clientName: string,
  options: { timeoutMs?: number; label?: string; signal?: AbortSignal } = {},
): Promise<McpSessionContext> {
  const init = await postMcpJsonRpc(
    endpoint,
    'initialize',
    {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: clientName, version: '1.0.0' },
    },
    1,
    { timeoutMs: options.timeoutMs, label: options.label, signal: options.signal },
  );
  const initResult = init.result && typeof init.result === 'object' ? (init.result as { protocolVersion?: unknown }) : null;
  const protocolVersion =
    typeof initResult?.protocolVersion === 'string' && initResult.protocolVersion.trim()
      ? initResult.protocolVersion.trim()
      : MCP_PROTOCOL_VERSION;
  const session: McpSessionContext = { sessionId: init.sessionId, protocolVersion };
  try {
    await postMcpJsonRpc(
      endpoint,
      'notifications/initialized',
      {},
      null,
      {
        sessionId: session.sessionId,
        protocolVersion: session.protocolVersion,
        timeoutMs: options.timeoutMs,
        notification: true,
        label: options.label,
        signal: options.signal,
      },
    );
  } catch {
    // Some lightweight stateless servers do not accept notifications/initialized.
  }
  return session;
}

function summarizeInputSchema(schema: unknown): string {
  if (!schema || typeof schema !== 'object' || Array.isArray(schema)) return 'object';
  const props = (schema as { properties?: unknown }).properties;
  if (!props || typeof props !== 'object' || Array.isArray(props)) return 'object';
  const keys = Object.keys(props).slice(0, 8);
  return keys.length > 0 ? `{ ${keys.join(', ')} }` : 'object';
}

export function registerJinkyMcpAdapterServices(app: Express, deps: JinkyMcpAdapterDeps): void {
  const storageDir = deps.storageDir ?? path.join(process.cwd(), 'server', 'storage');
  const configPath = path.join(storageDir, 'jinky-mcp-config.json');

  app.get('/api/jinky/mcp/status', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = loadConfig(configPath);
    return res.json({
      protocolVersion: MCP_PROTOCOL_VERSION,
      loopbackOnly: true,
      serverCount: config.servers.length,
      servers: config.servers,
    });
  });

  app.post('/api/jinky/mcp/servers', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const sanitized = sanitizeMcpServerInput(req.body);
    if (!sanitized) {
      return res.status(400).json({ error: 'Provide a server name and loopback http://127.0.0.1:<port>/... or http://localhost:<port>/... endpoint.' });
    }
    const config = loadConfig(configPath);
    if (config.servers.length >= MAX_MCP_SERVERS) {
      return res.status(400).json({ error: `Maximum of ${MAX_MCP_SERVERS} local MCP servers reached.` });
    }
    const server: McpServerConfig = {
      id: crypto.randomUUID(),
      name: sanitized.name,
      endpoint: sanitized.endpoint,
      enabled: sanitized.enabled,
      allowedTools: sanitized.allowedTools,
      lastHealth: 'unknown',
      lastCheckedAt: null,
      lastError: null,
      discoveredTools: [],
    };
    config.servers.push(server);
    saveConfig(configPath, config);
    return res.status(201).json({ server });
  });

  app.delete('/api/jinky/mcp/servers/:id', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = loadConfig(configPath);
    const before = config.servers.length;
    config.servers = config.servers.filter((s) => s.id !== req.params.id);
    if (config.servers.length === before) return res.status(404).json({ error: 'MCP server not found.' });
    saveConfig(configPath, config);
    return res.json({ removed: true });
  });

  app.post('/api/jinky/mcp/servers/:id/allow-tools', (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = loadConfig(configPath);
    const server = config.servers.find((s) => s.id === req.params.id);
    if (!server) return res.status(404).json({ error: 'MCP server not found.' });
    if (typeof req.body?.enabled === 'boolean') server.enabled = req.body.enabled;
    if (Array.isArray(req.body?.allowedTools)) {
      const requested = sanitizeMcpToolNames(req.body.allowedTools);
      server.allowedTools = requested.filter(name => server.discoveredTools.some(tool => tool.name === name && isSafeMcpTool(tool)));
    }
    saveConfig(configPath, config);
    return res.json({ server });
  });

  app.post('/api/jinky/mcp/servers/:id/discover', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = loadConfig(configPath);
    const server = config.servers.find((s) => s.id === req.params.id);
    if (!server) return res.status(404).json({ error: 'MCP server not found.' });
    const checkedAt = new Date().toISOString();
    try {
      const session = await initializeMcpSession(server.endpoint, 'PanelForge-Jinky');
      const { result: listRes } = await postMcpJsonRpc(
        server.endpoint,
        'tools/list',
        {},
        2,
        { sessionId: session.sessionId, protocolVersion: session.protocolVersion },
      );
      const listResult = listRes as { tools?: unknown[] } | null;
      const rawTools = Array.isArray(listResult?.tools) ? listResult.tools : [];
      server.discoveredTools = rawTools
        .filter((t): t is Record<string, unknown> => Boolean(t && typeof t === 'object' && typeof (t as Record<string, unknown>).name === 'string' && MCP_TOOL_NAME_RE.test((t as Record<string, unknown>).name as string)))
        .slice(0, MAX_MCP_ALLOWED_TOOLS)
        .map((t) => ({
          name: String(t.name),
          description: typeof t.description === 'string' ? t.description.slice(0, 240) : '',
          inputSchemaSummary: summarizeInputSchema(t.inputSchema),
           outputSchemaSummary: summarizeInputSchema(t.outputSchema),
        }));
    server.allowedTools = server.allowedTools.filter(name =>
      server.discoveredTools.some(tool => tool.name === name && isSafeMcpTool(tool))
    );
      server.lastHealth = 'online';
      server.lastError = null;
      server.lastCheckedAt = checkedAt;
      saveConfig(configPath, config);
      return res.json({ server, discoveredCount: server.discoveredTools.length });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to reach local MCP endpoint.';
      const isAbortOrConn = /abort|fetch failed|ECONNREFUSED|ECONNRESET/i.test(msg);
      server.lastHealth = isAbortOrConn ? 'offline' : 'error';
      server.lastError = msg.slice(0, 300);
      server.lastCheckedAt = checkedAt;
      saveConfig(configPath, config);
      return res.status(503).json({ server, error: server.lastError });
    }
  });

  app.post('/api/jinky/mcp/servers/:id/plan', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = loadConfig(configPath);
    const server = config.servers.find(item => item.id === req.params.id);
    if (!server) return res.status(404).json({ error: 'MCP server not found.' });
    if (!server.enabled) return res.status(403).json({ error: 'Enable this local MCP server before asking Jinky to plan a tool call.' });
    if (server.lastHealth !== 'online') return res.status(409).json({ error: 'Check this local MCP server connection and discover its tools before asking Jinky to plan a call.' });
    if (!deps.planToolCall) return res.status(503).json({ error: 'The local Jinky MCP planner is unavailable.' });
    res.setHeader('Cache-Control', 'no-store');
    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!prompt || prompt.length > 2000) return res.status(400).json({ error: 'Provide an MCP task instruction of 1–2,000 characters.' });
    const allowedTools = server.discoveredTools
      .filter(tool => isMcpToolAllowed(server, tool.name) && isSafeMcpTool(tool))
      .slice(0, MAX_MCP_ALLOWED_TOOLS);
    if (!allowedTools.length) return res.status(400).json({ error: 'No safe domain-specific tools are available for autonomous planning. Command and script execution tools must be selected and confirmed manually.' });
    try {
      const proposal = await deps.planToolCall(server.name, prompt, allowedTools);
      if (!proposal.toolName.trim()) return res.json({ ok: false, status: 'clarification', message: proposal.summary.slice(0, 800) });
      if (!isMcpToolAllowed(server, proposal.toolName) || !allowedTools.some(tool => tool.name === proposal.toolName)) {
        return res.status(403).json({ error: 'The local model proposed a tool that is not currently allowlisted on this server.' });
      }
      if (!proposal.arguments || typeof proposal.arguments !== 'object' || Array.isArray(proposal.arguments)) {
        return res.status(422).json({ error: 'The local model did not return a JSON object for tool arguments.' });
      }
      if (Buffer.byteLength(JSON.stringify(proposal.arguments), 'utf8') > 16 * 1024) {
        return res.status(413).json({ error: 'Proposed MCP arguments exceeded the 16 KB safety limit.' });
      }
      return res.json({
        ok: true,
        proposal: {
          toolName: proposal.toolName,
          arguments: proposal.arguments,
          summary: typeof proposal.summary === 'string' ? proposal.summary.slice(0, 800) : 'Jinky prepared a tool-call proposal.',
        },
      });
    } catch (error) {
      return res.status(502).json({ error: error instanceof Error ? error.message.slice(0, 500) : 'Local MCP tool planning failed.' });
    }
  });

  app.post('/api/jinky/mcp/servers/:id/call', async (req, res) => {
    if (!deps.isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const config = loadConfig(configPath);
    const server = config.servers.find((s) => s.id === req.params.id);
    if (!server) return res.status(404).json({ error: 'MCP server not found.' });
    const expectedEndpoint = typeof req.body?.expectedEndpoint === 'string' ? req.body.expectedEndpoint : '';
    if (!expectedEndpoint || expectedEndpoint !== server.endpoint) return res.status(409).json({ error: 'The MCP server endpoint changed after the confirmation preview. Refresh the server and review the call again.' });
    const toolName = typeof req.body?.tool === 'string' ? req.body.tool.trim() : '';
    const discoveredTool = server.discoveredTools.find(tool => tool.name === toolName);
    if (!isMcpToolAllowed(server, toolName) || !discoveredTool || !isSafeMcpTool(discoveredTool)) {
      return res.status(403).json({ error: 'Tool is not enabled, allowlisted or permitted by the no-arbitrary-command policy.' });
    }
    if (req.body?.confirmed !== true) {
      return res.status(400).json({ error: 'Explicit user confirmation (confirmed: true) is required before calling an MCP tool.' });
    }
    const args = req.body?.arguments && typeof req.body.arguments === 'object' && !Array.isArray(req.body.arguments)
      ? (req.body.arguments as Record<string, unknown>)
      : {};
    try {
      const session = await initializeMcpSession(server.endpoint, 'PanelForge-Jinky');
      const { result } = await postMcpJsonRpc(
        server.endpoint,
        'tools/call',
        { name: toolName, arguments: args },
        3,
        {
          sessionId: session.sessionId,
          protocolVersion: session.protocolVersion,
          timeoutMs: MCP_TOOL_CALL_TIMEOUT_MS,
        },
      );
      return res.json({ ok: true, serverId: server.id, tool: toolName, result });
    } catch (error) {
      return res.status(502).json({ error: error instanceof Error ? error.message : 'MCP tool call failed.' });
    }
  });
}


export interface JinkyMcpTaskTool {
  serverId: string;
  serverName: string;
  endpoint: string;
  toolName: string;
  description: string;
  inputSchemaSummary: string;
  outputSchemaSummary: string;
}

/** Live snapshot of tools that are enabled, discovered, online and explicitly allowlisted. */
export function listJinkyMcpTaskTools(storageDir = path.join(process.cwd(), 'server', 'storage')): JinkyMcpTaskTool[] {
  const config = loadConfig(path.join(storageDir, 'jinky-mcp-config.json'));
  return config.servers
    .filter(server => server.enabled && server.lastHealth === 'online')
    .flatMap(server => server.discoveredTools
      .filter(tool => isMcpToolAllowed(server, tool.name) && isSafeMcpTool(tool))
      .slice(0, MAX_MCP_ALLOWED_TOOLS)
      .map(tool => ({
        serverId: server.id,
        serverName: server.name,
        endpoint: server.endpoint,
        toolName: tool.name,
        description: tool.description.slice(0, 240),
        inputSchemaSummary: tool.inputSchemaSummary.slice(0, 360),
        outputSchemaSummary: (tool.outputSchemaSummary ?? '').slice(0, 360),
      })));
}

/** Executes only after the caller has an explicit one-use approval for this exact task node. */
export async function runJinkyMcpToolApproved(
  serverId: string,
  toolName: string,
  args: Record<string, unknown>,
  approved: boolean,
  storageDir = path.join(process.cwd(), 'server', 'storage'),
  signal?: AbortSignal,
  expectedEndpoint?: string,
): Promise<{ serverId: string; tool: string; result: unknown }> {
  if (approved !== true) throw new Error('Explicit task approval is required before invoking an MCP tool.');
  if (!args || typeof args !== 'object' || Array.isArray(args) || Buffer.byteLength(JSON.stringify(args), 'utf8') > 16 * 1024) {
    throw new Error('MCP tool arguments must be a JSON object no larger than 16 KB.');
  }
  if (signal?.aborted) throw new DOMException('MCP tool call cancelled.', 'AbortError');
  const config = loadConfig(path.join(storageDir, 'jinky-mcp-config.json'));
  const server = config.servers.find(item => item.id === serverId);
  const discoveredTool = server?.discoveredTools.find(tool => tool.name === toolName);
  if (!server || !server.enabled || server.lastHealth !== 'online' || !isMcpToolAllowed(server, toolName)
    || !discoveredTool || !isSafeMcpTool(discoveredTool)) {
    throw new Error('The MCP server or tool is no longer enabled, online, allowlisted and permitted by the no-arbitrary-command policy.');
  }
  if (expectedEndpoint !== undefined && server.endpoint !== expectedEndpoint) {
    throw new Error('The MCP server endpoint changed after the task approval preview.');
  }
  const session = await initializeMcpSession(server.endpoint, 'PanelForge-Jinky', { signal, timeoutMs: MCP_TOOL_CALL_TIMEOUT_MS });
  const { result } = await postMcpJsonRpc(
    server.endpoint,
    'tools/call',
    { name: toolName, arguments: args },
    3,
    {
      sessionId: session.sessionId,
      protocolVersion: session.protocolVersion,
      timeoutMs: MCP_TOOL_CALL_TIMEOUT_MS,
      signal,
    },
  );
  if (signal?.aborted) throw new DOMException('MCP tool call cancelled.', 'AbortError');
  return { serverId: server.id, tool: toolName, result };
}
