/**
 * Generic UE 5.9 Multi-Project Manager & Standalone Windows `.exe` Packager.
 *
 * Works for Couch to Cartel AND every future game project created in JinkyGen AI:
 * - Lists, creates (Blank starter or Couch to Cartel template), switches, and safely deletes
 *   UE 5.9 projects inside `storage/jinky-projects/`.
 * - Packages any UE 5.9 project into a standalone Windows `.exe` via UE's real
 *   `RunUAT.bat BuildCookRun` (Blueprint-only projects skip `-build` so no C++ compiler is needed).
 * - Launches the packaged `.exe` directly outside Unreal Editor (far lower RAM/CPU than PIE).
 *
 * Security & trust boundaries:
 * - Strict `realpath` + `path.relative` containment inside `projectsBaseDir` for delete/create/launch.
 * - Zero shell execution for binaries (`shell: false`); Windows `.bat`/`.cmd` runners use
 *   `cmd.exe /d /s /c` with `windowsVerbatimArguments: true` and strict metacharacter rejection
 *   (required on modern Node.js to avoid `spawn EINVAL` for CVE-2024-27980).
 * - Explicit `confirmed: true` required for delete & package-exe operations.
 * - Truthful status only: real filesystem checks, real RunUAT exit codes & durations.
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { DEFAULT_UNREAL_DIR, validateUnrealProjectPath } from './jinky-unreal-mcp.ts';
import { resolveBlenderExecutablePath } from './jinky-blender-presets.ts';

export type GameProjectRecipeId = 'couch_to_cartel_ue59' | 'cartel_life_3d' | 'blank_ue59_game';
export type PackageClientConfig = 'Development' | 'Shipping';

export interface GameProjectRecord {
  slug: string;
  name: string;
  recipeId: GameProjectRecipeId | 'custom';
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

export interface CreateGameProjectInput {
  name: string;
  slug?: string;
  recipeId: GameProjectRecipeId;
}

export interface PackageExeResult {
  ok: boolean;
  uprojectPath: string;
  archiveDir: string;
  exePath: string | null;
  exeSizeBytes: number;
  hasSource: boolean;
  clientConfig: PackageClientConfig;
  durationMs: number;
  exitCode: number | null;
  commandPreview: string;
  output: string;
  warnings: string[];
  error: string | null;
}

const RESERVED_WIN_NAMES = new Set(['con', 'prn', 'aux', 'nul', 'com1', 'com2', 'com3', 'com4', 'lpt1', 'lpt2']);
const IGNORED_EXE_RE = /(crashreportclient|ueprereqsetup|vc_redist|uninstall|unrealeditor)/i;
const WINDOWS_ABS_RE = /^[a-zA-Z]:[\\/]/;
const WINDOWS_BATCH_RE = /\.(bat|cmd)$/i;
const WINDOWS_CMD_UNSAFE_RE = /[\r\n\0"&|<>^%!]/;
export const PACKAGE_EXE_TIMEOUT_MS = 2_700_000; // 45 minutes (handles first-time 4K Fab texture cooks)

export interface LiveGameBuilderStatus {
  active: boolean;
  kind: 'install_cpp' | 'package_exe' | 'build_pbr_map' | null;
  projectPath: string | null;
  stage: string;
  startedAt: string | null;
  elapsedMs: number;
  recentLines: string[];
  commandPreview: string | null;
}

let activeLiveJob: {
  kind: 'install_cpp' | 'package_exe' | 'build_pbr_map';
  projectPath: string;
  stage: string;
  startedAtMs: number;
  startedAt: string;
  recentLines: string[];
  commandPreview: string | null;
} | null = null;

function beginLiveJob(
  kind: 'install_cpp' | 'package_exe' | 'build_pbr_map',
  projectPath: string,
  stage: string,
  commandPreview: string | null = null,
): void {
  activeLiveJob = {
    kind,
    projectPath,
    stage,
    startedAtMs: Date.now(),
    startedAt: new Date().toISOString(),
    recentLines: [],
    commandPreview,
  };
}

function updateLiveJob(stage: string, line?: string): void {
  if (!activeLiveJob) return;
  activeLiveJob.stage = stage;
  if (line) {
    const clean = line.trim();
    if (clean) {
      activeLiveJob.recentLines.push(clean.slice(0, 260));
      if (activeLiveJob.recentLines.length > 40) {
        activeLiveJob.recentLines.splice(0, activeLiveJob.recentLines.length - 40);
      }
    }
  }
}

function endLiveJob(): void {
  activeLiveJob = null;
}

export function getLiveGameBuilderStatus(): LiveGameBuilderStatus {
  if (!activeLiveJob) {
    return {
      active: false,
      kind: null,
      projectPath: null,
      stage: 'Idle',
      startedAt: null,
      elapsedMs: 0,
      recentLines: [],
      commandPreview: null,
    };
  }
  return {
    active: true,
    kind: activeLiveJob.kind,
    projectPath: activeLiveJob.projectPath,
    stage: activeLiveJob.stage,
    startedAt: activeLiveJob.startedAt,
    elapsedMs: Date.now() - activeLiveJob.startedAtMs,
    recentLines: [...activeLiveJob.recentLines],
    commandPreview: activeLiveJob.commandPreview,
  };
}

export function sanitizeGameProjectSlug(raw: string): string | null {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 64);
  if (!cleaned) return null;
  if (RESERVED_WIN_NAMES.has(cleaned)) return null;
  if (cleaned.includes('..') || cleaned.includes('/') || cleaned.includes('\\')) return null;
  return cleaned;
}

export function sanitizeGameProjectDisplayName(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\r\n\t]+/g, ' ').slice(0, 80);
  return cleaned.length >= 2 ? cleaned : null;
}

export function sanitizeRecipeId(raw: unknown): GameProjectRecipeId | null {
  if (raw === 'couch_to_cartel_ue59' || raw === 'cartel_life_3d' || raw === 'blank_ue59_game') return raw;
  return null;
}

export function toPascalProjectName(nameOrSlug: string): string {
  const parts = nameOrSlug
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const joined = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
  const safe = joined.replace(/[^a-zA-Z0-9]/g, '').slice(0, 40);
  if (!safe) return 'MyGame';
  return /^[0-9]/.test(safe) ? `Game${safe}` : safe;
}

export function resolveUnrealRootFromDirOrExe(installDirOrExe: string): string | null {
  const trimmed = installDirOrExe.trim();
  if (!trimmed) return null;
  const isWin = WINDOWS_ABS_RE.test(trimmed) || trimmed.includes('\\');
  if (isWin) {
    let clean = trimmed.replace(/[\\/]+$/, '');
    clean = clean.replace(/[\\/]Engine[\\/]Binaries[\\/]Win64[\\/]UnrealEditor\.exe$/i, '');
    return clean || null;
  }
  if (!path.isAbsolute(trimmed)) return null;
  let clean = trimmed.replace(/\/+$/, '');
  clean = clean.replace(/\/Engine\/Binaries\/Linux\/UnrealEditor$/i, '');
  return clean || null;
}

export function resolveRunUatPath(installDirOrExe: string): string | null {
  const root = resolveUnrealRootFromDirOrExe(installDirOrExe || DEFAULT_UNREAL_DIR);
  if (!root) return null;
  const isWin = WINDOWS_ABS_RE.test(root) || root.includes('\\');
  if (isWin) {
    return `${root}\\Engine\\Build\\BatchFiles\\RunUAT.bat`;
  }
  return path.join(root, 'Engine', 'Build', 'BatchFiles', 'RunUAT.sh');
}

export function buildPackageExeArgs(opts: {
  uprojectPath: string;
  archiveDir: string;
  hasSource: boolean;
  clientConfig: PackageClientConfig;
  platform?: 'Win64' | 'Linux';
}): string[] {
  const platform = opts.platform ?? 'Win64';
  const args = [
    'BuildCookRun',
    `-project=${opts.uprojectPath}`,
    '-noP4',
    `-platform=${platform}`,
    `-clientconfig=${opts.clientConfig}`,
    '-cook',
    '-allmaps',
    '-stage',
    '-pak',
    '-archive',
    `-archivedirectory=${opts.archiveDir}`,
    '-utf8output',
    '-unattended',
  ];
  if (opts.hasSource) {
    args.push('-build');
  } else {
    // Blueprint-only projects use Epic's prebuilt game binary — zero Visual Studio C++ required.
    args.push('-skipbuildeditor', '-nocompileeditor');
  }
  return args;
}

async function readTextAutoBomWithInfo(filePath: string): Promise<{ text: string; hadUtf16Bom: boolean }> {
  const buf = await fs.readFile(filePath);
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return { text: buf.subarray(2).toString('utf16le').replace(/^\uFEFF/, ''), hadUtf16Bom: true };
  }
  if (buf.length >= 2 && buf[0] === 0xfe && buf[1] === 0xff) {
    const bodyLen = buf.length - 2 - ((buf.length - 2) % 2);
    const swapped = Buffer.allocUnsafe(bodyLen);
    for (let i = 0; i < bodyLen; i += 2) {
      swapped[i] = buf[i + 3];
      swapped[i + 1] = buf[i + 2];
    }
    return { text: swapped.toString('utf16le').replace(/^\uFEFF/, ''), hadUtf16Bom: true };
  }
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return { text: buf.subarray(3).toString('utf8').replace(/^\uFEFF/, ''), hadUtf16Bom: false };
  }
  return { text: buf.toString('utf8').replace(/^\uFEFF/, ''), hadUtf16Bom: false };
}

async function readTextAutoBom(filePath: string): Promise<string> {
  return (await readTextAutoBomWithInfo(filePath)).text;
}

async function statIfExists(targetPath: string): Promise<{ isFile: boolean; isDir: boolean; sizeBytes: number; mtimeIso: string | null }> {
  try {
    const st = await fs.stat(targetPath);
    return {
      isFile: st.isFile(),
      isDir: st.isDirectory(),
      sizeBytes: st.size,
      mtimeIso: st.mtime.toISOString(),
    };
  } catch {
    return { isFile: false, isDir: false, sizeBytes: 0, mtimeIso: null };
  }
}

async function assertDirectChildInBase(baseDir: string, childSlug: string): Promise<string> {
  const safeSlug = sanitizeGameProjectSlug(childSlug);
  if (!safeSlug) throw new Error('Invalid project folder name.');
  const baseAbs = path.resolve(baseDir);
  const candidateAbs = path.resolve(baseAbs, safeSlug);
  const rel = path.relative(baseAbs, candidateAbs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(path.sep)) {
    throw new Error('Project path escapes storage/jinky-projects/.');
  }
  // If base and candidate already exist on disk, verify realpath does not escape via symlinks.
  try {
    const realBase = await fs.realpath(baseAbs);
    const realCandidate = await fs.realpath(candidateAbs);
    const realRel = path.relative(realBase, realCandidate);
    if (!realRel || realRel.startsWith('..') || path.isAbsolute(realRel) || realRel.includes(path.sep)) {
      throw new Error('Project symlink resolves outside storage/jinky-projects/.');
    }
    return realCandidate;
  } catch (err) {
    if (err instanceof Error && err.message.includes('outside')) throw err;
    return candidateAbs;
  }
}

async function countGlbs(projectDir: string): Promise<number> {
  const modelsDir = path.join(projectDir, 'Content', 'Models');
  try {
    const entries = await fs.readdir(modelsDir, { withFileTypes: true });
    return entries.filter((e) => e.isFile() && e.name.toLowerCase().endsWith('.glb')).length;
  } catch {
    return 0;
  }
}

export async function findPackagedExe(
  projectDir: string,
  preferredName?: string,
): Promise<{ exePath: string | null; sizeBytes: number; mtimeIso: string | null }> {
  const candidateDirs = [
    path.join(projectDir, 'Build', 'Win64', 'Windows'),
    path.join(projectDir, 'Build', 'Win64'),
    path.join(projectDir, 'Build', 'Windows'),
    path.join(projectDir, 'Build', 'Win64', 'WindowsNoEditor'),
  ];
  const matches: Array<{ exePath: string; sizeBytes: number; mtimeIso: string | null; score: number }> = [];
  for (const dir of candidateDirs) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.exe')) continue;
        if (IGNORED_EXE_RE.test(entry.name)) continue;
        const full = path.join(dir, entry.name);
        const st = await statIfExists(full);
        if (!st.isFile) continue;
        const lower = entry.name.toLowerCase();
        const pref = preferredName ? `${preferredName.toLowerCase()}.exe` : '';
        const score = pref && lower === pref ? 3 : dir.endsWith('Windows') ? 2 : 1;
        matches.push({ exePath: full, sizeBytes: st.sizeBytes, mtimeIso: st.mtimeIso, score });
      }
    } catch {
      // Directory does not exist yet
    }
  }
  if (matches.length === 0) return { exePath: null, sizeBytes: 0, mtimeIso: null };
  matches.sort((a, b) => b.score - a.score || b.sizeBytes - a.sizeBytes);
  return { exePath: matches[0].exePath, sizeBytes: matches[0].sizeBytes, mtimeIso: matches[0].mtimeIso };
}

export async function listGameProjects(
  projectsBaseDir: string,
  extraProjectPath?: string | null,
): Promise<GameProjectRecord[]> {
  const results: GameProjectRecord[] = [];
  const seen = new Set<string>();

  const inspectProjectDir = async (projectDir: string, uprojectPath: string) => {
    const key = path.resolve(uprojectPath).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);

    const slug = path.basename(projectDir);
    const baseName = path.basename(uprojectPath, path.extname(uprojectPath));
    let displayName = baseName;
    let recipeId: GameProjectRecord['recipeId'] = /couchtocartel|couch-to-cartel/i.test(slug + baseName)
      ? 'couch_to_cartel_ue59'
      : /cartellife|cartel-life/i.test(slug + baseName)
        ? 'cartel_life_3d'
        : 'custom';
    let updatedAt = (await statIfExists(uprojectPath)).mtimeIso;

    try {
      const metaPath = path.join(projectDir, 'Config', 'PanelForge', 'project_meta.json');
      const meta = JSON.parse(await readTextAutoBom(metaPath)) as {
        name?: unknown;
        recipeId?: unknown;
        updatedAt?: unknown;
        createdAt?: unknown;
      };
      if (typeof meta.name === 'string' && meta.name.trim()) displayName = meta.name.trim();
      const parsedRecipe = sanitizeRecipeId(meta.recipeId);
      if (parsedRecipe) recipeId = parsedRecipe;
      if (typeof meta.updatedAt === 'string') updatedAt = meta.updatedAt;
      else if (typeof meta.createdAt === 'string') updatedAt = meta.createdAt;
    } catch {
      // Optional metadata file
    }

    const hasSource = (await statIfExists(path.join(projectDir, 'Source'))).isDir;
    const glbCount = await countGlbs(projectDir);
    const exeInfo = await findPackagedExe(projectDir, baseName);
    const hasPbrTextures = (await statIfExists(path.join(projectDir, 'Content', 'CartelLife', 'Textures', 'manifest.json'))).isFile;
    const hasCartelMap = (await statIfExists(path.join(projectDir, 'Content', 'Maps', 'L_CartelBlock_Main.umap'))).isFile;

    results.push({
      slug,
      name: displayName,
      recipeId,
      uprojectPath,
      projectDir,
      hasSource,
      glbCount,
      packagedExePath: exeInfo.exePath,
      packagedExeSizeBytes: exeInfo.sizeBytes,
      packagedAt: exeInfo.mtimeIso,
      updatedAt,
      hasPbrTextures,
      hasCartelMap,
    });
  };

  try {
    const entries = await fs.readdir(projectsBaseDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const dirPath = path.join(projectsBaseDir, entry.name);
      try {
        const inner = await fs.readdir(dirPath, { withFileTypes: true });
        const up = inner.find((i) => i.isFile() && i.name.toLowerCase().endsWith('.uproject'));
        if (up) {
          await inspectProjectDir(dirPath, path.join(dirPath, up.name));
        }
      } catch {
        // Skip unreadable subdirectory
      }
    }
  } catch {
    // Base directory may not exist yet
  }

  const extra = validateUnrealProjectPath(extraProjectPath);
  if (extra && (await statIfExists(extra)).isFile) {
    await inspectProjectDir(path.dirname(extra), extra);
  }

  results.sort((a, b) => a.name.localeCompare(b.name));
  return results;
}

export async function createGameProject(
  projectsBaseDir: string,
  input: CreateGameProjectInput,
): Promise<GameProjectRecord> {
  const displayName = sanitizeGameProjectDisplayName(input.name);
  if (!displayName) throw new Error('Enter a project name (at least 2 characters).');
  const slug = sanitizeGameProjectSlug(input.slug || displayName);
  if (!slug) throw new Error('Enter a valid project folder slug (letters, numbers, hyphens).');
  const recipeId = sanitizeRecipeId(input.recipeId);
  if (!recipeId) throw new Error('Choose a valid build recipe (cartel_life_3d, couch_to_cartel_ue59, or blank_ue59_game).');

  await fs.mkdir(projectsBaseDir, { recursive: true });
  const projectDir = await assertDirectChildInBase(projectsBaseDir, slug);
  const existing = await statIfExists(projectDir);
  if (existing.isDir || existing.isFile) {
    throw new Error(`A project folder named "${slug}" already exists. Choose a different name or open it from the project list.`);
  }

  const pascalName = toPascalProjectName(slug);
  const uprojectPath = path.join(projectDir, `${pascalName}.uproject`);
  const now = new Date().toISOString();

  await fs.mkdir(path.join(projectDir, 'Content', 'Maps'), { recursive: true });
  await fs.mkdir(path.join(projectDir, 'Content', 'Models'), { recursive: true });
  await fs.mkdir(path.join(projectDir, 'Config', 'PanelForge'), { recursive: true });

  const uprojectPayload = {
    FileVersion: 3,
    EngineAssociation: '5.9',
    Category: '',
    Description:
      recipeId === 'couch_to_cartel_ue59'
        ? `${displayName} — generated from JinkyGen AI Couch to Cartel template.`
        : recipeId === 'cartel_life_3d'
          ? `${displayName} — CartelLife3D playable 1st/3rd-person UE 5.9 game with zero-bake realistic PBR.`
          : `${displayName} — blank Unreal Engine 5.9 project created by JinkyGen AI Game Builder.`,
    Plugins: [
      { Name: 'ModelContextProtocol', Enabled: true },
      { Name: 'PythonScriptPlugin', Enabled: true },
      { Name: 'EditorScriptingUtilities', Enabled: true },
    ],
  };

  const defaultEngineIni = [
    '[/Script/EngineSettings.GameMapsSettings]',
    recipeId === 'couch_to_cartel_ue59'
      ? 'EditorStartupMap=/Game/Maps/L_Stage1_Couch.L_Stage1_Couch'
      : 'EditorStartupMap=/Engine/Maps/Templates/Template_Default.Template_Default',
    recipeId === 'couch_to_cartel_ue59'
      ? 'GameDefaultMap=/Game/Maps/L_Stage1_Couch.L_Stage1_Couch'
      : 'GameDefaultMap=/Engine/Maps/Templates/Template_Default.Template_Default',
    '',
  ].join('\n');

  const defaultInputIni = [
    '[/Script/Engine.InputSettings]',
    'DefaultTouchInterface=None',
    '',
  ].join('\n');

  const meta = {
    schemaVersion: 1,
    name: displayName,
    slug,
    recipeId,
    createdAt: now,
    updatedAt: now,
  };

  await Promise.all([
    fs.writeFile(uprojectPath, JSON.stringify(uprojectPayload, null, 2), 'utf8'),
    fs.writeFile(path.join(projectDir, 'Config', 'DefaultEngine.ini'), defaultEngineIni, 'utf8'),
    fs.writeFile(path.join(projectDir, 'Config', 'DefaultInput.ini'), defaultInputIni, 'utf8'),
    fs.writeFile(path.join(projectDir, 'Config', 'PanelForge', 'project_meta.json'), JSON.stringify(meta, null, 2), 'utf8'),
  ]);

  return {
    slug,
    name: displayName,
    recipeId,
    uprojectPath,
    projectDir,
    hasSource: false,
    glbCount: 0,
    packagedExePath: null,
    packagedExeSizeBytes: 0,
    packagedAt: null,
    updatedAt: now,
  };
}

export async function deleteGameProject(
  projectsBaseDir: string,
  slug: string,
  confirmed: boolean,
): Promise<{ deletedSlug: string; deletedPath: string }> {
  if (!confirmed) {
    throw new Error('Explicit confirmation (confirmed: true) is required before deleting a project.');
  }
  const safeSlug = sanitizeGameProjectSlug(slug);
  if (!safeSlug) throw new Error('Invalid project folder name.');

  const targetDir = await assertDirectChildInBase(projectsBaseDir, safeSlug);
  const st = await statIfExists(targetDir);
  if (!st.isDir) {
    throw new Error(`Project "${safeSlug}" was not found inside storage/jinky-projects/.`);
  }

  await fs.rm(targetDir, { recursive: true, force: false });
  return { deletedSlug: safeSlug, deletedPath: targetDir };
}

export interface RunUatSpawnSpec {
  command: string;
  args: string[];
  windowsVerbatimArguments: boolean;
}

function quoteWindowsCmdToken(token: string, forceQuote: boolean = false): string {
  if (WINDOWS_CMD_UNSAFE_RE.test(token)) {
    throw new Error('Unsafe character detected in Unreal packaging command argument.');
  }
  if (token.length === 0) return '""';
  if (forceQuote || /[\s\t()=]/.test(token)) {
    return `"${token}"`;
  }
  return token;
}

/**
 * Builds a spawn specification for `RunUAT.bat` / `RunUAT.sh`.
 * On Windows, Node.js refuses to spawn `.bat`/`.cmd` directly with `shell: false`
 * (throwing `spawn EINVAL`). Invoking `cmd.exe /d /s /c "<quoted>"` with
 * `windowsVerbatimArguments: true` avoids `EINVAL` and preserves spaces in paths
 * like `D:\Epic Games\UE_5.9\...` without enabling Node's `shell: true` warning.
 */
