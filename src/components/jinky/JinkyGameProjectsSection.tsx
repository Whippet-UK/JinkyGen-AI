import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  ExternalLink,
  FolderPlus,
  Loader2,
  Package,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { InfoTooltip } from '../help/InfoTooltip';

type RecipeId = 'couch_to_cartel_ue59' | 'cartel_life_3d' | 'blank_ue59_game';
type ClientConfig = 'Development' | 'Shipping';

interface GameProjectRecord {
  slug: string;
  name: string;
  recipeId: RecipeId | 'custom';
  uprojectPath: string;
  projectDir: string;
  hasSource: boolean;
  glbCount: number;
  packagedExePath: string | null;
  packagedExeSizeBytes: number;
  packagedAt: string | null;
  updatedAt: string | null;
  hasPbrTextures?: boolean;
  hasCartelMap?: boolean;
}

interface RecipeOption {
  id: RecipeId;
  label: string;
  description: string;
}

interface ProjectsResponse {
  activeProjectPath: string | null;
  unrealDir: string;
  runUatPath: string | null;
  runUatAvailable: boolean;
  recipes: RecipeOption[];
  projects: GameProjectRecord[];
  error?: string;
}

interface PackageExeResult {
  ok: boolean;
  exePath: string | null;
  exeSizeBytes: number;
  durationMs: number;
  exitCode: number | null;
  commandPreview: string;
  output: string;
  warnings?: string[];
  error: string | null;
}

interface InstallCppStepLog {
  step: string;
  ok: boolean;
  detail: string;
  durationMs: number;
}

interface LiveStatusPayload {
  active: boolean;
  kind: 'install_cpp' | 'package_exe' | 'build_pbr_map' | null;
  stage: string;
  elapsedMs: number;
  recentLines: string[];
  commandPreview: string | null;
}

interface ProjectLogEntry {
  id: string;
  timestamp: string;
  label: string;
  status: 'ok' | 'error' | 'info';
  durationMs?: number;
  summary: string;
  detail?: string;
}

async function fetchJsonWithDiagnostics<T>(
  url: string,
  options: RequestInit,
  timeoutMs: number,
  externalSignal?: AbortSignal,
): Promise<{ status: number; ok: boolean; durationMs: number; data: T | null; rawText: string }> {
  const controller = new AbortController();
  const t0 = Date.now();
  const timer = window.setTimeout(() => controller.abort(new Error(`Timed out after ${Math.round(timeoutMs / 1000)}s`)), timeoutMs);
  const onExternalAbort = () => controller.abort(new Error('Cancelled by user'));
  if (externalSignal) {
    if (externalSignal.aborted) onExternalAbort();
    else externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    const rawText = await response.text();
    let data: T | null = null;
    try {
      data = rawText ? (JSON.parse(rawText) as T) : null;
    } catch {
      data = null;
    }
    return { status: response.status, ok: response.ok, durationMs: Date.now() - t0, data, rawText };
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}

function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb >= 100 ? `${mb.toFixed(0)} MB` : `${mb.toFixed(1)} MB`;
}

function recipeBadge(recipeId: GameProjectRecord['recipeId']): string {
  if (recipeId === 'couch_to_cartel_ue59') return 'Couch to Cartel';
  if (recipeId === 'cartel_life_3d') return 'CartelLife 3D';
  if (recipeId === 'blank_ue59_game') return 'Blank Starter';
  return 'Custom';
}

