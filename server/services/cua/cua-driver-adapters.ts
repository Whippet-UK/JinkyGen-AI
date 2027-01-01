import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { CuaAccessibilityAdapter, CuaAccessibilitySnapshot } from './cua-accessibility.ts';
import type { CuaResolvedPoint, CuaMonitorDescriptor } from './cua-coordinate-normalizer.ts';
import type { CuaValidatedAction } from './cua-action-schema.ts';
import type { CuaInputExecutor } from './cua-input-executor.ts';
import { computeFrameSha256, type CuaFrameSnapshot } from './cua-screen-analysis.ts';
import type { CuaScreenCaptureAdapter } from './cua-screen-capture.ts';

const execFileAsync = promisify(execFile);
const MAX_CUA_OUTPUT = 4 * 1024 * 1024;

export interface CuaDriverRuntimeInfo {
  installed: boolean;
  running: boolean;
  autostart: boolean;
  executable: string | null;
  version: string | null;
  reason: string | null;
}

export async function resolveCuaDriverExecutable(): Promise<string | null> {
  if (process.platform === 'win32') {
    try {
      const result = await execFileAsync('where.exe', ['cua-driver'], { windowsHide: true, timeout: 8_000 });
      const found = String(result.stdout).split(/\r?\n/).map(value => value.trim()).find(Boolean);
      if (found) return found;
    } catch { /* Try known per-user install paths below. */ }
    const candidates = [
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'Cua', 'cua-driver', 'bin', 'cua-driver.exe') : '',
      process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Programs', 'cua-driver', 'cua-driver.exe') : '',
      process.env.USERPROFILE ? path.join(process.env.USERPROFILE, '.local', 'bin', 'cua-driver.exe') : '',
    ].filter(Boolean);
    try {
      const registry = await execFileAsync('reg.exe', ['query', 'HKCU\\Environment', '/v', 'Path'], { windowsHide: true, timeout: 5_000 });
      const line = String(registry.stdout).split(/\r?\n/).find(value => /\bPath\s+REG_/i.test(value));
      const rawPath = line?.replace(/^.*?\bPath\s+REG_\w+\s+/i, '') ?? '';
      for (const entry of rawPath.split(';').map(value => value.replace(/^"|"$/g, '').replace(/%([^%]+)%/g, (_match, key: string) => process.env[key] ?? '')).filter(Boolean)) {
        candidates.push(path.join(entry, 'cua-driver.exe'));
      }
    } catch { /* User PATH may not be stored in the registry. */ }
    for (const candidate of candidates) {
      try { await access(candidate); return candidate; }
      catch { /* Keep searching. */ }
    }
    return null;
  }
  try {
    const result = await execFileAsync('sh', ['-lc', 'command -v cua-driver'], { timeout: 5_000 });
    return String(result.stdout).trim().split(/\r?\n/)[0] || null;
  } catch {
    return null;
  }
}