export function buildRunUatSpawnSpec(
  runUatPath: string,
  args: string[],
  platform: NodeJS.Platform = process.platform,
  comSpec: string = process.env.ComSpec || 'cmd.exe',
): RunUatSpawnSpec {
  const isWinBatch = platform === 'win32' && WINDOWS_BATCH_RE.test(runUatPath);
  if (isWinBatch) {
    const quotedExe = quoteWindowsCmdToken(runUatPath, true);
    const quotedArgs = args.map((arg) => quoteWindowsCmdToken(arg, false));
    const innerCommand = [quotedExe, ...quotedArgs].join(' ');
    return {
      command: comSpec || 'cmd.exe',
      args: ['/d', '/s', '/c', `"${innerCommand}"`],
      windowsVerbatimArguments: true,
    };
  }
  return {
    command: runUatPath,
    args,
    windowsVerbatimArguments: false,
  };
}

export async function runUatPackageExe(
  runUatPath: string,
  args: string[],
  timeoutMs: number = PACKAGE_EXE_TIMEOUT_MS,
): Promise<{ exitCode: number; output: string }> {
  const spec = buildRunUatSpawnSpec(runUatPath, args);
  return await new Promise((resolve, reject) => {
    const chunks: string[] = [];
    let settled = false;
    const child = spawn(spec.command, spec.args, {
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      windowsVerbatimArguments: spec.windowsVerbatimArguments,
    });
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      reject(new Error(`UE 5.9 packaging timed out after ${Math.round(timeoutMs / 60000)} minutes.`));
    }, timeoutMs);

    const pushChunk = (buf: Buffer) => {
      const text = buf.toString('utf8');
      chunks.push(text);
      if (chunks.length > 160) chunks.splice(0, chunks.length - 120);
      for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const nextStage =
          /compiling|building|clang|cl\.exe|action \[/i.test(line)
            ? 'Compiling C++ with Visual Studio'
            : /cooking|cooked|savepackage/i.test(line)
              ? 'Cooking maps & assets'
              : /staging|stage/i.test(line)
                ? 'Staging build files'
                : /unrealpak|\.pak|packing/i.test(line)
                  ? 'Creating .pak archive'
                  : /archiving|archive/i.test(line)
                    ? 'Archiving standalone .exe'
                    : activeLiveJob?.stage || 'Running RunUAT BuildCookRun';
        updateLiveJob(nextStage, line);
      }
    };
    child.stdout.on('data', pushChunk);
    child.stderr.on('data', pushChunk);
    child.once('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.once('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ exitCode: code ?? 1, output: chunks.join('').slice(-8000) });
    });
  });
}

