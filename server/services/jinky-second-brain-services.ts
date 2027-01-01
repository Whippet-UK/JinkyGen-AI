import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import type { Express, Request } from 'express';
import type {
  SecondBrainBrowseEntry,
  SecondBrainBrowseResult,
  SecondBrainDrive,
  SecondBrainEdge,
  SecondBrainFileContent,
  SecondBrainGraph,
  SecondBrainNode,
  SecondBrainNodeType,
  SecondBrainRootPreset,
  SecondBrainSearchMatch,
  SecondBrainSearchResult,
} from '../../src/types/secondBrain';

const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.hg',
  '.svn',
  '.venv',
  'venv',
  'env',
  '__pycache__',
  '.mypy_cache',
  '.pytest_cache',
  'dist',
  'build',
  'out',
  '.next',
  '.nuxt',
  '.cache',
  '.parcel-cache',
  'coverage',
  'appdata',
  'application data',
  '$recycle.bin',
  'system volume information',
  'windows',
  'program files',
  'program files (x86)',
  'programdata',
  'recovery',
  'msocache',
  'perflogs',
  'proc',
  'sys',
  'dev',
  '.ssh',
  '.gnupg',
  '.aws',
  '.azure',
  '.kube',
  'library',
]);

const BROWSE_HIDDEN_DIRS = new Set([
  '$recycle.bin',
  'system volume information',
  '.ssh',
  '.gnupg',
  '.aws',
  '.azure',
  '.kube',
]);

const SENSITIVE_BASENAME_PATTERNS = [
  /^\.env(?!\.example$)/i,
  /^id_rsa/i,
  /^id_ed25519/i,
  /^id_ecdsa/i,
  /^authorized_keys$/i,
  /^known_hosts$/i,
  /^credentials(?:\.|$)/i,
  /^secrets?(?:\.|$)/i,
  /firebase-adminsdk/i,
  /^service[-_]?account/i,
];

const SENSITIVE_EXTENSIONS = new Set([
  '.pem',
  '.key',
  '.pfx',
  '.p12',
  '.kdbx',
  '.jks',
  '.keystore',
  '.ppk',
  '.der',
  '.crt',
]);

const NOTE_EXTENSIONS = new Set(['.md', '.mdx', '.txt', '.rst', '.org', '.rtf', '.pdf', '.doc', '.docx']);
const CODE_EXTENSIONS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.py', '.gd', '.cs', '.cpp', '.cc', '.c', '.h',
  '.hpp', '.rs', '.go', '.java', '.kt', '.swift', '.rb', '.php', '.lua', '.sh', '.ps1', '.bat',
  '.sql', '.html', '.htm', '.css', '.scss', '.sass', '.vue', '.svelte', '.glsl', '.hlsl', '.wgsl',
]);
const CONFIG_EXTENSIONS = new Set(['.json', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.xml', '.editorconfig', '.gitignore', '.example']);
const DATA_EXTENSIONS = new Set(['.csv', '.tsv', '.ndjson', '.jsonl', '.parquet', '.sqlite', '.db', '.ics']);
const MEDIA_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.ico', '.tif', '.tiff',
  '.mp4', '.mov', '.webm', '.mkv', '.avi', '.mp3', '.wav', '.ogg', '.flac', '.m4a',
  '.glb', '.gltf', '.fbx', '.obj', '.blend', '.uasset', '.umap', '.ttf', '.otf', '.woff', '.woff2',
]);

const TEXT_READ_EXTENSIONS = new Set([
  '.md', '.mdx', '.txt', '.rst', '.org', '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
  '.py', '.gd', '.cs', '.cpp', '.c', '.h', '.rs', '.go', '.java', '.kt', '.swift',
  '.rb', '.php', '.lua', '.sh', '.ps1', '.bat', '.sql', '.html', '.htm', '.css', '.scss',
  '.vue', '.svelte', '.json', '.yaml', '.yml', '.toml', '.ini', '.cfg', '.conf', '.xml',
  '.csv', '.tsv', '.ndjson', '.jsonl', '.svg', '.ics', '.glsl', '.hlsl', '.wgsl',
]);

const MAX_READ_BYTES = 64 * 1024;
const MAX_PARSE_BYTES = 48 * 1024;
const MAX_PARSED_FILES = 450;
const MAX_SEARCH_FILE_BYTES = 128 * 1024;
const MAX_SEARCH_FILES_SCANNED = 800;
const MAX_SEARCH_MATCHES = 40;
const MAX_ALLOWED_ROOTS = 24;