async function runCli(executable: string, args: string[], options: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<string> {
  try {
    const result = await execFileAsync(executable, args, {
      windowsHide: true,
      timeout: options.timeoutMs ?? 20_000,
      maxBuffer: MAX_CUA_OUTPUT,
      signal: options.signal,
    });
    return String(result.stdout ?? '');
  } catch (error) {
    const err = error as { message?: string; stderr?: string | Buffer; stdout?: string | Buffer };
    const stderrText = String(err.stderr ?? '').trim();
    const stdoutText = String(err.stdout ?? '').trim();
    const detail = [stderrText, stdoutText].filter(Boolean).join(' | ').slice(0, 800);
    const baseMessage = err.message || 'Cua Driver CLI command failed.';
    throw new Error(detail ? `${baseMessage} — ${detail}` : baseMessage);
  }
}

function parseCliJson(raw: string): Record<string, unknown> {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('Cua Driver returned an empty response.');
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Cua Driver response was not structured JSON.');
  const value: unknown = JSON.parse(trimmed.slice(start, end + 1));
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Cua Driver returned an invalid JSON object.');
  return value as Record<string, unknown>;
}

function findValue(root: unknown, keys: readonly string[], depth = 0): unknown {
  if (depth > 8 || !root || typeof root !== 'object') return undefined;
  if (Array.isArray(root)) {
    for (const item of root) { const found = findValue(item, keys, depth + 1); if (found !== undefined) return found; }
    return undefined;
  }
  const record = root as Record<string, unknown>;
  for (const key of keys) if (record[key] !== undefined && record[key] !== null) return record[key];
  for (const value of Object.values(record)) { const found = findValue(value, keys, depth + 1); if (found !== undefined) return found; }
  return undefined;
}

function findNumber(root: unknown, keys: readonly string[]): number | null {
  const value = findValue(root, keys);
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function findString(root: unknown, keys: readonly string[]): string | null {
  const value = findValue(root, keys);
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export async function inspectCuaDriverRuntime(): Promise<CuaDriverRuntimeInfo> {
  const executable = await resolveCuaDriverExecutable();
  if (!executable) return { installed: false, running: false, autostart: false, executable: null, version: null, reason: 'Cua Driver executable not found.' };
  const [version, status, startup] = await Promise.all([
    runCli(executable, ['version'], { timeoutMs: 8_000 }).catch(() => ''),
    runCli(executable, ['status'], { timeoutMs: 8_000 }).catch(error => error instanceof Error ? error.message : ''),
    runCli(executable, ['autostart', 'status'], { timeoutMs: 8_000 }).catch(error => error instanceof Error ? error.message : ''),
  ]);
  const statusText = status.toLowerCase();
  const startupText = startup.toLowerCase();
  return {
    installed: true,
    running: /running|active|ready/.test(statusText) && !/not running|stopped|offline/.test(statusText),
    autostart: /registered|enabled/.test(startupText) && !/not registered|disabled/.test(startupText),
    executable,
    version: version.trim().slice(0, 120) || null,
    reason: null,
  };
}

export async function ensureCuaDriverDaemon(executable: string): Promise<void> {
  const isRunning = async () => {
    const output = await runCli(executable, ['status'], { timeoutMs: 8_000 }).catch(() => '');
    return /running|active|ready/i.test(output) && !/not running|stopped|offline/i.test(output);
  };
  if (await isRunning()) return;
  await runCli(executable, ['autostart', 'kick'], { timeoutMs: 20_000 }).catch(() => '');
  if (!(await isRunning())) {
    const child = spawn(executable, ['serve'], { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => undefined);
    child.unref();
  }
  for (let attempt = 0; attempt < 12; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 750));
    if (await isRunning()) return;
  }
  throw new Error('Cua Driver daemon did not report as running after its auto-start and service-start requests.');
}

async function callTool(executable: string, name: string, args: Record<string, unknown>, options: { signal?: AbortSignal; screenshotPath?: string; timeoutMs?: number } = {}): Promise<Record<string, unknown>> {
  const argv = ['call', name, JSON.stringify(args)];
  if (options.screenshotPath) argv.push('--screenshot-out-file', options.screenshotPath);
  return parseCliJson(await runCli(executable, argv, { signal: options.signal, timeoutMs: options.timeoutMs ?? 25_000 }));
}

/** Pixel coordinates are tied to one screenshot; keyboard/text input makes that binding stale. */
export function requiresFreshCaptureAfterAction(type: CuaValidatedAction['type']): boolean {
  return type === 'type' || type === 'press_key';
}

/** Attach a shared session label so one-shot `cua-driver call` commands keep capture_id alive across calls. */
export function buildCuaDriverSessionArgs(sessionId: string, args: Record<string, unknown>): Record<string, unknown> {
  return { ...args, session: sessionId };
}

export interface CuaDriverAdapters {
  capture: CuaScreenCaptureAdapter;
  input: CuaInputExecutor;
  accessibility: CuaAccessibilityAdapter;
  endSession?: () => Promise<void>;
}

export function createCuaDriverAdapters(executable: string): CuaDriverAdapters {
  const driverSessionId = `panelforge-${randomUUID()}`;
  const callSessionTool = (
    name: string,
    args: Record<string, unknown>,
    options: { signal?: AbortSignal; screenshotPath?: string; timeoutMs?: number } = {},
  ) => callTool(executable, name, buildCuaDriverSessionArgs(driverSessionId, args), options);
  let latestCaptureId: string | null = null;
  let latestCaptureSize = { width: 1920, height: 1080 };
  let activeTitle: string | null = null;
  let lastAccessibility: CuaAccessibilitySnapshot = { source: 'uia', activeWindowTitle: null, summaryText: '', elementCount: 0 };

  const capture: CuaScreenCaptureAdapter = {
    available: true,
    providerName: 'Cua Driver desktop capture',
    unavailableReason: null,
    async listMonitors(): Promise<CuaMonitorDescriptor[]> {
      const data = await callSessionTool('get_desktop_state', { metadata_only: 'display' });
      const monitors = findValue(data, ['monitors']);
      if (Array.isArray(monitors) && monitors.length) {
        return monitors.map((item, index) => {
          const entry = item as Record<string, unknown>;
          const nativeWidth = Number(entry.width ?? entry.logical_width ?? entry.pixel_width);
          const nativeHeight = Number(entry.height ?? entry.logical_height ?? entry.pixel_height);
          const safeWidth = Number.isFinite(nativeWidth) && nativeWidth > 0 ? nativeWidth : 1920;
          const safeHeight = Number.isFinite(nativeHeight) && nativeHeight > 0 ? nativeHeight : 1080;
          const imageScale = Math.min(1, 1280 / Math.max(safeWidth, safeHeight));
          return {
            id: String(entry.display_id ?? entry.id ?? (index === 0 ? 'primary' : `display-${index}`)),
            // Cua Driver's desktop screenshot is display-local, not virtual-desktop global coordinates.
            originX: 0,
            originY: 0,
            logicalWidth: Math.max(1, Math.round(safeWidth * imageScale)),
            logicalHeight: Math.max(1, Math.round(safeHeight * imageScale)),
            scaleFactor: 1,
            primary: entry.is_primary === true || index === 0,
          };
        });
      }
      const nativeWidth = findNumber(data, ['width', 'screen_width', 'display_width']) ?? latestCaptureSize.width;
      const nativeHeight = findNumber(data, ['height', 'screen_height', 'display_height']) ?? latestCaptureSize.height;
      const imageScale = Math.min(1, 1280 / Math.max(nativeWidth, nativeHeight));
      return [{ id: 'primary', originX: 0, originY: 0, logicalWidth: Math.max(1, Math.round(nativeWidth * imageScale)), logicalHeight: Math.max(1, Math.round(nativeHeight * imageScale)), scaleFactor: 1, primary: true }];
    },
    async captureFrame(monitorId: string, signal?: AbortSignal): Promise<CuaFrameSnapshot> {
      const folder = await mkdtemp(path.join(os.tmpdir(), 'panelforge-cua-'));
      const screenshotPath = path.join(folder, 'desktop.png');
      try {
        const args = monitorId === 'primary' ? {} : { display_id: monitorId };
        const [data, context] = await Promise.all([
          callSessionTool('get_desktop_state', { ...args, max_image_dimension: 1280 }, { signal, screenshotPath, timeoutMs: 30_000 }),
          callSessionTool('active_context', {}, { signal, timeoutMs: 10_000 }).catch(() => ({})),
        ]);
        const bytes = await readFile(screenshotPath);
        const sharpModule = await import('sharp');
        const metadata = await sharpModule.default(bytes).metadata();
        const width = metadata.width ?? findNumber(data, ['screenshot_width', 'width']) ?? 1920;
        const height = metadata.height ?? findNumber(data, ['screenshot_height', 'height']) ?? 1080;
        const captureId = findString(data, ['capture_id', 'captureId']);
        if (!captureId) throw new Error('Cua Driver screenshot did not include a capture_id; refusing to issue pixel actions without a fresh screenshot binding.');
        latestCaptureId = captureId;
        latestCaptureSize = { width, height };
        activeTitle = findString(context, ['window_title', 'title', 'active_window_title']);
        return {
          frameId: randomUUID(),
          monitorId,
          capturedAt: new Date().toISOString(),
          width,
          height,
          mimeType: 'image/png',
          bytes,
          sha256: computeFrameSha256(bytes),
          activeWindowTitle: activeTitle,
          captureId,
        };
      } finally {
        await rm(folder, { recursive: true, force: true }).catch(() => undefined);
      }
    },
  };

  const input: CuaInputExecutor = {
    available: true,
    dryRun: false,
    providerName: 'Cua Driver MCP action bridge',
    unavailableReason: null,
    async execute(action: CuaValidatedAction, point: CuaResolvedPoint | null, signal?: AbortSignal, toPoint?: CuaResolvedPoint | null) {
      if (signal?.aborted) throw new Error('Cua Driver action cancelled.');
      let tool = '';
      let args: Record<string, unknown> = {};
      const captureBinding = latestCaptureId ? { capture_id: latestCaptureId } : {};
      if (requiresFreshCaptureAfterAction(action.type)) latestCaptureId = null;
      switch (action.type) {
        case 'click':
        case 'double_click':
        case 'right_click': {
          if (!point || !latestCaptureId) throw new Error('A fresh Cua Driver screenshot is required before clicking.');
          tool = 'click';
          args = {
            x: Math.max(0, Math.min(latestCaptureSize.width - 1, point.logicalX)),
            y: Math.max(0, Math.min(latestCaptureSize.height - 1, point.logicalY)),
            scope: 'desktop',
            button: action.type === 'right_click' ? 'right' : 'left',
            ...(action.type === 'double_click' ? { count: 2 } : {}),
            ...captureBinding,
          };
          latestCaptureId = null;
          break;
        }
        case 'drag': {
          if (!point || !toPoint || !latestCaptureId) throw new Error('A fresh Cua Driver screenshot is required before dragging.');
          tool = 'drag';
          args = {
            from_x: Math.max(0, Math.min(latestCaptureSize.width - 1, point.logicalX)),
            from_y: Math.max(0, Math.min(latestCaptureSize.height - 1, point.logicalY)),
            to_x: Math.max(0, Math.min(latestCaptureSize.width - 1, toPoint.logicalX)),
            to_y: Math.max(0, Math.min(latestCaptureSize.height - 1, toPoint.logicalY)),
            scope: 'desktop',
            ...captureBinding,
          };
          latestCaptureId = null;
          break;
        }
        case 'type':
          tool = 'type_text';
          args = { text: action.text, scope: 'desktop' };
          break;
        case 'press_key': {
          tool = 'press_key';
          const keys = [...action.keys];
          const modifiers = keys.filter(key => /^(?:Ctrl|Control|Alt|Shift|Meta|Win|Cmd|Super)$/i.test(key))
            .map(key => ({ ctrl: 'ctrl', control: 'ctrl', alt: 'alt', shift: 'shift', meta: 'cmd', win: 'cmd', cmd: 'cmd', super: 'cmd' } as Record<string, string>)[key.toLowerCase()] ?? 'ctrl');
          const requestedKey = keys.find(value => !/^(?:Ctrl|Control|Alt|Shift|Meta|Win|Cmd|Super)$/i.test(value)) ?? 'Escape';
          const keyAliases: Record<string, string> = {
            Enter: 'return', Escape: 'escape', Tab: 'tab', Backspace: 'delete', Delete: 'delete',
            ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
            PageUp: 'pageup', PageDown: 'pagedown', Home: 'home', End: 'end', Space: 'space',
          };
          const key = keyAliases[requestedKey] ?? requestedKey.toLowerCase();
          args = { key, ...(modifiers.length ? { modifiers } : {}), scope: 'desktop' };
          break;
        }
        case 'scroll':
          if (!point || !latestCaptureId) throw new Error('A fresh Cua Driver screenshot is required before scrolling.');
          tool = 'scroll';
          args = {
            x: Math.max(0, Math.min(latestCaptureSize.width - 1, point.logicalX)),
            y: Math.max(0, Math.min(latestCaptureSize.height - 1, point.logicalY)),
            direction: Math.abs(action.deltaX) > Math.abs(action.deltaY) ? (action.deltaX >= 0 ? 'right' : 'left') : (action.deltaY >= 0 ? 'down' : 'up'),
            amount: Math.max(1, Math.min(50, Math.round(Math.max(Math.abs(action.deltaX), Math.abs(action.deltaY)) / 120) || 1)),
            scope: 'desktop',
            ...captureBinding,
          };
          latestCaptureId = null;
          break;
        case 'wait':
        case 'done':
        case 'fail':
          return { executed: false, dryRun: false, detail: `No desktop input needed for ${action.type}.` };
      }
      const result = await callSessionTool(tool, args, { signal, timeoutMs: 25_000 });
      const effect = findString(result, ['effect', 'status']) ?? 'accepted';
      const verified = findValue(result, ['verified']) === true;
      return { executed: true, dryRun: false, detail: `Cua Driver ${tool} returned effect=${effect}; accessibility read-back verified=${verified}.` };
    },
  };

  const accessibility: CuaAccessibilityAdapter = {
    available: true,
    providerName: 'Cua Driver Windows UI Automation',
    unavailableReason: null,
    async inspect(signal?: AbortSignal): Promise<CuaAccessibilitySnapshot> {
      const context = await callSessionTool('active_context', {}, { signal, timeoutMs: 10_000 }).catch(() => ({}));
      const title = findString(context, ['window_title', 'title', 'active_window_title']);
      const pid = findNumber(context, ['pid', 'process_id']);
      const windowId = findNumber(context, ['window_id', 'id']);
      if (!pid || !windowId) {
        lastAccessibility = { source: 'uia', activeWindowTitle: title, summaryText: '', elementCount: 0 };
        return lastAccessibility;
      }
      const state = await callSessionTool('get_window_state', {
        pid,
        window_id: windowId,
        include_screenshot: false,
        max_elements: 160,
        tree_format: 'markdown',
        timeout_ms: 3_000,
      }, { signal, timeoutMs: 10_000 }).catch(() => ({}));
      const summary = findString(state, ['tree_markdown', 'summary', 'text']) ?? '';
      const elements = findValue(state, ['elements']);
      const count = Array.isArray(elements) ? elements.length : Math.min(500, (summary.match(/^\s*[-*\[]/gm) ?? []).length);
      lastAccessibility = { source: 'uia', activeWindowTitle: title, summaryText: summary.slice(0, 1_200), elementCount: count };
      return lastAccessibility;
    },
  };

  const endSession = async (): Promise<void> => {
    await callTool(executable, 'end_session', { session: driverSessionId }, { timeoutMs: 8_000 }).catch(() => undefined);
  };

  return { capture, input, accessibility, endSession };
}