export function extractPackageWarnings(output: string): string[] {
  const seen = new Set<string>();
  const hits: string[] = [];
  for (const raw of output.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/(?:\bwarning\b|\bLogDerivedDataCache\b|\bLogShaderCompilers\b|cache error|failed to load.*cache|is newer than latest preferred|bind 0\.0\.0\.0:\d+ failed)/i.test(line)) {
      const clipped = line.slice(0, 260);
      if (!seen.has(clipped)) {
        seen.add(clipped);
        hits.push(clipped);
        if (hits.length >= 30) break;
      }
    }
  }
  return hits;
}

export function diagnosePackageFailure(exitCode: number | null, output: string): string {
  const base = `RunUAT exited with code ${exitCode ?? 'unknown'}.`;
  if (/Could not find NetFxSDK install dir|SwarmInterface/i.test(output)) {
    return `${base} Missing .NET Framework SDK (required by UE Editor's SwarmInterface). Open Visual Studio Installer → Modify → Individual components, check ".NET Framework 4.8 SDK" (or "4.8.1 SDK"), click Modify, then retry.`;
  }
  if (/No valid Visual C\+\+ toolchain|Could not find.*MSVC|cl\.exe.*not found/i.test(output)) {
    return `${base} Missing Visual C++ build tools. Open Visual Studio Installer → Modify, check "Game development with C++" (with MSVC v143/v144 x64 build tools), click Modify, then retry.`;
  }
  if (/Windows SDK.*not installed|Unable to find.*Windows SDK|WindowsSdkDir/i.test(output)) {
    return `${base} Missing Windows 10/11 SDK. Open Visual Studio Installer → Modify → Individual components, check the latest "Windows 11 SDK" (or "Windows 10 SDK"), click Modify, then retry.`;
  }
  if (/being used by another process|cannot open output file|LNK1104|LNK1168/i.test(output)) {
    return `${base} A file is locked by another program. Close Unreal Editor and any running copy of the game .exe, then retry.`;
  }
  const compilerErr = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /(error\s+(?:C|LNK|CS|MSB)\d{4}|Result:\s*Failed\s*\([^)]+\))/i.test(line));
  if (compilerErr) {
    return `${base} ${compilerErr.slice(0, 220)}`;
  }
  return `${base} See details below.`;
}

export async function packageProjectToExe(opts: {
  uprojectPath: string;
  unrealDir: string;
  clientConfig?: PackageClientConfig;
  runUat?: (exe: string, args: string[]) => Promise<{ exitCode: number; output: string }>;
}): Promise<PackageExeResult> {
  const started = Date.now();
  const safeUproject = validateUnrealProjectPath(opts.uprojectPath);
  if (!safeUproject) {
    throw new Error('Select a valid .uproject file before packaging.');
  }
  const projectStat = await statIfExists(safeUproject);
  if (!projectStat.isFile) {
    throw new Error(`Project file not found: ${safeUproject}`);
  }

  const projectDir = path.dirname(safeUproject);
  const projectName = path.basename(safeUproject, path.extname(safeUproject));
  const hasSource = (await statIfExists(path.join(projectDir, 'Source'))).isDir;
  const archiveDir = path.join(projectDir, 'Build', 'Win64');
  const clientConfig: PackageClientConfig = opts.clientConfig === 'Shipping' ? 'Shipping' : 'Development';
  const runUatPath = resolveRunUatPath(opts.unrealDir || DEFAULT_UNREAL_DIR);

  const args = buildPackageExeArgs({
    uprojectPath: safeUproject,
    archiveDir,
    hasSource,
    clientConfig,
    platform: 'Win64',
  });
  const commandPreview = `${runUatPath ?? 'RunUAT.bat'} ${args.join(' ')}`;

  if (!runUatPath) {
    return {
      ok: false,
      uprojectPath: safeUproject,
      archiveDir,
      exePath: null,
      exeSizeBytes: 0,
      hasSource,
      clientConfig,
      durationMs: Date.now() - started,
      exitCode: null,
      commandPreview,
      output: '',
      warnings: [],
      error: 'Could not determine UE 5.9 RunUAT.bat path. Check UE 5.9 Install Folder in Game Builder settings.',
    };
  }

  const runUatStat = await statIfExists(runUatPath);
  if (!opts.runUat && !runUatStat.isFile) {
    return {
      ok: false,
      uprojectPath: safeUproject,
      archiveDir,
      exePath: null,
      exeSizeBytes: 0,
      hasSource,
      clientConfig,
      durationMs: Date.now() - started,
      exitCode: null,
      commandPreview,
      output: '',
      warnings: [],
      error: `RunUAT.bat not found at ${runUatPath}. Verify your UE 5.9 install folder in Game Builder settings.`,
    };
  }

  await fs.mkdir(archiveDir, { recursive: true });
  const runner = opts.runUat ?? ((exe, a) => runUatPackageExe(exe, a));
  beginLiveJob('package_exe', safeUproject, hasSource ? 'Starting C++ compile & package (RunUAT)…' : 'Starting Blueprint cook & package (RunUAT)…', commandPreview);

  try {
    const res = await runner(runUatPath, args);
    const exeInfo = await findPackagedExe(projectDir, projectName);
    const ok = res.exitCode === 0;
    const warnings = extractPackageWarnings(res.output);
    return {
      ok,
      uprojectPath: safeUproject,
      archiveDir,
      exePath: exeInfo.exePath,
      exeSizeBytes: exeInfo.sizeBytes,
      hasSource,
      clientConfig,
      durationMs: Date.now() - started,
      exitCode: res.exitCode,
      commandPreview,
      output: res.output,
      warnings,
      error: ok ? null : diagnosePackageFailure(res.exitCode, res.output),
    };
  } catch (err) {
    const recentOutput = activeLiveJob?.recentLines.join('\n') || '';
    return {
      ok: false,
      uprojectPath: safeUproject,
      archiveDir,
      exePath: null,
      exeSizeBytes: 0,
      hasSource,
      clientConfig,
      durationMs: Date.now() - started,
      exitCode: null,
      commandPreview,
      output: recentOutput,
      warnings: extractPackageWarnings(recentOutput),
      error: err instanceof Error ? err.message : 'Packaging failed.',
    };
  } finally {
    endLiveJob();
  }
}

export async function launchPackagedExe(
  uprojectPath: string,
  projectsBaseDir: string,
  spawnFn?: (exePath: string, cwd: string) => Promise<void>,
): Promise<{ exePath: string; launched: true }> {
  const safeUproject = validateUnrealProjectPath(uprojectPath);
  if (!safeUproject) throw new Error('Select a valid .uproject first.');
  const projectDir = path.dirname(safeUproject);
  const projectName = path.basename(safeUproject, path.extname(safeUproject));
  const exeInfo = await findPackagedExe(projectDir, projectName);
  if (!exeInfo.exePath) {
    throw new Error(`No packaged .exe found for ${projectName}. Click "Package .exe" first.`);
  }

  // Ensure the executable stays inside the project's own Build folder.
  const relToProject = path.relative(path.resolve(projectDir), path.resolve(exeInfo.exePath));
  if (!relToProject || relToProject.startsWith('..') || path.isAbsolute(relToProject)) {
    throw new Error('Packaged executable path is outside the project directory.');
  }

  // Note: projectsBaseDir passed explicitly for future auditing; project dir checked above.
  void projectsBaseDir;

  if (spawnFn) {
    await spawnFn(exeInfo.exePath, path.dirname(exeInfo.exePath));
    return { exePath: exeInfo.exePath, launched: true };
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const child = spawn(exeInfo.exePath!, [], {
      cwd: path.dirname(exeInfo.exePath!),
      detached: true,
      stdio: 'ignore',
      windowsHide: false,
      shell: false,
    });
    child.once('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
    child.once('spawn', () => {
      if (settled) return;
      settled = true;
      child.unref();
      resolve();
    });
  });
  return { exePath: exeInfo.exePath, launched: true };
}

export interface InstallCppStepLog {
  step: string;
  ok: boolean;
  detail: string;
  durationMs: number;
}

export interface InstallCppModuleResult {
  ok: true;
  moduleName: string;
  gamemodeRef: string;
  filesWritten: string[];
  projectDir: string;
  uprojectPath: string;
  templateDir: string;
  uprojectUpdated: boolean;
  durationMs: number;
  steps: InstallCppStepLog[];
}