export const JinkyGameProjectsSection: React.FC<{
  activeProjectPath: string | null;
  onActiveProjectChange: (uprojectPath: string | null, recipeId?: RecipeId | 'custom') => void;
  onActivity?: (message: string, detail?: string, tone?: 'normal' | 'error') => void;
}> = ({ activeProjectPath, onActiveProjectChange, onActivity }) => {
  const [projects, setProjects] = useState<GameProjectRecord[]>([]);
  const [recipes, setRecipes] = useState<RecipeOption[]>([]);
  const [runUatAvailable, setRunUatAvailable] = useState(false);
  const [runUatPath, setRunUatPath] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newRecipeId, setNewRecipeId] = useState<RecipeId>('blank_ue59_game');

  // Inline confirmations (no window.confirm/alert)
  const [pendingDeleteSlug, setPendingDeleteSlug] = useState<string | null>(null);
  const [pendingPackage, setPendingPackage] = useState<GameProjectRecord | null>(null);
  const [packageConfig, setPackageConfig] = useState<ClientConfig>('Development');

  // Docked live feed
  const [logOpen, setLogOpen] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [logs, setLogs] = useState<ProjectLogEntry[]>([]);
  const [liveStatus, setLiveStatus] = useState<LiveStatusPayload | null>(null);
  const [activeLabel, setActiveLabel] = useState<string | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);

  const pushLog = useCallback((entry: Omit<ProjectLogEntry, 'id' | 'timestamp'>, autoExpand = false) => {
    const now = new Date();
    const id = `${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`;
    setLogs((prev) => [
      {
        ...entry,
        id,
        timestamp: now.toLocaleTimeString(),
      },
      ...prev,
    ].slice(0, 60));
    if (autoExpand) {
      setExpandedIds((prev) => ({ ...prev, [id]: true }));
    }
  }, []);

  const refreshProjects = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/jinky/game-builder/projects', { cache: 'no-store' });
      const data = (await response.json()) as ProjectsResponse;
      if (!response.ok) throw new Error(data.error || 'Could not load game projects.');
      setProjects(Array.isArray(data.projects) ? data.projects : []);
      setRecipes(Array.isArray(data.recipes) ? data.recipes : []);
      setRunUatAvailable(Boolean(data.runUatAvailable));
      setRunUatPath(data.runUatPath ?? null);
      if (data.activeProjectPath && !activeProjectPath) {
        const match = data.projects.find((p) => p.uprojectPath === data.activeProjectPath);
        onActiveProjectChange(data.activeProjectPath, match?.recipeId);
      }
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Could not load projects.';
      pushLog({ label: 'Load projects failed', status: 'error', summary: msg });
      setLogOpen(true);
    } finally {
      setLoading(false);
    }
  }, [activeProjectPath, onActiveProjectChange, pushLog]);

  useEffect(() => {
    void refreshProjects();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Elapsed timer runs for EVERY active action (not just packaging)
  useEffect(() => {
    if (!busyKey) {
      setElapsedMs(0);
      setLiveStatus(null);
      setActiveLabel(null);
      return;
    }
    const start = Date.now();
    const id = window.setInterval(() => setElapsedMs(Date.now() - start), 250);
    return () => window.clearInterval(id);
  }, [busyKey]);

  // Poll real server progress & RunUAT/compiler output lines while cpp/package job runs
  useEffect(() => {
    if (!busyKey || (!busyKey.startsWith('pkg:') && !busyKey.startsWith('cpp:') && !busyKey.startsWith('pbr:'))) {
      return;
    }
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await fetch('/api/jinky/game-builder/projects/live-status', { cache: 'no-store' });
        if (!res.ok) return;
        const payload = (await res.json()) as LiveStatusPayload;
        if (!cancelled) setLiveStatus(payload);
      } catch {
        // Ignore transient poll errors; main fetch reports final error
      }
    };
    void poll();
    const id = window.setInterval(() => void poll(), 1200);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [busyKey]);

  const selectProject = async (proj: GameProjectRecord) => {
    setBusyKey(`sel:${proj.slug}`);
    try {
      const response = await fetch('/api/jinky/game-builder/projects/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uprojectPath: proj.uprojectPath }),
      });
      const data = (await response.json()) as { ok?: boolean; activeProjectPath?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not switch active project.');
      onActiveProjectChange(data.activeProjectPath ?? proj.uprojectPath, proj.recipeId);
      pushLog({
        label: `Active project: ${proj.name}`,
        status: 'ok',
        summary: proj.uprojectPath,
      });
      onActivity?.(`Switched game project to ${proj.name}`, proj.uprojectPath);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Switch failed.';
      pushLog({ label: 'Switch project failed', status: 'error', summary: msg });
      setLogOpen(true);
    } finally {
      setBusyKey(null);
    }
  };

  const createProject = async () => {
    if (!newName.trim()) return;
    setBusyKey('create');
    try {
      const response = await fetch('/api/jinky/game-builder/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName.trim(),
          ...(newSlug.trim() ? { slug: newSlug.trim() } : {}),
          recipeId: newRecipeId,
        }),
      });
      const data = (await response.json()) as { ok?: boolean; project?: GameProjectRecord; error?: string };
      if (!response.ok || !data.project) throw new Error(data.error || 'Could not create project.');
      setNewName('');
      setNewSlug('');
      setShowCreate(false);
      onActiveProjectChange(data.project.uprojectPath, data.project.recipeId);
      pushLog({
        label: `Created ${data.project.name}`,
        status: 'ok',
        summary: `Recipe: ${recipeBadge(data.project.recipeId)} · ${data.project.uprojectPath}`,
      });
      setLogOpen(true);
      onActivity?.(`Created game project: ${data.project.name}`, data.project.uprojectPath);
      await refreshProjects();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Could not create project.';
      pushLog({ label: 'Create project failed', status: 'error', summary: msg });
      setLogOpen(true);
    } finally {
      setBusyKey(null);
    }
  };

  const confirmDelete = async (proj: GameProjectRecord) => {
    setPendingDeleteSlug(null);
    setBusyKey(`del:${proj.slug}`);
    try {
      const response = await fetch(`/api/jinky/game-builder/projects/${encodeURIComponent(proj.slug)}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmed: true }),
      });
      const data = (await response.json()) as { ok?: boolean; deletedSlug?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not delete project.');
      pushLog({
        label: `Deleted ${proj.name}`,
        status: 'ok',
        summary: `Removed folder storage/jinky-projects/${proj.slug}`,
      });
      setLogOpen(true);
      onActivity?.(`Deleted game project: ${proj.name}`, proj.slug);
      if (activeProjectPath === proj.uprojectPath) {
        onActiveProjectChange(null);
      }
      await refreshProjects();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Delete failed.';
      pushLog({ label: `Delete failed: ${proj.name}`, status: 'error', summary: msg });
      setLogOpen(true);
    } finally {
      setBusyKey(null);
    }
  };

  const openInUnreal = async (proj: GameProjectRecord) => {
    setBusyKey(`ue:${proj.slug}`);
    try {
      const response = await fetch('/api/jinky/unreal/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectPath: proj.uprojectPath }),
      });
      const data = (await response.json()) as { message?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not launch UE 5.9 Editor.');
      pushLog({ label: `Opened ${proj.name} in UE 5.9`, status: 'ok', summary: data.message || proj.uprojectPath });
      onActivity?.(`Opened ${proj.name} in UE 5.9`, proj.uprojectPath);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Could not open UE 5.9 Editor.';
      pushLog({ label: 'Open UE 5.9 failed', status: 'error', summary: msg });
      setLogOpen(true);
    } finally {
      setBusyKey(null);
    }
  };

  const runPackageExe = async (proj: GameProjectRecord) => {
    setPendingPackage(null);
    setBusyKey(`pkg:${proj.slug}`);
    setActiveLabel(`Packaging ${proj.name}.exe (${packageConfig}, ${proj.hasSource ? 'C++ Visual Studio build' : 'Blueprint-only'})`);
    setLogOpen(true);
    const abortCtrl = new AbortController();
    activeAbortRef.current = abortCtrl;
    pushLog({
      label: `Packaging started: ${proj.name}.exe`,
      status: 'info',
      summary: `POST /api/jinky/game-builder/projects/package-exe · ${packageConfig} · ${proj.hasSource ? 'C++ build (-build)' : 'Blueprint-only (-skipbuildeditor)'}`,
      detail: `Target: ${proj.uprojectPath}\nWaiting for UE 5.9 RunUAT BuildCookRun output (live output streams in the active bar above)…`,
    });
    try {
      const res = await fetchJsonWithDiagnostics<PackageExeResult & { error?: string }>(
        '/api/jinky/game-builder/projects/package-exe',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            confirmed: true,
            uprojectPath: proj.uprojectPath,
            clientConfig: packageConfig,
          }),
        },
        2_760_000,
        abortCtrl.signal,
      );
      if (!res.data) {
        const hint = res.status === 404
          ? 'Route not found on local server — close and re-run C:\\JinkyGen AI\\Start-JinkyGen-AI.bat after syncing.'
          : 'Server returned non-JSON response.';
        pushLog({
          label: `Package failed: ${proj.name} (HTTP ${res.status})`,
          status: 'error',
          durationMs: res.durationMs,
          summary: hint,
          detail: `HTTP ${res.status}\n${res.rawText.slice(0, 1200)}`,
        }, true);
        return;
      }
      const data = res.data;
      const warnings = Array.isArray(data.warnings) ? data.warnings : [];
      const warnSuffix = warnings.length > 0 ? ` (${warnings.length} warning${warnings.length === 1 ? '' : 's'})` : '';
      pushLog({
        label: data.ok ? `Packaged ${proj.name}.exe${warnSuffix}` : `Package failed: ${proj.name} (HTTP ${res.status})`,
        status: data.ok ? 'ok' : 'error',
        durationMs: data.durationMs ?? res.durationMs,
        summary: data.ok
          ? data.exePath
            ? `Ready at ${data.exePath} (${formatBytes(data.exeSizeBytes)})${warnings.length > 0 ? ` — ${warnings.length} warning/cache notice(s) captured below.` : '. Click Play .exe to run outside Unreal!'}`
            : `BuildCookRun completed${warnSuffix}. Check archive folder for executable.`
          : data.error || 'RunUAT failed.',
        detail: [
          `HTTP: ${res.status} · Exit code: ${data.exitCode ?? 'none'} · Elapsed: ${((data.durationMs ?? res.durationMs) / 1000).toFixed(1)}s`,
          warnings.length > 0 ? `\nWarnings / Cache notices (${warnings.length}):\n${warnings.map((w) => `  - ${w}`).join('\n')}` : '',
          data.commandPreview ? `\nCommand:\n${data.commandPreview}` : '',
          data.output ? `\nRunUAT Output (tail):\n${data.output}` : '',
        ].filter(Boolean).join('\n'),
      }, !data.ok || warnings.length > 0);
      onActivity?.(
        data.ok ? `Packaged standalone .exe: ${proj.name}` : `Packaging failed: ${proj.name}`,
        data.exePath ?? data.error ?? undefined,
        data.ok ? 'normal' : 'error',
      );
      await refreshProjects();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Packaging failed.';
      pushLog({
        label: `Package failed: ${proj.name}`,
        status: 'error',
        summary: msg,
        detail: `Endpoint: POST /api/jinky/game-builder/projects/package-exe\nTarget: ${proj.uprojectPath}\nCheck the Start-JinkyGen-AI.bat console window for details.`,
      }, true);
    } finally {
      activeAbortRef.current = null;
      setBusyKey(null);
    }
  };

  const playPackagedExe = async (proj: GameProjectRecord) => {
    setBusyKey(`play:${proj.slug}`);
    try {
      const response = await fetch('/api/jinky/game-builder/projects/launch-exe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uprojectPath: proj.uprojectPath }),
      });
      const data = (await response.json()) as { exePath?: string; error?: string };
      if (!response.ok) throw new Error(data.error || 'Could not launch standalone .exe.');
      pushLog({
        label: `Launched ${proj.name}.exe`,
        status: 'ok',
        summary: `Running standalone outside Unreal Editor (${data.exePath}).`,
      });
      onActivity?.(`Launched standalone .exe: ${proj.name}`, data.exePath);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Could not launch .exe.';
      pushLog({ label: `Play .exe failed: ${proj.name}`, status: 'error', summary: msg });
      setLogOpen(true);
    } finally {
      setBusyKey(null);
    }
  };

  const installCppModule = async (proj: GameProjectRecord) => {
    setBusyKey(`cpp:${proj.slug}`);
    setActiveLabel(`Installing standalone C++ module for ${proj.name} (local file copy, ~0.2s — Jinky model NOT needed)`);
    setLogOpen(true);
    const abortCtrl = new AbortController();
    activeAbortRef.current = abortCtrl;
    pushLog({
      label: `Installing standalone C++ module: ${proj.name}`,
      status: 'info',
      summary: 'Sending POST /api/jinky/game-builder/projects/install-cpp (copies 12 C++/C# files into Source/ — no Jinky/LLM required)…',
      detail: `Target: ${proj.uprojectPath}\nTimeout: 20s`,
    });
    try {
      const res = await fetchJsonWithDiagnostics<{
        ok?: boolean;
        moduleName?: string;
        gamemodeRef?: string;
        templateDir?: string;
        filesWritten?: string[];
        uprojectUpdated?: boolean;
        durationMs?: number;
        steps?: InstallCppStepLog[];
        error?: string;
      }>(
        '/api/jinky/game-builder/projects/install-cpp',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmed: true, uprojectPath: proj.uprojectPath }),
        },
        20_000,
        abortCtrl.signal,
      );

      if (!res.data) {
        const hint = res.status === 404 || res.rawText.trim().startsWith('<!')
          ? 'Backend route missing or returning HTML — sync v1.6.423+ and restart C:\\JinkyGen AI\\Start-JinkyGen-AI.bat.'
          : 'Server returned an unreadable response.';
        pushLog({
          label: `Install C++ failed: ${proj.name} (HTTP ${res.status})`,
          status: 'error',
          durationMs: res.durationMs,
          summary: hint,
          detail: `Endpoint: POST /api/jinky/game-builder/projects/install-cpp\nHTTP Status: ${res.status}\nResponse preview:\n${res.rawText.slice(0, 800) || '(empty body)'}`,
        }, true);
        return;
      }

      const data = res.data;
      if (!res.ok || !data.ok) {
        pushLog({
          label: `Install C++ failed: ${proj.name} (HTTP ${res.status})`,
          status: 'error',
          durationMs: data.durationMs ?? res.durationMs,
          summary: data.error || `Server returned HTTP ${res.status}.`,
          detail: `Endpoint: POST /api/jinky/game-builder/projects/install-cpp\nTarget: ${proj.uprojectPath}\nRaw response:\n${res.rawText.slice(0, 1000)}`,
        }, true);
        return;
      }

      const stepLines = (data.steps ?? []).map((s) => `[${s.ok ? 'OK' : 'FAIL'} ${s.durationMs}ms] ${s.step} — ${s.detail}`);
      const fileLines = (data.filesWritten ?? []).map((f) => `  • ${f}`);
      pushLog({
        label: `Standalone C++ ready: ${proj.name}`,
        status: 'ok',
        durationMs: data.durationMs ?? res.durationMs,
        summary: `Installed ${data.filesWritten?.length ?? 12} files (${data.moduleName}) → ${data.gamemodeRef}. Next: close UE 5.9 and click Package .exe!`,
        detail: [
          `HTTP ${res.status} · Total: ${data.durationMs ?? res.durationMs}ms`,
          `Template dir: ${data.templateDir ?? '(unknown)'}`,
          `uproject Modules updated: ${data.uprojectUpdated ? 'yes (added)' : 'already present'}`,
          '',
          'Steps:',
          ...stepLines,
          '',
          'Files written:',
          ...fileLines,
        ].join('\n'),
      }, true);
      onActivity?.(`Installed standalone C++ module for ${proj.name}`, data.gamemodeRef);
      await refreshProjects();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Install failed.';
      pushLog({
        label: `Install C++ failed: ${proj.name}`,
        status: 'error',
        summary: `${msg} — check that Start-JinkyGen-AI.bat is running and synced to v1.6.424.`,
        detail: `Endpoint: POST /api/jinky/game-builder/projects/install-cpp\nTarget: ${proj.uprojectPath}\nHint: If this timed out, make sure you restarted Start-JinkyGen-AI.bat after syncing.`,
      }, true);
    } finally {
      activeAbortRef.current = null;
      setBusyKey(null);
    }
  };

  const installCartelLife = async (proj: GameProjectRecord) => {
    setBusyKey(`cpp:${proj.slug}`);
    setActiveLabel(`Installing CartelLife3D + auto-downloading CC0 1K PBR textures for ${proj.name}…`);
    setLogOpen(true);
    const abortCtrl = new AbortController();
    activeAbortRef.current = abortCtrl;
    pushLog({
      label: `Installing CartelLife3D: ${proj.name}`,
      status: 'info',
      summary: 'Sending POST /api/jinky/game-builder/projects/install-cartel-life (copies 16 C++/C# files, configures WASD/mouse axes & auto-downloads 6 CC0 1K PBR textures from ambientCG)…',
      detail: `Target: ${proj.uprojectPath}\nTimeout: 120s`,
    });
    try {
      const res = await fetchJsonWithDiagnostics<{
        ok?: boolean;
        moduleName?: string;
        gamemodeRef?: string;
        templateDir?: string;
        filesWritten?: string[];
        uprojectUpdated?: boolean;
        durationMs?: number;
        steps?: InstallCppStepLog[];
        pbr?: { ok: boolean; okCount: number; fallbackCount: number; pythonExe: string | null; output: string };
        hasCartelMap?: boolean;
        error?: string;
      }>(
        '/api/jinky/game-builder/projects/install-cartel-life',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmed: true, uprojectPath: proj.uprojectPath }),
        },
        120_000,
        abortCtrl.signal,
      );

      if (!res.data) {
        const hint = res.status === 404 || res.rawText.trim().startsWith('<!')
          ? 'Backend route missing or returning HTML — sync v1.6.429+ and restart C:\\JinkyGen AI\\Start-JinkyGen-AI.bat.'
          : 'Server returned an unreadable response.';
        pushLog({
          label: `Install CartelLife3D failed: ${proj.name} (HTTP ${res.status})`,
          status: 'error',
          durationMs: res.durationMs,
          summary: hint,
          detail: `Endpoint: POST /api/jinky/game-builder/projects/install-cartel-life\nHTTP Status: ${res.status}\nResponse preview:\n${res.rawText.slice(0, 800) || '(empty body)'}`,
        }, true);
        return;
      }

      const data = res.data;
      if (!res.ok || !data.ok) {
        pushLog({
          label: `Install CartelLife3D failed: ${proj.name} (HTTP ${res.status})`,
          status: 'error',
          durationMs: data.durationMs ?? res.durationMs,
          summary: data.error || `Server returned HTTP ${res.status}.`,
          detail: `Endpoint: POST /api/jinky/game-builder/projects/install-cartel-life\nTarget: ${proj.uprojectPath}\nRaw response:\n${res.rawText.slice(0, 1000)}`,
        }, true);
        return;
      }

      const stepLines = (data.steps ?? []).map((s) => `[${s.ok ? 'OK' : 'FAIL'} ${s.durationMs}ms] ${s.step} — ${s.detail}`);
      const fileLines = (data.filesWritten ?? []).map((f) => `  • ${f}`);
      const pbrText = data.pbr
        ? ` PBR: ${data.pbr.okCount}/6 realistic CC0 sets downloaded${data.pbr.fallbackCount > 0 ? ` (${data.pbr.fallbackCount} fallback)` : ''}.`
        : '';
      pushLog({
        label: `CartelLife3D ready: ${proj.name}`,
        status: 'ok',
        durationMs: data.durationMs ?? res.durationMs,
        summary: `Installed ${data.filesWritten?.length ?? 16} files (${data.moduleName}) → ${data.gamemodeRef}.${pbrText} Next: click Build PBR Map (once) or Package .exe!`,
        detail: [
          `HTTP ${res.status} · Total: ${data.durationMs ?? res.durationMs}ms`,
          `Template dir: ${data.templateDir ?? '(unknown)'}`,
          `uproject Modules updated: ${data.uprojectUpdated ? 'yes (added)' : 'already present'}`,
          data.pbr ? `PBR Python: ${data.pbr.pythonExe ?? '(none)'}` : '',
          '',
          'Steps:',
          ...stepLines,
          '',
          data.pbr?.output ? `PBR Fetch Log:\n${data.pbr.output}\n` : '',
          'Files written:',
          ...fileLines,
        ].filter(Boolean).join('\n'),
      }, true);
      onActivity?.(`Installed CartelLife3D module for ${proj.name}`, data.gamemodeRef);
      await refreshProjects();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Install failed.';
      pushLog({
        label: `Install CartelLife3D failed: ${proj.name}`,
        status: 'error',
        summary: `${msg} — check that Start-JinkyGen-AI.bat is running and synced to v1.6.429.`,
        detail: `Endpoint: POST /api/jinky/game-builder/projects/install-cartel-life\nTarget: ${proj.uprojectPath}`,
      }, true);
    } finally {
      activeAbortRef.current = null;
      setBusyKey(null);
    }
  };

  const buildPbrMap = async (proj: GameProjectRecord) => {
    setBusyKey(`pbr:${proj.slug}`);
    setActiveLabel(`Building photorealistic PBR map L_CartelBlock_Main for ${proj.name} (auto-downloads textures & builds Editor DLL if needed)…`);
    setLogOpen(true);
    const abortCtrl = new AbortController();
    activeAbortRef.current = abortCtrl;
    pushLog({
      label: `Building PBR map: ${proj.name}`,
      status: 'info',
      summary: 'Sending POST /api/jinky/game-builder/projects/build-cartel-life-map (fetches CC0 1K textures, compiles Editor DLL if missing/outdated & builds /Game/Maps/L_CartelBlock_Main via -ExecutePythonScript)…',
      detail: `Target: ${proj.uprojectPath}\nClose Unreal Editor before running this step.`,
    });
    try {
      const res = await fetchJsonWithDiagnostics<{
        ok?: boolean;
        mapPath?: string;
        mapExists?: boolean;
        editorBuilt?: boolean;
        logPath?: string | null;
        durationMs?: number;
        exitCode?: number | null;
        output?: string;
        warnings?: string[];
        pbr?: { okCount: number; fallbackCount: number; pythonExe: string | null };
        error?: string | null;
      }>(
        '/api/jinky/game-builder/projects/build-cartel-life-map',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmed: true, uprojectPath: proj.uprojectPath }),
        },
        600_000,
        abortCtrl.signal,
      );
      if (!res.data) {
        pushLog({
          label: `Build PBR Map failed: ${proj.name} (HTTP ${res.status})`,
          status: 'error',
          durationMs: res.durationMs,
          summary: res.status === 404 ? 'Route missing — sync v1.6.430+ and restart Start-JinkyGen-AI.bat.' : 'Unreadable response.',
          detail: res.rawText.slice(0, 1000),
        }, true);
        return;
      }
      const data = res.data;
      pushLog({
        label: data.ok ? `PBR Map ready: ${proj.name}` : `Build PBR Map failed: ${proj.name} (HTTP ${res.status})`,
        status: data.ok ? 'ok' : 'error',
        durationMs: data.durationMs ?? res.durationMs,
        summary: data.ok
          ? `Built ${data.mapPath}${data.editorBuilt ? ' (compiled Editor DLL first)' : ''} with ${data.pbr?.okCount ?? 0}/6 CC0 PBR sets and updated DefaultEngine.ini. Next: click Package .exe!`
          : data.error || 'Headless UE 5.9 map builder failed.',
        detail: [
          `HTTP ${res.status} · Exit code: ${data.exitCode ?? 'none'} · Map exists: ${data.mapExists ? 'yes' : 'no'} · Editor DLL built: ${data.editorBuilt ? 'yes' : 'no (cached or skipped)'}`,
          data.logPath ? `UE Log file: ${data.logPath}` : '',
          data.warnings && data.warnings.length > 0 ? `\nWarnings (${data.warnings.length}):\n${data.warnings.map((w) => `  - ${w}`).join('\n')}` : '',
          data.output ? `\nOutput (tail):\n${data.output}` : '',
        ].filter(Boolean).join('\n'),
      }, true);
      onActivity?.(data.ok ? `Built CartelLife3D PBR map for ${proj.name}` : `PBR map build failed: ${proj.name}`, data.mapPath ?? data.error ?? undefined, data.ok ? 'normal' : 'error');
      await refreshProjects();
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : 'Build PBR Map failed.';
      pushLog({ label: `Build PBR Map failed: ${proj.name}`, status: 'error', summary: msg }, true);
    } finally {
      activeAbortRef.current = null;
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
          <span>Create, switch, edit, delete, or package any UE 5.9 game into a standalone Windows <code>.exe</code>.</span>
          <InfoTooltip
            label="Game Projects & Standalone .exe"
            description="Every project lives cleanly in storage/jinky-projects/<slug>/. Packaging runs UE 5.9 RunUAT BuildCookRun so the resulting .exe launches directly outside Unreal Editor with much lower RAM/CPU usage. Blueprint-only projects skip C++ compilation automatically."
          />
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-emerald-500/45 bg-emerald-600/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-600/35 disabled:opacity-40"
          >
            <FolderPlus className="h-3 w-3" /> New Game
          </button>
          <button
            type="button"
            disabled={loading || busyKey !== null}
            onClick={() => void refreshProjects()}
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-1.5 py-0.5 text-[9px] text-slate-300 hover:bg-slate-800 disabled:opacity-40"
          >
            <RefreshCw className={`h-2.5 w-2.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {/* Create New Game form */}
      {showCreate && (
        <div className="space-y-1.5 rounded border border-emerald-500/40 bg-[#0D1210] p-2">
          <div className="grid gap-1.5 sm:grid-cols-3">
            <label className="space-y-0.5 text-[9px] text-slate-400">
              <span>Game Name</span>
              <input
                value={newName}
                maxLength={80}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Harbor Heist"
                className="w-full rounded border border-slate-700 bg-[#0A0D12] px-2 py-1 text-[10px] text-slate-100"
              />
            </label>
            <label className="space-y-0.5 text-[9px] text-slate-400">
              <span>Folder Slug (optional)</span>
              <input
                value={newSlug}
                maxLength={64}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="auto-from-name"
                className="w-full rounded border border-slate-700 bg-[#0A0D12] px-2 py-1 text-[10px] font-mono text-slate-100"
              />
            </label>
            <label className="space-y-0.5 text-[9px] text-slate-400">
              <span>Starter Template</span>
              <select
                value={newRecipeId}
                onChange={(e) => setNewRecipeId(e.target.value as RecipeId)}
                className="w-full rounded border border-slate-700 bg-[#0A0D12] px-2 py-1 text-[10px] text-slate-100"
              >
                {(recipes.length > 0
                  ? recipes
                  : [
                      { id: 'cartel_life_3d' as RecipeId, label: 'CartelLife3D (1st/3rd-Person · Fast PBR)', description: '' },
                      { id: 'couch_to_cartel_ue59' as RecipeId, label: 'Couch to Cartel (6 packs · 5 maps)', description: '' },
                      { id: 'blank_ue59_game' as RecipeId, label: 'Blank UE 5.9 Game (Starter Template)', description: '' },
                    ]
                ).map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    {rec.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!newName.trim() || busyKey !== null}
              onClick={() => void createProject()}
              className="rounded border border-emerald-500/50 bg-emerald-600/35 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-100 hover:bg-emerald-600/50 disabled:opacity-40"
            >
              Create Project
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Packager status line */}
      <div className="flex flex-wrap items-center gap-1.5 text-[9px]">
        <span
          className={`rounded border px-1.5 py-0.5 uppercase ${
            runUatAvailable
              ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-300'
              : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
          }`}
        >
          .exe Packager: {runUatAvailable ? 'RunUAT ready' : 'RunUAT not found locally'}
        </span>
        {!runUatAvailable && runUatPath && (
          <span className="truncate font-mono text-slate-500">Expected: {runUatPath}</span>
        )}
      </div>

      {/* Project list */}
      {projects.length === 0 ? (
        <p className="rounded border border-slate-800 bg-[#0D1016] px-2.5 py-2 text-[10px] text-slate-500">
          No UE 5.9 projects found yet. Click <strong>New Game</strong> above to start a blank game or a Couch to Cartel copy.
        </p>
      ) : (
        <div className="space-y-1.5">
          {projects.map((proj) => {
            const isActive = activeProjectPath === proj.uprojectPath;
            const isPackaging = busyKey === `pkg:${proj.slug}`;
            return (
              <div
                key={proj.uprojectPath}
                className={`rounded-md border p-2 ${
                  isActive ? 'border-violet-500/60 bg-violet-950/15' : 'border-slate-800 bg-[#0D1016]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-100">
                      <span className="truncate">{proj.name}</span>
                      <span className="rounded border border-slate-700 bg-slate-900 px-1 py-0 text-[8px] font-normal uppercase text-slate-300">
                        {recipeBadge(proj.recipeId)}
                      </span>
                      <span className={`rounded border px-1 py-0 text-[8px] font-normal ${proj.hasSource ? 'border-amber-500/45 bg-amber-950/30 text-amber-200' : 'border-slate-800 text-slate-400'}`}>
                        {proj.hasSource ? 'C++ Standalone' : 'Blueprint-only'}
                      </span>
                      {proj.glbCount > 0 && (
                        <span className="text-[9px] font-normal text-sky-300">{proj.glbCount} GLBs</span>
                      )}
                      {proj.hasPbrTextures && (
                        <span className="rounded border border-emerald-500/40 bg-emerald-950/30 px-1 py-0 text-[8px] font-normal text-emerald-200">
                          PBR Textures
                        </span>
                      )}
                      {proj.hasCartelMap && (
                        <span className="rounded border border-sky-500/40 bg-sky-950/30 px-1 py-0 text-[8px] font-normal text-sky-200">
                          PBR Map
                        </span>
                      )}
                      {isActive && (
                        <span className="text-[9px] font-semibold uppercase text-violet-300">Active</span>
                      )}
                    </div>
                    <p className="truncate font-mono text-[9px] text-slate-500">{proj.uprojectPath}</p>
                    {proj.packagedExePath ? (
                      <p className="truncate text-[9px] text-emerald-300">
                        Standalone .exe ready ({formatBytes(proj.packagedExeSizeBytes)})
                      </p>
                    ) : (
                      <p className="text-[9px] text-slate-500">Not packaged to .exe yet</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {!isActive && (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void selectProject(proj)}
                        className="rounded border border-violet-500/45 bg-violet-500/15 px-2 py-0.5 text-[9px] font-semibold text-violet-100 hover:bg-violet-500/30 disabled:opacity-40"
                      >
                        Switch
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => void openInUnreal(proj)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[9px] text-slate-200 hover:bg-slate-800 disabled:opacity-40"
                    >
                      <ExternalLink className="h-2.5 w-2.5" /> Edit in UE
                    </button>
                    {proj.recipeId === 'couch_to_cartel_ue59' && (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void installCppModule(proj)}
                        title="Install or update the standalone C++ game loop, clickable HUD, ? Help menu, Queued Jobs, Toast feedback, and FPS badge so the entire game runs outside Unreal Editor. Does not require Jinky or a loaded model."
                        className="inline-flex items-center gap-1 rounded border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[9px] font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-40"
                      >
                        <Cpu className="h-2.5 w-2.5" />{' '}
                        {busyKey === `cpp:${proj.slug}`
                          ? `Installing (${(elapsedMs / 1000).toFixed(1)}s)…`
                          : proj.hasSource
                            ? 'Update C++ Game'
                            : 'Install C++ Game'}
                      </button>
                    )}
                    {proj.recipeId === 'cartel_life_3d' && (
                      <>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void installCartelLife(proj)}
                          title="Install or update CartelLife3D (16 C++/C# files, WASD/mouse axes) AND automatically download 6 free CC0 1K PBR textures from ambientCG using UE 5.9's bundled Python. Zero manual downloads."
                          className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[9px] font-semibold text-emerald-100 hover:bg-emerald-500/30 disabled:opacity-40"
                        >
                          <Cpu className="h-2.5 w-2.5" />{' '}
                          {busyKey === `cpp:${proj.slug}`
                            ? `Installing (${(elapsedMs / 1000).toFixed(1)}s)…`
                            : proj.hasSource
                              ? 'Update CartelLife3D'
                              : 'Install CartelLife3D'}
                        </button>
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void buildPbrMap(proj)}
                          title="Automatically download CC0 1K PBR textures (if missing), import them as Color/Normal/Roughness materials, build /Game/Maps/L_CartelBlock_Main inside UE 5.9, and set it as the startup map. Close UE 5.9 first."
                          className="inline-flex items-center gap-1 rounded border border-teal-500/45 bg-teal-500/15 px-2 py-0.5 text-[9px] font-semibold text-teal-100 hover:bg-teal-500/30 disabled:opacity-40"
                        >
                          <Package className="h-2.5 w-2.5" />{' '}
                          {busyKey === `pbr:${proj.slug}`
                            ? `Building Map (${(elapsedMs / 1000).toFixed(0)}s)…`
                            : proj.hasCartelMap
                              ? 'Rebuild PBR Map'
                              : 'Build PBR Map'}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => setPendingPackage(proj)}
                      className="inline-flex items-center gap-1 rounded border border-sky-500/45 bg-sky-500/15 px-2 py-0.5 text-[9px] font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-40"
                    >
                      <Package className="h-2.5 w-2.5" /> {isPackaging ? `Packaging (${(elapsedMs / 1000).toFixed(0)}s)…` : 'Package .exe'}
                    </button>
                    {proj.packagedExePath && (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => void playPackagedExe(proj)}
                        className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-600/25 px-2 py-0.5 text-[9px] font-semibold text-emerald-100 hover:bg-emerald-600/40 disabled:opacity-40"
                      >
                        <Play className="h-2.5 w-2.5" /> Play .exe
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => setPendingDeleteSlug(proj.slug)}
                      aria-label={`Delete ${proj.name}`}
                      className="inline-flex items-center gap-0.5 rounded border border-rose-500/35 px-1.5 py-0.5 text-[9px] text-rose-300 hover:bg-rose-500/20 disabled:opacity-40"
                    >
                      <Trash2 className="h-2.5 w-2.5" /> Delete
                    </button>
                  </div>
                </div>

                {/* Inline delete confirmation */}
                {pendingDeleteSlug === proj.slug && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-rose-500/50 bg-rose-950/35 px-2 py-1 text-[10px] text-rose-100">
                    <span>
                      Permanently delete <strong>{proj.name}</strong> (<code>storage/jinky-projects/{proj.slug}</code>)? This cannot be undone.
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void confirmDelete(proj)}
                        className="rounded border border-rose-500/60 bg-rose-600/40 px-2 py-0.5 font-semibold text-white hover:bg-rose-600/60"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteSlug(null)}
                        className="rounded border border-slate-700 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Inline package .exe confirmation */}
                {pendingPackage?.uprojectPath === proj.uprojectPath && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded border border-sky-500/50 bg-sky-950/30 px-2 py-1.5 text-[10px] text-sky-100">
                    <span>
                      Package <strong>{proj.name}</strong> to a standalone Windows <code>.exe</code> using <code>RunUAT BuildCookRun</code>? Close UE 5.9 first. Takes a few minutes the first time.
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        aria-label="Build configuration"
                        value={packageConfig}
                        onChange={(e) => setPackageConfig(e.target.value as ClientConfig)}
                        className="rounded border border-slate-700 bg-[#0A0D12] px-1.5 py-0.5 text-[9px] text-slate-100"
                      >
                        <option value="Development">Development (faster)</option>
                        <option value="Shipping">Shipping (smallest/fastest)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void runPackageExe(proj)}
                        className="rounded border border-emerald-500/50 bg-emerald-600/35 px-2 py-0.5 font-semibold text-emerald-100 hover:bg-emerald-600/50"
                      >
                        Start Packaging
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingPackage(null)}
                        className="rounded border border-slate-700 px-2 py-0.5 text-slate-300 hover:bg-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Docked live activity & packaging log */}
      <div className="rounded border border-slate-800 bg-[#080A0F]">
        <div className="flex items-center justify-between border-b border-slate-800/80 px-2 py-1 text-[9px] uppercase tracking-wide text-slate-400">
          <button
            type="button"
            onClick={() => setLogOpen((o) => !o)}
            className="inline-flex items-center gap-1 font-semibold hover:text-slate-200"
          >
            {logOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
            Project &amp; Packaging Log ({logs.length})
            {busyKey && (
              <span className="ml-1 inline-flex items-center gap-1 text-sky-300 normal-case">
                <Loader2 className="h-2.5 w-2.5 animate-spin" /> {(elapsedMs / 1000).toFixed(1)}s
              </span>
            )}
          </button>
          <button
            type="button"
            disabled={logs.length === 0}
            onClick={() => setLogs([])}
            className="inline-flex items-center gap-0.5 text-slate-500 hover:text-slate-300 disabled:opacity-40"
          >
            <Trash2 className="h-2.5 w-2.5" /> Clear
          </button>
        </div>

        {/* Live active run bar with real server stage, elapsed clock, streaming lines, and Cancel */}
        {busyKey && logOpen && (
          <div className="border-b border-sky-500/35 bg-sky-950/30 px-2 py-1.5 text-[10px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 font-semibold text-sky-200">
                <Loader2 className="h-3 w-3 animate-spin" />
                <span>{liveStatus?.active ? liveStatus.stage : activeLabel || 'Working…'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9px] text-sky-300">
                  {((liveStatus?.active ? liveStatus.elapsedMs : elapsedMs) / 1000).toFixed(1)}s elapsed
                </span>
                {activeAbortRef.current && (
                  <button
                    type="button"
                    onClick={() => activeAbortRef.current?.abort()}
                    className="rounded border border-rose-500/45 bg-rose-950/40 px-1.5 py-0.5 text-[9px] font-semibold text-rose-200 hover:bg-rose-900/50"
                  >
                    Cancel Wait
                  </button>
                )}
              </div>
            </div>
            {liveStatus?.recentLines && liveStatus.recentLines.length > 0 && (
              <pre className="mt-1 max-h-28 overflow-auto rounded bg-[#05070A] p-1.5 font-mono text-[9px] text-emerald-200 whitespace-pre-wrap">
                {liveStatus.recentLines.slice(-12).join('\n')}
              </pre>
            )}
          </div>
        )}

        {logOpen && (
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-800/70">
            {logs.length === 0 ? (
              <p className="px-2 py-1.5 text-[10px] text-slate-500">No project or packaging actions yet.</p>
            ) : (
              logs.map((entry) => (
                <div key={entry.id} className="px-2 py-1.5 text-[10px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`font-semibold ${
                        entry.status === 'ok'
                          ? 'text-emerald-300'
                          : entry.status === 'error'
                            ? 'text-rose-300'
                            : 'text-sky-300'
                      }`}
                    >
                      [{entry.status.toUpperCase()}] {entry.label}
                    </span>
                    <span className="font-mono text-[9px] text-slate-500">
                      {entry.durationMs !== undefined ? `${(entry.durationMs / 1000).toFixed(2)}s · ` : ''}
                      {entry.timestamp}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-300">{entry.summary}</p>
                  {entry.detail && (
                    <div className="mt-1">
                      <button
                        type="button"
                        onClick={() => setExpandedIds((prev) => ({ ...prev, [entry.id]: !prev[entry.id] }))}
                        className="text-[9px] text-slate-500 underline hover:text-slate-300"
                      >
                        {expandedIds[entry.id] ? 'Hide details' : 'Show details'}
                      </button>
                      {expandedIds[entry.id] && (
                        <pre className="mt-1 max-h-48 overflow-auto rounded bg-[#05070A] p-1.5 font-mono text-[9px] text-slate-300 whitespace-pre-wrap">
                          {entry.detail}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