const MEDIA_MIME_TYPES = new Map<string, string>([
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.webp', 'image/webp'],
  ['.gif', 'image/gif'],
  ['.bmp', 'image/bmp'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
  ['.mp3', 'audio/mpeg'],
  ['.wav', 'audio/wav'],
  ['.ogg', 'audio/ogg'],
  ['.flac', 'audio/flac'],
  ['.m4a', 'audio/mp4'],
  ['.mp4', 'video/mp4'],
  ['.webm', 'video/webm'],
  ['.mov', 'video/quicktime'],
]);

function classifyFile(fileName: string, extension: string): SecondBrainNodeType {
  if (NOTE_EXTENSIONS.has(extension)) return 'note';
  if (CODE_EXTENSIONS.has(extension)) return 'code';
  if (CONFIG_EXTENSIONS.has(extension) || fileName.startsWith('.')) return 'config';
  if (DATA_EXTENSIONS.has(extension)) return 'data';
  if (MEDIA_EXTENSIONS.has(extension)) return 'media';
  return 'other';
}

function isSensitiveFile(fileName: string, extension: string): boolean {
  if (SENSITIVE_EXTENSIONS.has(extension)) return true;
  return SENSITIVE_BASENAME_PATTERNS.some((re) => re.test(fileName));
}

function isInsideRoot(candidateReal: string, rootReal: string): boolean {
  if (candidateReal === rootReal) return true;
  const sep = rootReal.endsWith(path.sep) ? '' : path.sep;
  return candidateReal.startsWith(rootReal + sep);
}

function safeRealPath(target: string): string | null {
  try {
    return fs.realpathSync(target);
  } catch {
    return null;
  }
}

function listAvailableDrives(): SecondBrainDrive[] {
  if (process.platform === 'win32') {
    const drives: SecondBrainDrive[] = [];
    for (let code = 65; code <= 90; code += 1) {
      const letter = String.fromCharCode(code);
      const drivePath = `${letter}:\\`;
      try {
        if (fs.existsSync(drivePath) && fs.statSync(drivePath).isDirectory()) {
          drives.push({ label: `${letter}:`, path: drivePath });
        }
      } catch {
        // Ignore unready optical/network drives.
      }
    }
    return drives;
  }
  const drives: SecondBrainDrive[] = [{ label: '/', path: '/' }];
  const home = safeRealPath(os.homedir());
  if (home && home !== '/') {
    drives.push({ label: 'Home', path: home });
  }
  return drives;
}

function safeExcerpt(text: string): string {
  const compact = text.replace(/\r/g, '').replace(/\s+/g, ' ').trim();
  return compact.slice(0, 220);
}

function extractTagsAndLinks(content: string): {
  wikilinks: string[];
  relImports: string[];
  tags: string[];
} {
  const wikilinks: string[] = [];
  const wikiRe = /\[\[([^\]|#]+)(?:[|#][^\]]*)?\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = wikiRe.exec(content)) !== null && wikilinks.length < 20) {
    const target = match[1].trim().toLowerCase();
    if (target) wikilinks.push(target);
  }

  const relImports: string[] = [];
  const importRe = /(?:from|import|require\()\s*['"](\.{1,2}\/[^'"]+)['"]/g;
  while ((match = importRe.exec(content)) !== null && relImports.length < 20) {
    relImports.push(match[1].trim());
  }

  const mdLinkRe = /\]\((\.{0,2}\/[^)#\s]+\.(?:md|mdx|txt|ts|tsx|js|jsx|json|py))\)/gi;
  while ((match = mdLinkRe.exec(content)) !== null && relImports.length < 30) {
    relImports.push(match[1].trim());
  }

  // Python relative imports: from .foo import bar / from ..pkg.sub import baz
  const pyRelImportRe = /^\s*from\s+(\.{1,3}[a-zA-Z0-9_.]*)\s+import\b/gm;
  while ((match = pyRelImportRe.exec(content)) !== null && relImports.length < 40) {
    const spec = match[1].trim();
    const dotMatch = spec.match(/^(\.+)(.*)$/);
    if (!dotMatch) continue;
    const dots = dotMatch[1].length;
    const mod = dotMatch[2].replace(/\./g, '/');
    const prefix = dots === 1 ? './' : '../'.repeat(dots - 1);
    if (mod) relImports.push(prefix + mod);
  }

  // C / C++ local includes: #include "local_header.h"
  const cppIncludeRe = /^\s*#\s*include\s*"([^"]+)"/gm;
  while ((match = cppIncludeRe.exec(content)) !== null && relImports.length < 45) {
    const inc = match[1].trim();
    if (inc && !inc.startsWith('/')) {
      relImports.push(inc.startsWith('.') ? inc : `./${inc}`);
    }
  }

  const tagSet = new Set<string>();
  const frontmatter = content.match(/^---\r?\n([\s\S]{0,1200}?)\r?\n---/);
  if (frontmatter) {
    const tagsLine = frontmatter[1].match(/^tags:\s*\[([^\]]+)\]/im);
    if (tagsLine) {
      for (const raw of tagsLine[1].split(',')) {
        const cleaned = raw.trim().replace(/^['"]|['"]$/g, '').toLowerCase();
        if (cleaned.length >= 2 && cleaned.length <= 28) tagSet.add(cleaned);
      }
    }
  }
  const hashTagRe = /(?:^|\s)#([a-z][a-z0-9_-]{2,24})\b/gi;
  while ((match = hashTagRe.exec(content)) !== null && tagSet.size < 8) {
    const tag = match[1].toLowerCase();
    if (tag !== 'include' && tag !== 'define' && tag !== 'region' && tag !== 'pragma') {
      tagSet.add(tag);
    }
  }

  return { wikilinks, relImports, tags: [...tagSet] };
}

function buildRootPresets(): SecondBrainRootPreset[] {
  const workspace = process.cwd();
  const home = os.homedir();
  const candidates: Array<{ id: string; label: string; target: string }> = [
    { id: 'workspace', label: 'JinkyGen AI Workspace', target: workspace },
    { id: 'home', label: 'Home Folder', target: home },
    { id: 'desktop', label: 'Desktop', target: path.join(home, 'Desktop') },
    { id: 'documents', label: 'Documents', target: path.join(home, 'Documents') },
    { id: 'downloads', label: 'Downloads', target: path.join(home, 'Downloads') },
    { id: 'pictures', label: 'Pictures', target: path.join(home, 'Pictures') },
    { id: 'videos', label: 'Videos', target: path.join(home, 'Videos') },
    { id: 'music', label: 'Music', target: path.join(home, 'Music') },
    { id: 'projects', label: 'Projects', target: path.join(home, 'Projects') },
  ];

  // Add every mounted drive on Windows (C:\, D:\, E:\, ...).
  if (process.platform === 'win32') {
    for (const drive of listAvailableDrives()) {
      candidates.push({ id: `drive-${drive.label[0].toLowerCase()}`, label: `${drive.label}\\ Drive`, target: drive.path });
    }
  }

  const presets: SecondBrainRootPreset[] = [];
  const seen = new Set<string>();
  for (const item of candidates) {
    const real = safeRealPath(item.target);
    let available = false;
    if (real) {
      try {
        available = fs.statSync(real).isDirectory();
      } catch {
        available = false;
      }
    }
    const key = (real ?? item.target).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    presets.push({
      id: item.id,
      label: item.label,
      path: real ?? item.target,
      available,
    });
  }
  return presets;
}

function scanDirectoryToGraph(rootReal: string, maxNodes: number, maxDepth: number): SecondBrainGraph {
  const nodes: SecondBrainNode[] = [];
  const edges: SecondBrainEdge[] = [];
  const edgeKeys = new Set<string>();
  const pathToId = new Map<string, string>();
  const stemToIds = new Map<string, string[]>();
  const parsedContents: Array<{ node: SecondBrainNode; wikilinks: string[]; relImports: string[]; tags: string[] }> = [];
  const tagToNodeIds = new Map<string, string[]>();

  let truncated = false;
  let totalFilesSeen = 0;

  const addEdge = (source: string, target: string, kind: SecondBrainEdge['kind']) => {
    if (source === target) return;
    const a = source < target ? source : target;
    const b = source < target ? target : source;
    const key = `${a}|${b}|${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ source, target, kind });
  };

  const rootStat = fs.statSync(rootReal);
  const rootLabel = path.basename(rootReal) || rootReal;
  const rootId = 'n0';
  const rootNode: SecondBrainNode = {
    id: rootId,
    name: rootLabel,
    path: rootReal,
    relativePath: '.',
    type: 'hub',
    sizeBytes: rootStat.size,
    modifiedAt: rootStat.mtime.toISOString(),
    depth: 0,
    parentId: null,
    degree: 0,
    isFile: false,
    extension: '',
  };
  nodes.push(rootNode);
  pathToId.set(rootReal.toLowerCase(), rootId);

  const queue: Array<{ dirPath: string; parentId: string; depth: number }> = [
    { dirPath: rootReal, parentId: rootId, depth: 0 },
  ];

  while (queue.length > 0 && nodes.length < maxNodes) {
    const current = queue.shift()!;
    if (current.depth >= maxDepth) continue;

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(current.dirPath, { withFileTypes: true });
    } catch {
      continue;
    }

    entries.sort((a, b) => {
      if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1;
      return a.name.localeCompare(b.name);
    });

    for (const entry of entries) {
      if (nodes.length >= maxNodes) {
        truncated = true;
        break;
      }
      if (entry.isSymbolicLink()) continue;

      const entryName = entry.name;
      const lowerName = entryName.toLowerCase();
      if (entry.isDirectory()) {
        if (SKIP_DIRS.has(lowerName) || (lowerName.startsWith('.') && lowerName !== '.github')) continue;
        const fullPath = path.join(current.dirPath, entryName);
        const real = safeRealPath(fullPath);
        if (!real || !isInsideRoot(real, rootReal)) continue;

        let stat: fs.Stats;
        try {
          stat = fs.statSync(real);
        } catch {
          continue;
        }
        const id = `n${nodes.length}`;
        const rel = path.relative(rootReal, real).replace(/\\/g, '/');
        const folderNode: SecondBrainNode = {
          id,
          name: entryName,
          path: real,
          relativePath: rel,
          type: current.depth === 0 ? 'hub' : 'folder',
          sizeBytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          depth: current.depth + 1,
          parentId: current.parentId,
          degree: 0,
          isFile: false,
          extension: '',
        };
        nodes.push(folderNode);
        pathToId.set(real.toLowerCase(), id);
        addEdge(current.parentId, id, 'contains');
        queue.push({ dirPath: real, parentId: id, depth: current.depth + 1 });
      } else if (entry.isFile()) {
        totalFilesSeen += 1;
        const ext = path.extname(entryName).toLowerCase();
        if (isSensitiveFile(entryName, ext)) continue;

        const fullPath = path.join(current.dirPath, entryName);
        const real = safeRealPath(fullPath);
        if (!real || !isInsideRoot(real, rootReal)) continue;

        let stat: fs.Stats;
        try {
          stat = fs.statSync(real);
        } catch {
          continue;
        }
        const id = `n${nodes.length}`;
        const rel = path.relative(rootReal, real).replace(/\\/g, '/');
        const nodeType = classifyFile(entryName, ext);
        const fileNode: SecondBrainNode = {
          id,
          name: entryName,
          path: real,
          relativePath: rel,
          type: nodeType,
          sizeBytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          depth: current.depth + 1,
          parentId: current.parentId,
          degree: 0,
          isFile: true,
          extension: ext,
        };
        nodes.push(fileNode);
        pathToId.set(real.toLowerCase(), id);
        const stem = path.basename(entryName, ext).toLowerCase();
        if (stem.length >= 2) {
          const list = stemToIds.get(stem) ?? [];
          list.push(id);
          stemToIds.set(stem, list);
        }
        addEdge(current.parentId, id, 'contains');

        if (
          parsedContents.length < MAX_PARSED_FILES &&
          stat.size > 0 &&
          stat.size <= 512 * 1024 &&
          (nodeType === 'note' || nodeType === 'code') &&
          TEXT_READ_EXTENSIONS.has(ext)
        ) {
          try {
            const fd = fs.openSync(real, 'r');
            const buf = Buffer.alloc(Math.min(stat.size, MAX_PARSE_BYTES));
            const bytesRead = fs.readSync(fd, buf, 0, buf.length, 0);
            fs.closeSync(fd);
            const text = buf.subarray(0, bytesRead).toString('utf8');
            if (!text.includes('\0')) {
              const extracted = extractTagsAndLinks(text);
              fileNode.excerpt = safeExcerpt(text);
              if (extracted.tags.length > 0) {
                fileNode.tags = extracted.tags;
                for (const tag of extracted.tags) {
                  const list = tagToNodeIds.get(tag) ?? [];
                  list.push(id);
                  tagToNodeIds.set(tag, list);
                }
              }
              parsedContents.push({ node: fileNode, ...extracted });
            }
          } catch {
            // Skip unreadable file cleanly.
          }
        }
      }
    }
  }

  const tryExts = [
    '',
    '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs',
    '.md', '.txt',
    '.py', '/__init__.py',
    '.h', '.hpp', '.hh', '.c', '.cpp', '.cc',
    '/index.ts', '/index.tsx', '/index.js',
  ];
  for (const item of parsedContents) {
    const dir = path.dirname(item.node.path);
    for (const relRef of item.relImports) {
      const cleaned = relRef.replace(/\.(js|jsx)$/i, '');
      for (const candidate of [relRef, cleaned]) {
        let linked = false;
        for (const ext of tryExts) {
          const resolved = path.resolve(dir, candidate + ext).toLowerCase();
          const targetId = pathToId.get(resolved);
          if (targetId && targetId !== item.node.id) {
            addEdge(item.node.id, targetId, 'import');
            linked = true;
            break;
          }
        }
        if (linked) break;
      }
    }

    for (const wiki of item.wikilinks) {
      const matches = stemToIds.get(wiki);
      if (matches && matches.length > 0) {
        addEdge(item.node.id, matches[0], 'wikilink');
      }
    }
  }

  for (const [, ids] of tagToNodeIds) {
    if (ids.length < 2 || ids.length > 10) continue;
    const anchor = ids[0];
    for (let i = 1; i < ids.length; i += 1) {
      addEdge(anchor, ids[i], 'tag');
    }
  }

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  for (const edge of edges) {
    const src = nodeMap.get(edge.source);
    const dst = nodeMap.get(edge.target);
    if (src) src.degree += 1;
    if (dst) dst.degree += 1;
  }

  const typeCounts: Record<SecondBrainNodeType, number> = {
    hub: 0,
    folder: 0,
    note: 0,
    code: 0,
    config: 0,
    data: 0,
    media: 0,
    other: 0,
  };
  for (const node of nodes) {
    typeCounts[node.type] += 1;
  }

  const hubs = [...nodes]
    .sort((a, b) => b.degree - a.degree || a.depth - b.depth)
    .slice(0, 10)
    .map((node) => ({
      id: node.id,
      name: node.name,
      relativePath: node.relativePath,
      degree: node.degree,
      type: node.type,
    }));

  return {
    rootPath: rootReal,
    rootLabel,
    scannedAt: new Date().toISOString(),
    truncated,
    totalFilesSeen,
    nodes,
    edges,
    typeCounts,
    hubs,
  };
}

export function registerJinkySecondBrainServices(
  app: Express,
  options: { isLocalRequest: (req: Request) => boolean },
): void {
  const { isLocalRequest } = options;
  const approvedRoots = new Set<string>();

  const rememberRoot = (realPath: string) => {
    approvedRoots.delete(realPath);
    approvedRoots.add(realPath);
    while (approvedRoots.size > MAX_ALLOWED_ROOTS) {
      const oldest = approvedRoots.values().next().value;
      if (oldest) approvedRoots.delete(oldest);
      else break;
    }
  };

  app.get('/api/jinky/second-brain/roots', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    return res.json({
      roots: buildRootPresets(),
      drives: listAvailableDrives(),
      homeDir: os.homedir(),
      platform: process.platform,
    });
  });

  app.get('/api/jinky/second-brain/drives', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    return res.json({ drives: listAvailableDrives(), platform: process.platform });
  });

  app.post('/api/jinky/second-brain/browse', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawDir = typeof req.body?.dirPath === 'string' && req.body.dirPath.trim()
      ? req.body.dirPath.trim()
      : os.homedir();

    const realDir = safeRealPath(path.resolve(rawDir));
    if (!realDir) {
      return res.status(400).json({ error: `Folder not found: ${rawDir}` });
    }
    try {
      const stat = fs.statSync(realDir);
      if (!stat.isDirectory()) {
        return res.status(400).json({ error: 'Selected path is not a folder.' });
      }
      const entries = fs.readdirSync(realDir, { withFileTypes: true });
      const folders: SecondBrainBrowseEntry[] = [];
      for (const entry of entries) {
        if (entry.isSymbolicLink() || !entry.isDirectory()) continue;
        const lower = entry.name.toLowerCase();
        if (BROWSE_HIDDEN_DIRS.has(lower)) continue;
        const childPath = path.join(realDir, entry.name);
        folders.push({ name: entry.name, path: childPath });
      }
      folders.sort((a, b) => a.name.localeCompare(b.name));

      const parsed = path.parse(realDir);
      const isRoot = realDir === parsed.root;
      const parentPath = isRoot ? null : path.dirname(realDir);
      const result: SecondBrainBrowseResult = {
        currentPath: realDir,
        parentPath,
        drives: listAvailableDrives(),
        folders: folders.slice(0, 300),
      };
      return res.json(result);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to browse this folder.',
      });
    }
  });

  app.post('/api/jinky/second-brain/scan', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawRoot = typeof req.body?.rootPath === 'string' && req.body.rootPath.trim()
      ? req.body.rootPath.trim()
      : process.cwd();
    const requestedMaxNodes = Number(req.body?.maxNodes);
    const requestedMaxDepth = Number(req.body?.maxDepth);
    const maxNodes = Number.isFinite(requestedMaxNodes)
      ? Math.max(50, Math.min(1000, Math.round(requestedMaxNodes)))
      : 420;
    const maxDepth = Number.isFinite(requestedMaxDepth)
      ? Math.max(1, Math.min(8, Math.round(requestedMaxDepth)))
      : 5;

    const realRoot = safeRealPath(path.resolve(rawRoot));
    if (!realRoot) {
      return res.status(400).json({ error: `Folder not found: ${rawRoot}` });
    }
    try {
      const stat = fs.statSync(realRoot);
      if (!stat.isDirectory()) {
        return res.status(400).json({ error: 'The selected path is not a folder.' });
      }
      const graph = scanDirectoryToGraph(realRoot, maxNodes, maxDepth);
      rememberRoot(realRoot);
      return res.json(graph);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Failed to scan the selected folder.',
      });
    }
  });

  app.post('/api/jinky/second-brain/read', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawRoot = typeof req.body?.rootPath === 'string' ? req.body.rootPath.trim() : '';
    const rawFile = typeof req.body?.filePath === 'string' ? req.body.filePath.trim() : '';
    if (!rawRoot || !rawFile) {
      return res.status(400).json({ error: 'Both rootPath and filePath are required.' });
    }

    const rootReal = safeRealPath(path.resolve(rawRoot));
    if (!rootReal || !approvedRoots.has(rootReal)) {
      return res.status(403).json({ error: 'Scan this folder first before reading files from it.' });
    }
    const targetReal = safeRealPath(path.resolve(rawFile));
    if (!targetReal || !isInsideRoot(targetReal, rootReal) || targetReal === rootReal) {
      return res.status(403).json({ error: 'Requested file is outside the scanned folder.' });
    }

    const fileName = path.basename(targetReal);
    const ext = path.extname(fileName).toLowerCase();
    if (isSensitiveFile(fileName, ext)) {
      return res.status(403).json({ error: 'Sensitive credential or key files are hidden for safety.' });
    }

    try {
      const stat = fs.statSync(targetReal);
      if (!stat.isFile()) {
        return res.status(400).json({ error: 'Selected item is not a file.' });
      }
      const relativePath = path.relative(rootReal, targetReal).replace(/\\/g, '/');
      if (!TEXT_READ_EXTENSIONS.has(ext) && stat.size > 0) {
        const result: SecondBrainFileContent = {
          path: targetReal,
          relativePath,
          name: fileName,
          sizeBytes: stat.size,
          modifiedAt: stat.mtime.toISOString(),
          extension: ext,
          isText: false,
          truncated: false,
          content: '',
        };
        return res.json(result);
      }

      const fd = fs.openSync(targetReal, 'r');
      const toRead = Math.min(stat.size, MAX_READ_BYTES);
      const buf = Buffer.alloc(toRead);
      const bytesRead = toRead > 0 ? fs.readSync(fd, buf, 0, toRead, 0) : 0;
      fs.closeSync(fd);
      const text = buf.subarray(0, bytesRead).toString('utf8');
      const isBinary = text.includes('\0');
      const result: SecondBrainFileContent = {
        path: targetReal,
        relativePath,
        name: fileName,
        sizeBytes: stat.size,
        modifiedAt: stat.mtime.toISOString(),
        extension: ext,
        isText: !isBinary,
        truncated: !isBinary && stat.size > MAX_READ_BYTES,
        content: isBinary ? '' : text,
      };
      return res.json(result);
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to read this file.',
      });
    }
  });

  app.post('/api/jinky/second-brain/search', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawRoot = typeof req.body?.rootPath === 'string' ? req.body.rootPath.trim() : '';
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!rawRoot) return res.status(400).json({ error: 'rootPath is required.' });
    if (rawQuery.length < 2) return res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    if (rawQuery.length > 160) return res.status(400).json({ error: 'Search query is too long.' });

    const rootReal = safeRealPath(path.resolve(rawRoot));
    if (!rootReal || !approvedRoots.has(rootReal)) {
      return res.status(403).json({ error: 'Scan this folder first before searching its contents.' });
    }

    const q = rawQuery.toLowerCase();
    const matches: SecondBrainSearchMatch[] = [];
    let scannedFiles = 0;
    let truncated = false;
    const queue: Array<{ dirPath: string; depth: number }> = [{ dirPath: rootReal, depth: 0 }];

    while (queue.length > 0 && matches.length < MAX_SEARCH_MATCHES && scannedFiles < MAX_SEARCH_FILES_SCANNED) {
      const current = queue.shift()!;
      if (current.depth > 7) continue;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(current.dirPath, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (matches.length >= MAX_SEARCH_MATCHES || scannedFiles >= MAX_SEARCH_FILES_SCANNED) {
          truncated = true;
          break;
        }
        if (entry.isSymbolicLink()) continue;
        const lowerName = entry.name.toLowerCase();
        if (entry.isDirectory()) {
          if (SKIP_DIRS.has(lowerName) || (lowerName.startsWith('.') && lowerName !== '.github')) continue;
          const childReal = safeRealPath(path.join(current.dirPath, entry.name));
          if (!childReal || !isInsideRoot(childReal, rootReal)) continue;
          if (lowerName.includes(q)) {
            let stat: fs.Stats | null = null;
            try { stat = fs.statSync(childReal); } catch { stat = null; }
            if (stat) {
              matches.push({
                path: childReal,
                relativePath: path.relative(rootReal, childReal).replace(/\\/g, '/'),
                name: entry.name,
                isFile: false,
                lineNumber: null,
                snippet: 'Folder name match',
                sizeBytes: stat.size,
                modifiedAt: stat.mtime.toISOString(),
                matchKind: 'name',
              });
            }
          }
          queue.push({ dirPath: childReal, depth: current.depth + 1 });
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (isSensitiveFile(entry.name, ext)) continue;
          const fileReal = safeRealPath(path.join(current.dirPath, entry.name));
          if (!fileReal || !isInsideRoot(fileReal, rootReal)) continue;
          let stat: fs.Stats;
          try { stat = fs.statSync(fileReal); } catch { continue; }
          scannedFiles += 1;
          const rel = path.relative(rootReal, fileReal).replace(/\\/g, '/');

          if (lowerName.includes(q) || rel.toLowerCase().includes(q)) {
            matches.push({
              path: fileReal,
              relativePath: rel,
              name: entry.name,
              isFile: true,
              lineNumber: null,
              snippet: 'File name match',
              sizeBytes: stat.size,
              modifiedAt: stat.mtime.toISOString(),
              matchKind: 'name',
            });
            continue;
          }

          if (stat.size <= 0 || stat.size > MAX_SEARCH_FILE_BYTES || !TEXT_READ_EXTENSIONS.has(ext)) continue;
          try {
            const fd = fs.openSync(fileReal, 'r');
            const toRead = Math.min(stat.size, MAX_SEARCH_FILE_BYTES);
            const buf = Buffer.alloc(toRead);
            const bytesRead = fs.readSync(fd, buf, 0, toRead, 0);
            fs.closeSync(fd);
            const text = buf.subarray(0, bytesRead).toString('utf8');
            if (text.includes('\0')) continue;
            const lowerText = text.toLowerCase();
            const hitIdx = lowerText.indexOf(q);
            if (hitIdx === -1) continue;
            const before = text.slice(0, hitIdx);
            const lineNumber = before.split('\n').length;
            const lineStart = Math.max(0, text.lastIndexOf('\n', hitIdx - 1) + 1);
            const lineEndRaw = text.indexOf('\n', hitIdx);
            const lineEnd = lineEndRaw === -1 ? text.length : lineEndRaw;
            const lineText = text.slice(lineStart, lineEnd).replace(/\s+/g, ' ').trim();
            matches.push({
              path: fileReal,
              relativePath: rel,
              name: entry.name,
              isFile: true,
              lineNumber,
              snippet: lineText.slice(0, 180),
              sizeBytes: stat.size,
              modifiedAt: stat.mtime.toISOString(),
              matchKind: 'content',
            });
          } catch {
            // Skip unreadable file cleanly.
          }
        }
      }
    }

    const result: SecondBrainSearchResult = {
      rootPath: rootReal,
      query: rawQuery,
      scannedFiles,
      truncated,
      matches,
    };
    return res.json(result);
  });

  app.get('/api/jinky/second-brain/media', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawRoot = typeof req.query?.rootPath === 'string' ? req.query.rootPath.trim() : '';
    const rawFile = typeof req.query?.filePath === 'string' ? req.query.filePath.trim() : '';
    if (!rawRoot || !rawFile) {
      return res.status(400).json({ error: 'Both rootPath and filePath are required.' });
    }
    const rootReal = safeRealPath(path.resolve(rawRoot));
    if (!rootReal || !approvedRoots.has(rootReal)) {
      return res.status(403).json({ error: 'Scan this folder first before previewing media.' });
    }
    const targetReal = safeRealPath(path.resolve(rawFile));
    if (!targetReal || !isInsideRoot(targetReal, rootReal) || targetReal === rootReal) {
      return res.status(403).json({ error: 'Requested file is outside the scanned folder.' });
    }
    const fileName = path.basename(targetReal);
    const ext = path.extname(fileName).toLowerCase();
    if (isSensitiveFile(fileName, ext)) {
      return res.status(403).json({ error: 'Sensitive files are hidden for safety.' });
    }
    const mime = MEDIA_MIME_TYPES.get(ext);
    if (!mime) {
      return res.status(415).json({ error: 'Media preview is only supported for safe image, audio, and video formats.' });
    }
    try {
      const stat = fs.statSync(targetReal);
      if (!stat.isFile()) return res.status(400).json({ error: 'Selected item is not a file.' });
      res.setHeader('Content-Type', mime);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=30');
      const stream = fs.createReadStream(targetReal);
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).json({ error: 'Unable to stream media file.' });
        else res.end();
      });
      stream.pipe(res);
      return;
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to preview media file.',
      });
    }
  });

  // Lightweight bounded mtime snapshot tracker per approved root for live 3D edit pulsing.
  const rootMtimeSnapshots = new Map<string, Map<string, number>>();
  const MAX_WATCH_FILES = 600;
  const MAX_WATCH_DEPTH = 6;

  app.get('/api/jinky/second-brain/recent-changes', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawRoot = typeof req.query?.rootPath === 'string' ? req.query.rootPath.trim() : '';
    if (!rawRoot) return res.status(400).json({ error: 'rootPath is required.' });
    const rootReal = safeRealPath(path.resolve(rawRoot));
    if (!rootReal || !approvedRoots.has(rootReal)) {
      return res.status(403).json({ error: 'Scan this folder first before watching changes.' });
    }
    const previous = rootMtimeSnapshots.get(rootReal);
    const next = new Map<string, number>();
    const changedPaths: string[] = [];
    const stack: Array<{ dir: string; depth: number }> = [{ dir: rootReal, depth: 0 }];
    let scanned = 0;

    while (stack.length > 0 && scanned < MAX_WATCH_FILES) {
      const current = stack.pop()!;
      let entries: fs.Dirent[];
      try {
        entries = fs.readdirSync(current.dir, { withFileTypes: true });
      } catch {
        continue;
      }
      for (const entry of entries) {
        if (scanned >= MAX_WATCH_FILES) break;
        if (entry.isSymbolicLink()) continue;
        const lower = entry.name.toLowerCase();
        if (entry.isDirectory()) {
          if (current.depth < MAX_WATCH_DEPTH && !SKIP_DIRS.has(lower)) {
            const dirReal = safeRealPath(path.join(current.dir, entry.name));
            if (dirReal && isInsideRoot(dirReal, rootReal)) {
              stack.push({ dir: dirReal, depth: current.depth + 1 });
            }
          }
          continue;
        }
        if (!entry.isFile()) continue;
        const ext = path.extname(entry.name).toLowerCase();
        if (isSensitiveFile(entry.name, ext)) continue;
        const fullPath = path.join(current.dir, entry.name);
        try {
          const mtimeMs = fs.statSync(fullPath).mtimeMs;
          scanned += 1;
          next.set(fullPath, mtimeMs);
          if (previous) {
            const prevTime = previous.get(fullPath);
            if (prevTime === undefined || Math.abs(mtimeMs - prevTime) > 10) {
              changedPaths.push(fullPath);
            }
          }
        } catch {
          // Ignore transient files deleted mid-scan.
        }
      }
    }
    rootMtimeSnapshots.set(rootReal, next);
    return res.json({
      rootPath: rootReal,
      checkedAt: new Date().toISOString(),
      initialized: Boolean(previous),
      changedPaths,
      scannedFiles: scanned,
    });
  });

  app.post('/api/jinky/second-brain/reveal', (req, res) => {
    if (!isLocalRequest(req)) return res.status(403).json({ error: 'Local access only.' });
    const rawRoot = typeof req.body?.rootPath === 'string' ? req.body.rootPath.trim() : '';
    const rawFile = typeof req.body?.filePath === 'string' ? req.body.filePath.trim() : '';
    if (!rawRoot || !rawFile) {
      return res.status(400).json({ error: 'Both rootPath and filePath are required.' });
    }
    const rootReal = safeRealPath(path.resolve(rawRoot));
    if (!rootReal || !approvedRoots.has(rootReal)) {
      return res.status(403).json({ error: 'Scan this folder first before revealing files.' });
    }
    const targetReal = safeRealPath(path.resolve(rawFile));
    if (!targetReal || !isInsideRoot(targetReal, rootReal)) {
      return res.status(403).json({ error: 'Target is outside the scanned folder.' });
    }
    const fileName = path.basename(targetReal);
    const ext = path.extname(fileName).toLowerCase();
    if (isSensitiveFile(fileName, ext)) {
      return res.status(403).json({ error: 'Sensitive files are hidden for safety.' });
    }
    try {
      const stat = fs.statSync(targetReal);
      const isDir = stat.isDirectory();
      if (process.platform === 'win32') {
        const args = isDir ? [targetReal] : [`/select,${targetReal}`];
        execFile('explorer.exe', args, { windowsHide: false }, () => undefined);
      } else if (process.platform === 'darwin') {
        const args = isDir ? [targetReal] : ['-R', targetReal];
        execFile('open', args, () => undefined);
      } else {
        const openTarget = isDir ? targetReal : path.dirname(targetReal);
        execFile('xdg-open', [openTarget], () => undefined);
      }
      return res.json({ ok: true, revealed: targetReal, platform: process.platform });
    } catch (error) {
      return res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to reveal this item.',
      });
    }
  });
}