const CPP_TEMPLATE_MAP: ReadonlyArray<[string, string]> = [
  ['Module.Target.cs', 'Source/{M}.Target.cs'],
  ['ModuleEditor.Target.cs', 'Source/{M}Editor.Target.cs'],
  ['Module.Build.cs', 'Source/{M}/{M}.Build.cs'],
  ['Module.h', 'Source/{M}/{M}.h'],
  ['Module.cpp', 'Source/{M}/{M}.cpp'],
  ['C2CTypes.h', 'Source/{M}/C2CTypes.h'],
  ['C2CGameMode.h', 'Source/{M}/C2CGameMode.h'],
  ['C2CGameMode.cpp', 'Source/{M}/C2CGameMode.cpp'],
  ['C2CGameSubsystem.h', 'Source/{M}/C2CGameSubsystem.h'],
  ['C2CGameSubsystem.cpp', 'Source/{M}/C2CGameSubsystem.cpp'],
  ['SC2CHudWidget.h', 'Source/{M}/SC2CHudWidget.h'],
  ['SC2CHudWidget.cpp', 'Source/{M}/SC2CHudWidget.cpp'],
];

function upsertIniKeysSimple(iniText: string, sectionHeader: string, targets: Record<string, string>): string {
  const newline = iniText.includes('\r\n') ? '\r\n' : '\n';
  const lines = iniText ? iniText.split(/\r?\n/) : [];
  let sectionIdx = lines.findIndex((l) => l.trim().toLowerCase() === sectionHeader.toLowerCase());

  if (sectionIdx === -1) {
    if (lines.length > 0 && lines[lines.length - 1].trim() !== '') lines.push('');
    lines.push(sectionHeader);
    for (const [k, v] of Object.entries(targets)) lines.push(`${k}=${v}`);
    return `${lines.join(newline)}${newline}`;
  }

  let endIdx = lines.length;
  for (let i = sectionIdx + 1; i < lines.length; i += 1) {
    const t = lines[i].trim();
    if (t.startsWith('[') && t.endsWith(']')) {
      endIdx = i;
      break;
    }
  }

  const found = new Set<string>();
  for (let i = sectionIdx + 1; i < endIdx; i += 1) {
    const t = lines[i].trim();
    if (!t.includes('=') || t.startsWith(';') || t.startsWith('#')) continue;
    const key = t.split('=', 1)[0].trim();
    if (key in targets) {
      lines[i] = `${key}=${targets[key]}`;
      found.add(key);
    }
  }

  let insertAt = endIdx;
  while (insertAt > sectionIdx + 1 && lines[insertAt - 1].trim() === '') insertAt -= 1;
  for (const [k, v] of Object.entries(targets)) {
    if (!found.has(k)) {
      lines.splice(insertAt, 0, `${k}=${v}`);
      insertAt += 1;
    }
  }
  return `${lines.join(newline)}${newline}`;
}

export async function installC2cCppModule(
  uprojectPath: string,
  repoRoot: string = process.cwd(),
): Promise<InstallCppModuleResult> {
  const startedAll = Date.now();
  const steps: InstallCppStepLog[] = [];
  const runStep = async <T>(step: string, fn: () => Promise<T>, summarize: (v: T) => string): Promise<T> => {
    const t0 = Date.now();
    updateLiveJob(step);
    const val = await fn();
    const ms = Date.now() - t0;
    const detail = summarize(val);
    steps.push({ step, ok: true, detail, durationMs: ms });
    updateLiveJob(step, `[OK ${ms}ms] ${step}: ${detail}`);
    return val;
  };

  const safeUproject = validateUnrealProjectPath(uprojectPath);
  if (!safeUproject) {
    throw new Error('Select a valid .uproject file before installing the standalone C++ module.');
  }

  beginLiveJob('install_cpp', safeUproject, 'Validating target .uproject…');
  try {
    await runStep(
      'Validate .uproject',
      async () => {
        const st = await statIfExists(safeUproject);
        if (!st.isFile) throw new Error(`Project file not found: ${safeUproject}`);
        return st.sizeBytes;
      },
      (bytes) => `${safeUproject} (${bytes} bytes)`,
    );

    const projectDir = path.dirname(safeUproject);
    const rawBase = path.basename(safeUproject, path.extname(safeUproject));
    const moduleName = rawBase.replace(/[^A-Za-z0-9_]/g, '');
    if (!moduleName || !/^[A-Za-z]/.test(moduleName)) {
      throw new Error(`Invalid UE C++ module name derived from .uproject: ${rawBase}`);
    }
    const apiMacro = `${moduleName.toUpperCase()}_API`;
    const gamemodeRef = `/Script/${moduleName}.C2CGameMode`;
    const templateDir = path.join(repoRoot, 'scripts', 'c2c_ue59_cpp', 'template');

    await runStep(
      'Check C++ template folder',
      async () => {
        const st = await statIfExists(templateDir);
        if (!st.isDir) {
          throw new Error(`Template folder missing at ${templateDir}. Sync scripts/c2c_ue59_cpp/template/ into C:\\JinkyGen-AI.`);
        }
        return templateDir;
      },
      (dir) => dir,
    );

    const filesWritten = await runStep(
      'Copy & customize 12 C++/C# source files',
      async () => {
        const out: string[] = [];
        for (const [srcName, dstPattern] of CPP_TEMPLATE_MAP) {
          const srcPath = path.join(templateDir, srcName);
          const content = (await fs.readFile(srcPath, 'utf8'))
            .replaceAll('__C2C_MODULE__', moduleName)
            .replaceAll('__C2C_API__', apiMacro);
          const relDst = dstPattern.replaceAll('{M}', moduleName);
          const dstPath = path.join(projectDir, ...relDst.split('/'));
          await fs.mkdir(path.dirname(dstPath), { recursive: true });
          await fs.writeFile(dstPath, content, 'utf8');
          out.push(relDst);
        }
        return out;
      },
      (files) => `${files.length} files written into ${path.join(projectDir, 'Source')}`,
    );

    // Merge Modules[] additively into .uproject (handle UTF-8 BOM and UTF-16LE/BE BOM)
    let c2cNormalizedEncoding = false;
    const uprojectUpdated = await runStep(
      'Register C++ module in .uproject',
      async () => {
        const { text: raw, hadUtf16Bom } = await readTextAutoBomWithInfo(safeUproject);
        const uproj = JSON.parse(raw) as Record<string, unknown>;
        const existingModules = Array.isArray(uproj.Modules) ? (uproj.Modules as Array<Record<string, unknown>>) : [];
        const needsModule = !existingModules.some((m) => m && m.Name === moduleName);
        if (needsModule) {
          existingModules.push({ Name: moduleName, Type: 'Runtime', LoadingPhase: 'Default' });
          uproj.Modules = existingModules;
        }
        if (needsModule || hadUtf16Bom) {
          await fs.writeFile(safeUproject, JSON.stringify(uproj, null, 2), 'utf8');
          c2cNormalizedEncoding = hadUtf16Bom && !needsModule;
        }
        return needsModule;
      },
      (changed) =>
        changed
          ? `Added Modules entry "${moduleName}"`
          : c2cNormalizedEncoding
            ? `Modules entry "${moduleName}" already registered (normalized UTF-16 .uproject to UTF-8)`
            : `Modules entry "${moduleName}" already registered`,
    );

    // Update DefaultEngine.ini GlobalDefaultGameMode & desktop startup map
    const engineIniPath = path.join(projectDir, 'Config', 'DefaultEngine.ini');
    await runStep(
      'Update Config/DefaultEngine.ini',
      async () => {
        let existingIni = '';
        try {
          existingIni = await fs.readFile(engineIniPath, 'utf8');
        } catch {
          // Fresh ini
        }
        const patchedIni = upsertIniKeysSimple(existingIni, '[/Script/EngineSettings.GameMapsSettings]', {
          EditorStartupMap: '/Game/Maps/L_Stage1_Couch.L_Stage1_Couch',
          GameDefaultMap: '/Game/Maps/L_Stage1_Couch.L_Stage1_Couch',
          GlobalDefaultGameMode: gamemodeRef,
        });
        await fs.mkdir(path.dirname(engineIniPath), { recursive: true });
        await fs.writeFile(engineIniPath, patchedIni, 'utf8');
        return engineIniPath;
      },
      (p) => `${p} -> GlobalDefaultGameMode=${gamemodeRef}`,
    );

    // Clear mobile touch sticks in DefaultInput.ini
    const inputIniPath = path.join(projectDir, 'Config', 'DefaultInput.ini');
    await runStep(
      'Update Config/DefaultInput.ini',
      async () => {
        let existingInput = '';
        try {
          existingInput = await fs.readFile(inputIniPath, 'utf8');
        } catch {
          // Fresh ini
        }
        const patchedInput = upsertIniKeysSimple(existingInput, '[/Script/Engine.InputSettings]', {
          DefaultTouchInterface: 'None',
        });
        await fs.mkdir(path.dirname(inputIniPath), { recursive: true });
        await fs.writeFile(inputIniPath, patchedInput, 'utf8');
        return inputIniPath;
      },
      (p) => `${p} -> DefaultTouchInterface=None`,
    );

    // Write Config/C2C/cpp_module.json so build_c2c_ue59_hud_and_systems.py preserves C++ GameMode
    const metaPath = path.join(projectDir, 'Config', 'C2C', 'cpp_module.json');
    await runStep(
      'Write Config/C2C/cpp_module.json',
      async () => {
        await fs.mkdir(path.dirname(metaPath), { recursive: true });
        await fs.writeFile(
          metaPath,
          JSON.stringify(
            {
              schema_version: 1,
              module_name: moduleName,
              gamemode_ref: gamemodeRef,
              files: filesWritten,
            },
            null,
            2,
          ),
          'utf8',
        );
        return metaPath;
      },
      (p) => p,
    );

    return {
      ok: true,
      moduleName,
      gamemodeRef,
      filesWritten,
      projectDir,
      uprojectPath: safeUproject,
      templateDir,
      uprojectUpdated,
      durationMs: Date.now() - startedAll,
      steps,
    };
  } finally {
    endLiveJob();
  }
}

const CARTEL_LIFE_TEMPLATE_MAP: ReadonlyArray<[string, string]> = [
  ['Module.Target.cs', 'Source/{M}.Target.cs'],
  ['ModuleEditor.Target.cs', 'Source/{M}Editor.Target.cs'],
  ['Module.Build.cs', 'Source/{M}/{M}.Build.cs'],
  ['Module.h', 'Source/{M}/{M}.h'],
  ['Module.cpp', 'Source/{M}/{M}.cpp'],
  ['CartelTypes.h', 'Source/{M}/CartelTypes.h'],
  ['CartelEntities.h', 'Source/{M}/CartelEntities.h'],
  ['CartelEntities.cpp', 'Source/{M}/CartelEntities.cpp'],
  ['CartelCharacter.h', 'Source/{M}/CartelCharacter.h'],
  ['CartelCharacter.cpp', 'Source/{M}/CartelCharacter.cpp'],
  ['CartelGameMode.h', 'Source/{M}/CartelGameMode.h'],
  ['CartelGameMode.cpp', 'Source/{M}/CartelGameMode.cpp'],
  ['CartelGameSubsystem.h', 'Source/{M}/CartelGameSubsystem.h'],
  ['CartelGameSubsystem.cpp', 'Source/{M}/CartelGameSubsystem.cpp'],
  ['SCartelHudWidget.h', 'Source/{M}/SCartelHudWidget.h'],
  ['SCartelHudWidget.cpp', 'Source/{M}/SCartelHudWidget.cpp'],
];

const CARTEL_LIFE_AXIS_MAPPINGS: ReadonlyArray<string> = [
  '+AxisMappings=(AxisName="MoveForward",Scale=1.000000,Key=W)',
  '+AxisMappings=(AxisName="MoveForward",Scale=-1.000000,Key=S)',
  '+AxisMappings=(AxisName="MoveForward",Scale=1.000000,Key=Up)',
  '+AxisMappings=(AxisName="MoveForward",Scale=-1.000000,Key=Down)',
  '+AxisMappings=(AxisName="MoveRight",Scale=1.000000,Key=D)',
  '+AxisMappings=(AxisName="MoveRight",Scale=-1.000000,Key=A)',
  '+AxisMappings=(AxisName="MoveRight",Scale=1.000000,Key=Right)',
  '+AxisMappings=(AxisName="MoveRight",Scale=-1.000000,Key=Left)',
  '+AxisMappings=(AxisName="Turn",Scale=1.000000,Key=MouseX)',
  '+AxisMappings=(AxisName="LookUp",Scale=-1.000000,Key=MouseY)',
];

function upsertInputAxisMappings(iniText: string, linesToEnsure: ReadonlyArray<string>): string {
  const newline = iniText.includes('\r\n') ? '\r\n' : '\n';
  const withTouch = upsertIniKeysSimple(iniText, '[/Script/Engine.InputSettings]', {
    DefaultTouchInterface: 'None',
  });
  const lines = withTouch.split(/\r?\n/);
  const existing = new Set(lines.map((l) => l.trim()));
  let sectionIdx = lines.findIndex((l) => l.trim().toLowerCase() === '[/script/engine.inputsettings]');
  if (sectionIdx === -1) return withTouch;

  let endIdx = lines.length;
  for (let i = sectionIdx + 1; i < lines.length; i += 1) {
    const t = lines[i].trim();
    if (t.startsWith('[') && t.endsWith(']')) {
      endIdx = i;
      break;
    }
  }
  while (endIdx > sectionIdx + 1 && lines[endIdx - 1].trim() === '') endIdx -= 1;

  for (const mapping of linesToEnsure) {
    if (!existing.has(mapping)) {
      lines.splice(endIdx, 0, mapping);
      existing.add(mapping);
      endIdx += 1;
    }
  }
  return `${lines.join(newline).replace(/\n+$/, '')}${newline}`;
}

export interface PbrFetchSummary {
  ok: boolean;
  okCount: number;
  fallbackCount: number;
  pythonExe: string | null;
  manifestPath: string | null;
  output: string;
}

export interface InstallCartelLifeOptions {
  unrealDir?: string;
  skipPbrDownload?: boolean;
  runPython?: (exePath: string, args: string[]) => Promise<{ exitCode: number | null; output: string }>;
}

export interface InstallCartelLifeResult extends InstallCppModuleResult {
  pbr?: PbrFetchSummary;
  hasCartelMap?: boolean;
}

export interface PlotModelsExportSummary {
  ok: boolean;
  skipped: boolean;
  exportedCount: number;
  totalExpected: number;
  blenderPath: string | null;
  warning: string | null;
}

export interface BuildCartelLifeMapResult {
  ok: boolean;
  uprojectPath: string;
  mapPath: string;
  mapExists: boolean;
  editorBuilt?: boolean;
  logPath?: string | null;
  pbr: PbrFetchSummary;
  plotModels?: PlotModelsExportSummary;
  exitCode: number | null;
  durationMs: number;
  output: string;
  warnings: string[];
  error: string | null;
}

export const CARTEL_EXPECTED_PLOT_GLBS = [
  'SM_CL_RoomMotel.glb',
  'SM_CL_ApartmentFlat.glb',
  'SM_CL_SuburbanHouse.glb',
  'SM_CL_LaundromatBiz.glb',
  'SM_CL_NightclubFront.glb',
  'SM_CL_WarehouseHall.glb',
  'SM_CL_VehicleLot.glb',
  'SM_CL_WeaponsShop.glb',
  'SM_CL_MansionEstate.glb',
  'SM_CL_AirportHangar.glb',
] as const;

export const C2C_PROP_PACK_BUNDLES = [
  'scripts/blender_c2c_stage1/build_all_stage1_props.py',
  'scripts/blender_c2c_shared_props/build_all_shared_props.py',
  'scripts/blender_c2c_tier2_laundromat/build_all_tier2_laundromat.py',
  'scripts/blender_c2c_tier3_grow_house/build_all_tier3_grow_house.py',
  'scripts/blender_c2c_tier4_warehouse/build_all_tier4_warehouse.py',
  'scripts/blender_c2c_tier5_mansion/build_all_tier5_mansion.py',
] as const;

export const CARTEL_EXPECTED_C2C_PROPS = [
  'SM_C2C_FriendsCouch.glb',
  'SM_C2C_CoffeeTableSet.glb',
  'SM_C2C_CashPallet.glb',
  'SM_C2C_ProductCrate.glb',
  'SM_C2C_WeaponWall.glb',
  'SM_C2C_FloorLamp.glb',
  'SM_C2C_GrowRack.glb',
  'SM_C2C_RustySedan.glb',
  'SM_C2C_CargoVan.glb',
  'SM_C2C_CrewPawn.glb',
  'SM_C2C_WasherBank.glb',
  'SM_C2C_DryerStack.glb',
  'SM_C2C_FoldingCounter.glb',
  'SM_C2C_LaundromatSign.glb',
  'SM_C2C_TrimBench.glb',
  'SM_C2C_VentDuctUnit.glb',
  'SM_C2C_BlackoutCurtain.glb',
  'SM_C2C_SoilRack.glb',
  'SM_C2C_PalletRack.glb',
  'SM_C2C_RollupDoor.glb',
  'SM_C2C_Forklift.glb',
  'SM_C2C_OfficeBooth.glb',
  'SM_C2C_VaultDesk.glb',
  'SM_C2C_InfinityPool.glb',
  'SM_C2C_PalmCluster.glb',
  'SM_C2C_LuxuryCoupe.glb',
  'SM_C2C_Helicopter.glb',
  'SM_C2C_SecurityGate.glb',
] as const;

export interface C2cPropsSyncSummary {
  ok: boolean;
  copiedCount: number;
  exportedCount: number;
  readyCount: number;
  totalExpected: number;
  warning: string | null;
}

export async function syncOrExportC2cPropsForCartelLife(
  projectDir: string,
  repoRoot: string = process.cwd(),
  opts?: {
    resolveBlender?: typeof resolveBlenderExecutablePath;
    runBlender?: (exePath: string, args: string[], env: NodeJS.ProcessEnv) => Promise<{ exitCode: number | null; output: string }>;
  },
): Promise<C2cPropsSyncSummary> {
  const modelsDir = path.join(projectDir, 'Content', 'Models');
  await fs.mkdir(modelsDir, { recursive: true });
  const totalExpected = CARTEL_EXPECTED_C2C_PROPS.length;

  // 1) Fast zero-cost copy from ANY sibling project (e.g. CouchToCartel59, couch-to-cartel-ue59, etc.) or Desktop fallback
  let copiedCount = 0;
  const candidateDirs: string[] = [];
  const projectsParent = path.dirname(projectDir);
  try {
    const entries = await fs.readdir(projectsParent, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const sibDir = path.join(projectsParent, entry.name);
      if (path.resolve(sibDir) === path.resolve(projectDir)) continue;
      const sibModels = path.join(sibDir, 'Content', 'Models');
      if ((await statIfExists(sibModels)).isDir) candidateDirs.push(sibModels);
    }
  } catch {
    // Ignore unreadable parent directory
  }
  const desktopDir = path.join(os.homedir(), 'Desktop');
  if ((await statIfExists(desktopDir)).isDir) candidateDirs.push(desktopDir);

  for (const file of CARTEL_EXPECTED_C2C_PROPS) {
    const dst = path.join(modelsDir, file);
    if ((await statIfExists(dst)).isFile) continue;
    for (const srcDir of candidateDirs) {
      const src = path.join(srcDir, file);
      if ((await statIfExists(src)).isFile) {
        try {
          await fs.copyFile(src, dst);
          copiedCount += 1;
          break;
        } catch {
          // Ignore locked/unreadable sibling prop and try next source
        }
      }
    }
  }

  const countReady = async () => {
    let count = 0;
    for (const file of CARTEL_EXPECTED_C2C_PROPS) {
      if ((await statIfExists(path.join(modelsDir, file))).isFile) count += 1;
    }
    return count;
  };

  let readyCount = await countReady();
  if (readyCount >= totalExpected) {
    return { ok: true, copiedCount, exportedCount: 0, readyCount, totalExpected, warning: null };
  }

  // 2) Export any missing sculpted SM_C2C_*.glb props directly via headless Blender (zero edits to source packs)
  const bundlePaths: string[] = [];
  for (const rel of C2C_PROP_PACK_BUNDLES) {
    const abs = path.join(repoRoot, ...rel.split('/'));
    if ((await statIfExists(abs)).isFile) bundlePaths.push(abs);
  }
  if (bundlePaths.length === 0) {
    return {
      ok: readyCount > 0,
      copiedCount,
      exportedCount: 0,
      readyCount,
      totalExpected,
      warning: `CouchToCartel Blender prop bundles not found (${readyCount}/${totalExpected} props ready).`,
    };
  }

  const resolveBlender = opts?.resolveBlender ?? resolveBlenderExecutablePath;
  const resolved = await resolveBlender();
  if (!resolved.ok) {
    return {
      ok: readyCount > 0,
      copiedCount,
      exportedCount: 0,
      readyCount,
      totalExpected,
      warning: `Blender not configured (${resolved.reason}); ${readyCount}/${totalExpected} sculpted C2C props ready.`,
    };
  }

  // In-memory wrapper patches OUT_DIR to CL_MODELS_OUT_DIR and centers each prop's XY bbox + minZ=0 before export
  const pyWrapper = [
    'import os, re, json, bpy',
    'from mathutils import Vector',
    'out_dir = os.environ["CL_MODELS_OUT_DIR"]',
    'os.makedirs(out_dir, exist_ok=True)',
    `bundles = ${JSON.stringify(bundlePaths)}`,
    'center_snippet = """',
    'try:',
    '    _objs = [o for o in col.objects if getattr(o, "type", None) == "MESH"]',
    '    if _objs:',
    '        _pts = [o.matrix_world @ Vector(c) for o in _objs for c in o.bound_box]',
    '        _cx = (min(p.x for p in _pts) + max(p.x for p in _pts)) * 0.5',
    '        _cy = (min(p.y for p in _pts) + max(p.y for p in _pts)) * 0.5',
    '        _mz = min(p.z for p in _pts)',
    '        for o in _objs:',
    '            o.location.x -= _cx',
    '            o.location.y -= _cy',
    '            o.location.z -= _mz',
    '        bpy.context.view_layer.update()',
    'except Exception:',
    '    pass',
    '"""',
    'exported = 0',
    'for bpath in bundles:',
    '    src = open(bpath, "r", encoding="utf-8").read()',
    '    mod_ns = {}',
    '    m = re.search(r"PROPS\\s*=\\s*\\{", src)',
    '    if not m: continue',
    '    exec(compile(src.split("\\nresult = run_props()")[0], bpath, "exec"), mod_ns, mod_ns)',
    '    props = mod_ns.get("PROPS", {})',
    '    for pid, pcode in props.items():',
    '        patched = re.sub(r"OUT_DIR\\s*=\\s*r?\\"[^\\"]+\\"", f"OUT_DIR = {out_dir!r}", pcode)',
    '        glb_m = re.search(r"SM_C2C_[A-Za-z0-9_]+\\.glb", patched)',
    '        if glb_m and os.path.isfile(os.path.join(out_dir, glb_m.group(0))):',
    '            continue',
    '        patched = patched.replace("bpy.ops.export_scene.gltf(", center_snippet + "\\nbpy.ops.export_scene.gltf(")',
    '        pns = {"Vector": Vector}',
    '        try:',
    '            exec(compile(patched, pid, "exec"), pns, pns)',
    '            exported += 1',
    '        except Exception as exc:',
    '            print(f"[C2CProps] Skipped {pid}: {exc}")',
    'print(f"[C2CProps] Exported {exported} sculpted C2C props to {out_dir}")',
  ].join('\n');

  const env: NodeJS.ProcessEnv = { ...process.env, CL_MODELS_OUT_DIR: modelsDir };
  const args = ['--background', '--python-expr', pyWrapper];
  try {
    await (opts?.runBlender
      ? opts.runBlender(resolved.executablePath, args, env)
      : runProcessStreaming(
          resolved.executablePath,
          args,
          240_000,
          'Exporting 28 sculpted CouchToCartel59 Blender props to Content/Models/…',
          { env },
        ));
  } catch (err) {
    const afterCount = await countReady();
    return {
      ok: afterCount > 0,
      copiedCount,
      exportedCount: Math.max(0, afterCount - readyCount),
      readyCount: afterCount,
      totalExpected,
      warning: `Sculpted C2C prop export partially skipped (${err instanceof Error ? err.message : String(err)}) — ${afterCount}/${totalExpected} ready.`,
    };
  }
  const afterCount = await countReady();
  return {
    ok: afterCount > 0,
    copiedCount,
    exportedCount: Math.max(0, afterCount - readyCount),
    readyCount: afterCount,
    totalExpected,
    warning: afterCount < totalExpected ? `${afterCount}/${totalExpected} sculpted C2C props ready.` : null,
  };
}

export async function exportCartelLifePlotModels(
  projectDir: string,
  repoRoot: string = process.cwd(),
  opts?: {
    force?: boolean;
    resolveBlender?: typeof resolveBlenderExecutablePath;
    runBlender?: (exePath: string, args: string[], env: NodeJS.ProcessEnv) => Promise<{ exitCode: number | null; output: string }>;
  },
): Promise<PlotModelsExportSummary> {
  const modelsDir = path.join(projectDir, 'Content', 'Models');
  const totalExpected = CARTEL_EXPECTED_PLOT_GLBS.length;
  const countExisting = async () => {
    let count = 0;
    for (const file of CARTEL_EXPECTED_PLOT_GLBS) {
      if ((await statIfExists(path.join(modelsDir, file))).isFile) count += 1;
    }
    return count;
  };

  const beforeCount = await countExisting();
  if (!opts?.force && beforeCount >= totalExpected) {
    return {
      ok: true,
      skipped: true,
      exportedCount: beforeCount,
      totalExpected,
      blenderPath: null,
      warning: null,
    };
  }

  const bundleScript = path.join(repoRoot, 'scripts', 'blender_cartel_plots', 'build_all_cartel_plots.py');
  if (!(await statIfExists(bundleScript)).isFile) {
    return {
      ok: false,
      skipped: true,
      exportedCount: beforeCount,
      totalExpected,
      blenderPath: null,
      warning: `Blender plot bundle missing at ${bundleScript}; using Downtown_West hollow shells.`,
    };
  }

  const resolveBlender = opts?.resolveBlender ?? resolveBlenderExecutablePath;
  const resolved = await resolveBlender();
  if (!resolved.ok) {
    return {
      ok: false,
      skipped: true,
      exportedCount: beforeCount,
      totalExpected,
      blenderPath: null,
      warning: `Blender not configured (${resolved.reason}); using Downtown_West hollow shells.`,
    };
  }

  await fs.mkdir(modelsDir, { recursive: true });
  const env: NodeJS.ProcessEnv = { ...process.env, CL_MODELS_OUT_DIR: modelsDir };
  const args = ['--background', '--python', bundleScript];
  try {
    const res = opts?.runBlender
      ? await opts.runBlender(resolved.executablePath, args, env)
      : await runProcessStreaming(
          resolved.executablePath,
          args,
          180_000,
          'Exporting 10 Blender plot buildings to Content/Models/…',
          { env },
        );
    const afterCount = await countExisting();
    if (res.exitCode !== 0 && afterCount < totalExpected) {
      return {
        ok: false,
        skipped: false,
        exportedCount: afterCount,
        totalExpected,
        blenderPath: resolved.executablePath,
        warning: `Blender plot export exited with code ${res.exitCode ?? 'unknown'} (${afterCount}/${totalExpected} GLBs ready); missing plots fall back to Downtown_West hollow shells.`,
      };
    }
    return {
      ok: true,
      skipped: false,
      exportedCount: afterCount,
      totalExpected,
      blenderPath: resolved.executablePath,
      warning: afterCount < totalExpected
        ? `Blender exported ${afterCount}/${totalExpected} plot GLBs; missing plots fall back to Downtown_West hollow shells.`
        : null,
    };
  } catch (err) {
    const afterCount = await countExisting();
    const detail = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      skipped: false,
      exportedCount: afterCount,
      totalExpected,
      blenderPath: resolved.executablePath,
      warning: `Blender plot export skipped (${detail}); using Downtown_West hollow shells.`,
    };
  }
}

export function resolveUnrealPythonCandidates(installDirOrExe?: string): string[] {
  const candidates: string[] = [];
  const root = resolveUnrealRootFromDirOrExe(installDirOrExe || DEFAULT_UNREAL_DIR);
  if (root) {
    const isWin = WINDOWS_ABS_RE.test(root) || root.includes('\\');
    if (isWin) {
      candidates.push(`${root}\\Engine\\Binaries\\ThirdParty\\Python3\\Win64\\python.exe`);
    } else {
      candidates.push(path.join(root, 'Engine', 'Binaries', 'ThirdParty', 'Python3', 'Linux', 'bin', 'python3'));
    }
  }
  if (process.platform === 'win32') {
    candidates.push('python', 'py', 'python3');
  } else {
    candidates.push('python3', 'python');
  }
  return candidates;
}

export function resolveUnrealEditorCmdPath(installDirOrExe?: string): string | null {
  const root = resolveUnrealRootFromDirOrExe(installDirOrExe || DEFAULT_UNREAL_DIR);
  if (!root) return null;
  const isWin = WINDOWS_ABS_RE.test(root) || root.includes('\\');
  return isWin
    ? `${root}\\Engine\\Binaries\\Win64\\UnrealEditor-Cmd.exe`
    : path.join(root, 'Engine', 'Binaries', 'Linux', 'UnrealEditor-Cmd');
}

export function resolveUnrealBuildScriptPath(installDirOrExe?: string): string | null {
  const root = resolveUnrealRootFromDirOrExe(installDirOrExe || DEFAULT_UNREAL_DIR);
  if (!root) return null;
  const isWin = WINDOWS_ABS_RE.test(root) || root.includes('\\');
  return isWin
    ? `${root}\\Engine\\Build\\BatchFiles\\Build.bat`
    : path.join(root, 'Engine', 'Build', 'BatchFiles', 'Build.sh');
}

export function diagnoseMapBuildFailure(
  exitCode: number | null,
  output: string,
  mapExists: boolean,
  moduleName: string,
): string {
  const suffix = mapExists ? '' : ' (L_CartelBlock_Main.umap was not created)';
  const base = `Map builder exited with code ${exitCode ?? 'none'}${suffix}.`;
  if (/modules are missing or built with a different engine version|Engine modules cannot be compiled at runtime|Could not load.*UnrealEditor-/i.test(output)) {
    return `${base} The C++ Editor module (${moduleName}Editor) is missing or out of date. Close Unreal Editor and retry Build PBR Map (or run Package .exe first).`;
  }
  if (/being used by another process|cannot open output file|LNK1104|LNK1168/i.test(output)) {
    return `${base} A project file is locked. Close Unreal Editor and any running copy of the game .exe, then retry.`;
  }
  if (/PythonScriptPlugin.*not found|EditorScriptingUtilities.*not found|No plugin named.*PythonScript/i.test(output)) {
    return `${base} Required plugin missing (PythonScriptPlugin / EditorScriptingUtilities). Click Update CartelLife3D first.`;
  }
  const pyErr = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /(LogPython:\s*Error:|Traceback \(most recent|\[CartelLife3D\]\s*Map build failed:|(?:Runtime|Attribute|Type|Import|Name|Syntax)Error:)/i.test(line));
  if (pyErr) {
    return `${base} ${pyErr.slice(0, 240)}`;
  }
  const ueErr = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => /(:\s*Error:|:\s*Fatal:|error\s+(?:C|LNK|CS|MSB)\d{4})/i.test(line));
  if (ueErr) {
    return `${base} ${ueErr.slice(0, 240)}`;
  }
  return base;
}

async function runProcessStreaming(
  exePath: string,
  args: string[],
  timeoutMs: number,
  stageLabel: string,
  options: { env?: NodeJS.ProcessEnv; windowsVerbatimArguments?: boolean } = {},
): Promise<{ exitCode: number | null; output: string }> {
  return await new Promise((resolve, reject) => {
    const chunks: string[] = [];
    let settled = false;
    const child = spawn(exePath, args, {
      shell: false,
      windowsHide: true,
      windowsVerbatimArguments: options.windowsVerbatimArguments ?? false,
      env: options.env ? { ...process.env, ...options.env } : process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      reject(new Error(`${stageLabel} timed out after ${Math.round(timeoutMs / 1000)}s.`));
    }, timeoutMs);
    const pushData = (d: Buffer) => {
      const text = d.toString('utf8');
      chunks.push(text);
      const joinedLen = chunks.reduce((acc, s) => acc + s.length, 0);
      if (joinedLen > 120_000) chunks.shift();
      for (const line of text.split(/\r?\n/)) {
        const clean = line.trim();
        if (clean) updateLiveJob(stageLabel, clean);
      }
    };
    child.stdout?.on('data', pushData);
    child.stderr?.on('data', pushData);
    child.once('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
    child.once('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ exitCode: code, output: chunks.join('').slice(-8000) });
    });
  });
}

async function getNewestSourceMtimeMs(sourceDir: string): Promise<number> {
  let newest = 0;
  const walk = async (dir: string) => {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (/\.(cpp|cc|cxx|h|hpp|cs)$/i.test(entry.name)) {
        try {
          const st = await fs.stat(full);
          if (st.mtimeMs > newest) newest = st.mtimeMs;
        } catch {
          // Ignore unreadable file
        }
      }
    }
  };
  await walk(sourceDir);
  return newest;
}

async function readEditorDllState(
  projectDir: string,
  moduleName: string,
): Promise<{ exists: boolean; dllPath: string; mtimeMs: number; stale: boolean }> {
  const isWin = process.platform === 'win32' || WINDOWS_ABS_RE.test(projectDir);
  const dllPath = isWin
    ? path.join(projectDir, 'Binaries', 'Win64', `UnrealEditor-${moduleName}.dll`)
    : path.join(projectDir, 'Binaries', 'Linux', `libUnrealEditor-${moduleName}.so`);
  let dllMtime = 0;
  let exists = false;
  try {
    const st = await fs.stat(dllPath);
    if (st.isFile()) {
      exists = true;
      dllMtime = st.mtimeMs;
    }
  } catch {
    exists = false;
  }
  const sourceMtime = await getNewestSourceMtimeMs(path.join(projectDir, 'Source'));
  return {
    exists,
    dllPath,
    mtimeMs: dllMtime,
    stale: !exists || (sourceMtime > 0 && sourceMtime > dllMtime + 1000),
  };
}

async function readRelevantLogTail(logPath: string): Promise<string> {
  try {
    const raw = await fs.readFile(logPath, 'utf8');
    const lines = raw.split(/\r?\n/);
    const highlights = lines.filter((line) =>
      /(LogPython|\[CartelLife3D\]|Error:|Fatal:|Traceback|missing or built with|Cannot open|ExitCode|Warning:.*module)/i.test(line),
    );
    const tail = lines.slice(-60);
    const combined = highlights.length > 0
      ? [...highlights.slice(-40), '--- log tail ---', ...tail.slice(-30)].join('\n')
      : tail.join('\n');
    return combined.slice(-6000);
  } catch {
    return '';
  }
}

async function readPbrManifestCounts(projectDir: string): Promise<{ okCount: number; fallbackCount: number; manifestPath: string | null }> {
  const manifestPath = path.join(projectDir, 'Content', 'CartelLife', 'Textures', 'manifest.json');
  try {
    const raw = JSON.parse(await readTextAutoBom(manifestPath)) as { okCount?: unknown; fallbackCount?: unknown };
    return {
      okCount: typeof raw.okCount === 'number' ? raw.okCount : 0,
      fallbackCount: typeof raw.fallbackCount === 'number' ? raw.fallbackCount : 0,
      manifestPath,
    };
  } catch {
    return { okCount: 0, fallbackCount: 0, manifestPath: null };
  }
}

export async function fetchCartelLifePbrTextures(
  projectDir: string,
  repoRoot: string = process.cwd(),
  unrealDir?: string,
  runPython?: (exePath: string, args: string[]) => Promise<{ exitCode: number | null; output: string }>,
): Promise<PbrFetchSummary> {
  const scriptPath = path.join(repoRoot, 'scripts', 'cartel_life_3d', 'fetch_pbr_textures.py');
  if (!(await statIfExists(scriptPath)).isFile) {
    return {
      ok: false,
      okCount: 0,
      fallbackCount: 6,
      pythonExe: null,
      manifestPath: null,
      output: `Missing fetcher script: ${scriptPath}`,
    };
  }

  const candidates = resolveUnrealPythonCandidates(unrealDir);
  let lastError = 'No Python executable found.';
  for (const pyExe of candidates) {
    // Only pre-stat absolute paths; bare commands (python/py) resolve from PATH at spawn time.
    if ((path.isAbsolute(pyExe) || WINDOWS_ABS_RE.test(pyExe)) && !(await statIfExists(pyExe)).isFile) {
      continue;
    }
    try {
      const res = runPython
        ? await runPython(pyExe, [scriptPath, '--project-dir', projectDir])
        : await runProcessStreaming(pyExe, [scriptPath, '--project-dir', projectDir], 90_000, 'Downloading CC0 1K PBR textures from ambientCG…');
      const counts = await readPbrManifestCounts(projectDir);
      return {
        ok: res.exitCode === 0 && counts.okCount > 0,
        okCount: counts.okCount,
        fallbackCount: counts.fallbackCount,
        pythonExe: pyExe,
        manifestPath: counts.manifestPath,
        output: res.output,
      };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  return {
    ok: false,
    okCount: 0,
    fallbackCount: 6,
    pythonExe: null,
    manifestPath: null,
    output: `Auto PBR download skipped (${lastError}) — using fast procedural fallback materials.`,
  };
}

export async function installCartelLifeModule(
  uprojectPath: string,
  repoRoot: string = process.cwd(),
  options: InstallCartelLifeOptions = {},
): Promise<InstallCartelLifeResult> {
  const startedAll = Date.now();
  const steps: InstallCppStepLog[] = [];
  const runStep = async <T>(step: string, fn: () => Promise<T>, summarize: (v: T) => string): Promise<T> => {
    const t0 = Date.now();
    updateLiveJob(step);
    const val = await fn();
    const ms = Date.now() - t0;
    const detail = summarize(val);
    steps.push({ step, ok: true, detail, durationMs: ms });
    updateLiveJob(step, `[OK ${ms}ms] ${step}: ${detail}`);
    return val;
  };

  const safeUproject = validateUnrealProjectPath(uprojectPath);
  if (!safeUproject) {
    throw new Error('Select a valid .uproject file before installing CartelLife3D.');
  }

  beginLiveJob('install_cpp', safeUproject, 'Validating target .uproject…');
  try {
    await runStep(
      'Validate .uproject',
      async () => {
        const st = await statIfExists(safeUproject);
        if (!st.isFile) throw new Error(`Project file not found: ${safeUproject}`);
        return st.sizeBytes;
      },
      (bytes) => `${safeUproject} (${bytes} bytes)`,
    );

    const projectDir = path.dirname(safeUproject);
    const rawBase = path.basename(safeUproject, path.extname(safeUproject));
    const moduleName = rawBase.replace(/[^A-Za-z0-9_]/g, '');
    if (!moduleName || !/^[A-Za-z]/.test(moduleName)) {
      throw new Error(`Invalid UE C++ module name derived from .uproject: ${rawBase}`);
    }
    const apiMacro = `${moduleName.toUpperCase()}_API`;
    const gamemodeRef = `/Script/${moduleName}.CartelGameMode`;
    const templateDir = path.join(repoRoot, 'scripts', 'cartel_life_3d', 'template');

    await runStep(
      'Check CartelLife3D template folder',
      async () => {
        const st = await statIfExists(templateDir);
        if (!st.isDir) {
          throw new Error(`Template folder missing at ${templateDir}. Sync scripts/cartel_life_3d/template/ into C:\\JinkyGen-AI.`);
        }
        return templateDir;
      },
      (dir) => dir,
    );

    const filesWritten = await runStep(
      `Copy & customize ${CARTEL_LIFE_TEMPLATE_MAP.length} CartelLife3D C++/C# files`,
      async () => {
        const out: string[] = [];
        for (const [srcName, dstPattern] of CARTEL_LIFE_TEMPLATE_MAP) {
          const srcPath = path.join(templateDir, srcName);
          const content = (await fs.readFile(srcPath, 'utf8'))
            .replaceAll('__CL_MODULE__', moduleName)
            .replaceAll('__CL_API__', apiMacro);
          const relDst = dstPattern.replaceAll('{M}', moduleName);
          const dstPath = path.join(projectDir, ...relDst.split('/'));
          await fs.mkdir(path.dirname(dstPath), { recursive: true });
          await fs.writeFile(dstPath, content, 'utf8');
          out.push(relDst);
        }
        return out;
      },
      (files) => `${files.length} files written into ${path.join(projectDir, 'Source')}`,
    );

    let clNormalizedEncoding = false;
    const uprojectUpdated = await runStep(
      'Register CartelLife3D C++ module in .uproject',
      async () => {
        const { text: raw, hadUtf16Bom } = await readTextAutoBomWithInfo(safeUproject);
        const uproj = JSON.parse(raw) as Record<string, unknown>;
        const existingModules = Array.isArray(uproj.Modules) ? (uproj.Modules as Array<Record<string, unknown>>) : [];
        const needsModule = !existingModules.some((m) => m && m.Name === moduleName);
        if (needsModule) {
          existingModules.push({ Name: moduleName, Type: 'Runtime', LoadingPhase: 'Default' });
          uproj.Modules = existingModules;
        }
        if (needsModule || hadUtf16Bom) {
          await fs.writeFile(safeUproject, JSON.stringify(uproj, null, 2), 'utf8');
          clNormalizedEncoding = hadUtf16Bom && !needsModule;
        }
        return needsModule;
      },
      (changed) =>
        changed
          ? `Added Modules entry "${moduleName}"`
          : clNormalizedEncoding
            ? `Modules entry "${moduleName}" already registered (normalized UTF-16 .uproject to UTF-8)`
            : `Modules entry "${moduleName}" already registered`,
    );

    // Automatically download free CC0 1K PBR textures (zero manual downloads!)
    let pbr: PbrFetchSummary | undefined;
    if (!options.skipPbrDownload) {
      pbr = await runStep(
        'Auto-download CC0 1K PBR textures (ambientCG)',
        async () => await fetchCartelLifePbrTextures(projectDir, repoRoot, options.unrealDir, options.runPython),
        (res) => (res.okCount > 0 ? `${res.okCount}/6 realistic PBR sets ready (${res.fallbackCount} fallback)` : `Offline fallback (${res.output.slice(0, 120)})`),
      );
    }

    const engineIniPath = path.join(projectDir, 'Config', 'DefaultEngine.ini');
    const customMapPath = path.join(projectDir, 'Content', 'Maps', 'L_CartelBlock_Main.umap');
    const hasCustomMap = (await statIfExists(customMapPath)).isFile;
    const startupMap = hasCustomMap
      ? '/Game/Maps/L_CartelBlock_Main.L_CartelBlock_Main'
      : '/Engine/Maps/Templates/Template_Default.Template_Default';

    await runStep(
      'Update Config/DefaultEngine.ini',
      async () => {
        let existingIni = '';
        try {
          existingIni = await fs.readFile(engineIniPath, 'utf8');
        } catch {
          // Fresh ini
        }
        const patchedIni = upsertIniKeysSimple(existingIni, '[/Script/EngineSettings.GameMapsSettings]', {
          EditorStartupMap: startupMap,
          GameDefaultMap: startupMap,
          GlobalDefaultGameMode: gamemodeRef,
        });
        await fs.mkdir(path.dirname(engineIniPath), { recursive: true });
        await fs.writeFile(engineIniPath, patchedIni, 'utf8');
        return engineIniPath;
      },
      (p) => `${p} -> GlobalDefaultGameMode=${gamemodeRef} (Map=${startupMap})`,
    );

    const inputIniPath = path.join(projectDir, 'Config', 'DefaultInput.ini');
    await runStep(
      'Configure WASD + Mouse axes in Config/DefaultInput.ini',
      async () => {
        let existingInput = '';
        try {
          existingInput = await fs.readFile(inputIniPath, 'utf8');
        } catch {
          // Fresh ini
        }
        const patchedInput = upsertInputAxisMappings(existingInput, CARTEL_LIFE_AXIS_MAPPINGS);
        await fs.mkdir(path.dirname(inputIniPath), { recursive: true });
        await fs.writeFile(inputIniPath, patchedInput, 'utf8');
        return inputIniPath;
      },
      (p) => `${p} -> MoveForward/MoveRight/Turn/LookUp bound`,
    );

    const metaPath = path.join(projectDir, 'Config', 'CartelLife', 'module.json');
    await runStep(
      'Write Config/CartelLife/module.json',
      async () => {
        await fs.mkdir(path.dirname(metaPath), { recursive: true });
        await fs.writeFile(
          metaPath,
          JSON.stringify(
            {
              schema_version: 1,
              recipe_id: 'cartel_life_3d',
              module_name: moduleName,
              gamemode_ref: gamemodeRef,
              files: filesWritten,
              pbr_ok_count: pbr?.okCount ?? 0,
            },
            null,
            2,
          ),
          'utf8',
        );
        return metaPath;
      },
      (p) => p,
    );

    return {
      ok: true,
      moduleName,
      gamemodeRef,
      filesWritten,
      projectDir,
      uprojectPath: safeUproject,
      templateDir,
      uprojectUpdated,
      durationMs: Date.now() - startedAll,
      steps,
      pbr,
      hasCartelMap: hasCustomMap,
    };
  } finally {
    endLiveJob();
  }
}

export async function buildCartelLifePbrMap(opts: {
  uprojectPath: string;
  unrealDir?: string;
  repoRoot?: string;
  runPython?: (exePath: string, args: string[]) => Promise<{ exitCode: number | null; output: string }>;
  runBuildBat?: (exePath: string, args: string[]) => Promise<{ exitCode: number | null; output: string }>;
  runEditorCmd?: (exePath: string, args: string[]) => Promise<{ exitCode: number | null; output: string }>;
  resolveBlender?: typeof resolveBlenderExecutablePath;
  runBlender?: (exePath: string, args: string[], env: NodeJS.ProcessEnv) => Promise<{ exitCode: number | null; output: string }>;
  skipBlenderPlotExport?: boolean;
}): Promise<BuildCartelLifeMapResult> {
  const started = Date.now();
  const repoRoot = opts.repoRoot ?? process.cwd();
  const safeUproject = validateUnrealProjectPath(opts.uprojectPath);
  if (!safeUproject) {
    throw new Error('Select a valid .uproject file before building the PBR map.');
  }
  const projectDir = path.dirname(safeUproject);
  const rawBase = path.basename(safeUproject, path.extname(safeUproject));
  const moduleName = rawBase.replace(/[^A-Za-z0-9_]/g, '');
  const scriptPath = path.join(repoRoot, 'scripts', 'cartel_life_3d', 'build_cartel_life_world.py');
  const mapUmapPath = path.join(projectDir, 'Content', 'Maps', 'L_CartelBlock_Main.umap');
  const logsDir = path.join(projectDir, 'Saved', 'Logs');
  const absLogPath = path.join(logsDir, 'CartelLife_MapBuild.log');
  const resultJsonPath = path.join(logsDir, 'CartelLife_MapBuild_Result.json');
  const editorCmd = resolveUnrealEditorCmdPath(opts.unrealDir);
  const buildScript = resolveUnrealBuildScriptPath(opts.unrealDir);

  beginLiveJob('build_pbr_map', safeUproject, 'Preparing CC0 1K PBR textures…');
  let editorBuilt = false;
  try {
    await fs.mkdir(logsDir, { recursive: true });
    await fs.rm(resultJsonPath, { force: true }).catch(() => undefined);

    const pbr = await fetchCartelLifePbrTextures(projectDir, repoRoot, opts.unrealDir, opts.runPython);

    // Automatically export the 10 Blender plot building GLBs AND sync/export the 28 sculpted C2C props into Content/Models/
    let plotModels: PlotModelsExportSummary | undefined;
    if (!opts.skipBlenderPlotExport && (Boolean(opts.runBlender) || !opts.runEditorCmd)) {
      updateLiveJob('Checking Blender 5.3.1 plot buildings (Content/Models/SM_CL_*.glb)…');
      plotModels = await exportCartelLifePlotModels(projectDir, repoRoot, {
        resolveBlender: opts.resolveBlender,
        runBlender: opts.runBlender,
      });
      updateLiveJob('Syncing 28 sculpted CouchToCartel59 Blender props (Content/Models/SM_C2C_*.glb)…');
      await syncOrExportC2cPropsForCartelLife(projectDir, repoRoot, {
        resolveBlender: opts.resolveBlender,
        runBlender: opts.runBlender,
      });
    }

    // Ensure the C++ Editor DLL exists and is up to date before running UnrealEditor-Cmd.exe.
    // Skipping only when runEditorCmd is mocked without runBuildBat so unit tests stay fast.
    const hasSource = (await statIfExists(path.join(projectDir, 'Source'))).isDir;
    const shouldCheckEditorDll = hasSource && (Boolean(opts.runBuildBat) || !opts.runEditorCmd);
    if (shouldCheckEditorDll) {
      const dllState = await readEditorDllState(projectDir, moduleName);
      if (dllState.stale) {
        if (!buildScript) {
          throw new Error('Could not locate UE 5.9 Build.bat. Check your UE 5.9 Install Folder.');
        }
        if (!opts.runBuildBat && !(await statIfExists(buildScript)).isFile) {
          throw new Error(`Build.bat not found at ${buildScript}. Check your UE 5.9 Install Folder.`);
        }
        const buildArgs = [
          `${moduleName}Editor`,
          process.platform === 'win32' || WINDOWS_ABS_RE.test(safeUproject) ? 'Win64' : 'Linux',
          'Development',
          `-Project=${safeUproject}`,
          '-WaitMutex',
          '-NoHotReloadFromIDE',
        ];
        updateLiveJob(`Compiling ${moduleName}Editor C++ module before building PBR map…`);
        const buildRes = opts.runBuildBat
          ? await opts.runBuildBat(buildScript, buildArgs)
          : await (async () => {
              const spec = buildRunUatSpawnSpec(buildScript, buildArgs);
              return await runProcessStreaming(
                spec.command,
                spec.args,
                420_000,
                `Compiling ${moduleName}Editor C++ module…`,
                { windowsVerbatimArguments: spec.windowsVerbatimArguments },
              );
            })();
        if (buildRes.exitCode !== 0) {
          return {
            ok: false,
            uprojectPath: safeUproject,
            mapPath: '/Game/Maps/L_CartelBlock_Main',
            mapExists: false,
            editorBuilt: false,
            logPath: null,
            pbr,
            exitCode: buildRes.exitCode,
            durationMs: Date.now() - started,
            output: buildRes.output,
            warnings: extractPackageWarnings(buildRes.output),
            error: `Failed to compile ${moduleName}Editor before building map. ${diagnosePackageFailure(buildRes.exitCode, buildRes.output)}`,
          };
        }
        editorBuilt = true;
      }
    }

    if (!editorCmd) {
      throw new Error('Could not locate UnrealEditor-Cmd. Check your UE 5.9 Install Folder.');
    }
    if (!opts.runEditorCmd && !(await statIfExists(editorCmd)).isFile) {
      throw new Error(`UnrealEditor-Cmd not found at ${editorCmd}. Check your UE 5.9 Install Folder.`);
    }

    // Use -ExecutePythonScript (NOT -run=pythonscript) so LevelEditorSubsystem & EditorActorSubsystem are initialized.
    const scriptArg = scriptPath.replace(/\\/g, '/');
    const logArg = absLogPath.replace(/\\/g, '/');
    const args = [
      safeUproject,
      `-ExecutePythonScript=${scriptArg}`,
      '-unattended',
      '-nop4',
      '-nosplash',
      '-stdout',
      '-FullStdOutLogOutput',
      `-abslog=${logArg}`,
    ];
    updateLiveJob('Building /Game/Maps/L_CartelBlock_Main with photorealistic PBR materials…');
    const res = opts.runEditorCmd
      ? await opts.runEditorCmd(editorCmd, args)
      : await runProcessStreaming(
          editorCmd,
          args,
          300_000,
          'Building /Game/Maps/L_CartelBlock_Main with PBR textures…',
          { env: { CL_AUTO_QUIT: '1' } },
        );

    const mapExists = (await statIfExists(mapUmapPath)).isFile;
    let scriptResult: { ok?: boolean; error?: string; traceback?: string } | null = null;
    try {
      scriptResult = JSON.parse(await readTextAutoBom(resultJsonPath)) as {
        ok?: boolean;
        error?: string;
        traceback?: string;
      };
    } catch {
      scriptResult = null;
    }

    if (mapExists) {
      const engineIniPath = path.join(projectDir, 'Config', 'DefaultEngine.ini');
      let existingIni = '';
      try {
        existingIni = await fs.readFile(engineIniPath, 'utf8');
      } catch {
        // Fresh ini
      }
      const patchedIni = upsertIniKeysSimple(existingIni, '[/Script/EngineSettings.GameMapsSettings]', {
        EditorStartupMap: '/Game/Maps/L_CartelBlock_Main.L_CartelBlock_Main',
        GameDefaultMap: '/Game/Maps/L_CartelBlock_Main.L_CartelBlock_Main',
        GlobalDefaultGameMode: `/Script/${moduleName}.CartelGameMode`,
      });
      await fs.mkdir(path.dirname(engineIniPath), { recursive: true });
      await fs.writeFile(engineIniPath, patchedIni, 'utf8');
    }

    const ok = res.exitCode === 0 && mapExists && (scriptResult?.ok !== false);
    const logExcerpt = ok ? '' : await readRelevantLogTail(absLogPath);
    const combinedOutput = [
      scriptResult?.error ? `[Script Error] ${scriptResult.error}\n${scriptResult.traceback ?? ''}` : '',
      logExcerpt ? `[Saved/Logs/CartelLife_MapBuild.log]\n${logExcerpt}` : '',
      res.output ? `[stdout/stderr tail]\n${res.output}` : '',
    ].filter(Boolean).join('\n\n').slice(-9000);

    const baseWarnings = extractPackageWarnings(ok ? res.output : combinedOutput);
    const warnings = plotModels?.warning ? [plotModels.warning, ...baseWarnings] : baseWarnings;

    return {
      ok,
      uprojectPath: safeUproject,
      mapPath: '/Game/Maps/L_CartelBlock_Main',
      mapExists,
      editorBuilt,
      logPath: (await statIfExists(absLogPath)).isFile ? absLogPath : null,
      pbr,
      plotModels,
      exitCode: res.exitCode,
      durationMs: Date.now() - started,
      output: ok ? res.output : combinedOutput,
      warnings,
      error: ok
        ? null
        : scriptResult?.error
          ? `Map builder failed: ${scriptResult.error}`
          : diagnoseMapBuildFailure(res.exitCode, combinedOutput, mapExists, moduleName),
    };
  } finally {
    endLiveJob();
  }
}

