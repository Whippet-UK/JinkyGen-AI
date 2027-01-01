import React from 'react';
import type { SecondBrainEdgeKind, SecondBrainNode } from '../../types/secondBrain';
import { DEFAULT_THEME_CONFIG, type BrainThemeConfig, type NeonThemePreset } from './secondBrainHologram';

export type BrainColorMode = 'type' | 'heatmap' | 'size';
export type BrainLayoutMode = 'force' | 'tree';
export type DrawerSortMode = 'name' | 'size' | 'recent';

export interface SecondBrainDuplicateGroup {
  key: string;
  name: string;
  sizeBytes: number;
  nodes: SecondBrainNode[];
}

export interface SecondBrainStorageAudit {
  duplicates: SecondBrainDuplicateGroup[];
  largestFiles: SecondBrainNode[];
  totalDuplicateWasteBytes: number;
}

export interface SecondBrainStudioHandoff {
  studioLabel: string;
  hint: string;
}

export function sortAndFilterDrawerItems(
  items: SecondBrainNode[],
  sortMode: DrawerSortMode,
  filterText = '',
): SecondBrainNode[] {
  const q = filterText.trim().toLowerCase();
  const filtered = q ? items.filter((item) => item.name.toLowerCase().includes(q)) : items;
  return [...filtered].sort((a, b) => {
    // Keep subfolders grouped ahead of files when sorting alphabetically.
    if (sortMode === 'name') {
      if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
      return a.name.localeCompare(b.name);
    }
    if (sortMode === 'size') {
      const diff = (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0);
      if (diff !== 0) return diff;
      return a.name.localeCompare(b.name);
    }
    const ta = Date.parse(a.modifiedAt || '') || 0;
    const tb = Date.parse(b.modifiedAt || '') || 0;
    if (tb !== ta) return tb - ta;
    return a.name.localeCompare(b.name);
  });
}

export function findDuplicateAndLargeFiles(
  nodes: SecondBrainNode[],
  options?: { maxLarge?: number; maxDuplicates?: number },
): SecondBrainStorageAudit {
  const maxLarge = options?.maxLarge ?? 8;
  const maxDuplicates = options?.maxDuplicates ?? 8;
  const files = nodes.filter((node) => node.isFile && node.sizeBytes > 0);
  const largestFiles = [...files]
    .sort((a, b) => b.sizeBytes - a.sizeBytes)
    .slice(0, maxLarge);

  const byKey = new Map<string, SecondBrainNode[]>();
  for (const file of files) {
    const key = `${file.name.toLowerCase()}::${file.sizeBytes}`;
    const list = byKey.get(key);
    if (list) list.push(file);
    else byKey.set(key, [file]);
  }
  const duplicateGroups: SecondBrainDuplicateGroup[] = [];
  let totalDuplicateWasteBytes = 0;
  for (const [key, list] of byKey.entries()) {
    if (list.length < 2) continue;
    const waste = list[0].sizeBytes * (list.length - 1);
    totalDuplicateWasteBytes += waste;
    duplicateGroups.push({
      key,
      name: list[0].name,
      sizeBytes: list[0].sizeBytes,
      nodes: list,
    });
  }
  duplicateGroups.sort((a, b) => b.sizeBytes * (b.nodes.length - 1) - a.sizeBytes * (a.nodes.length - 1));
  return {
    duplicates: duplicateGroups.slice(0, maxDuplicates),
    largestFiles,
    totalDuplicateWasteBytes,
  };
}

export function getStudioHandoffForFile(fileName: string): SecondBrainStudioHandoff | null {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0) return null;
  const ext = fileName.slice(dot).toLowerCase();
  if (['.gguf', '.safetensors', '.ckpt'].includes(ext)) {
    return { studioLabel: 'Local Models', hint: 'Model weight file — check Hardware fit in Jinky or Render Studio.' };
  }
  if (['.png', '.jpg', '.jpeg', '.webp', '.bmp'].includes(ext)) {
    return { studioLabel: 'Image Studio', hint: 'Raster image — open or reference inside Image Studio / Asset Library.' };
  }
  if (['.wav', '.mp3', '.flac', '.ogg', '.m4a'].includes(ext)) {
    return { studioLabel: 'AudioDeck', hint: 'Audio file — use in Unified AudioDeck, Voice Generator, or Music Studio.' };
  }
  if (['.gif', '.mp4', '.webm', '.mov', '.apng'].includes(ext)) {
    return { studioLabel: 'GIF / Video Studio', hint: 'Motion clip — open in GIF Maker, Video Studio, or StreamInject.' };
  }
  if (['.glb', '.gltf', '.fbx', '.obj', '.blend'].includes(ext)) {
    return { studioLabel: 'Blender / C2C', hint: '3D asset — inspect in Blender or Couch to Cartel UE 5.9 pipeline.' };
  }
  if (ext === '.ics') {
    return { studioLabel: 'Local Knowledge', hint: 'Calendar snapshot — import in Jinky Local Knowledge.' };
  }
  return null;
}

export interface SecondBrainPrefs {
  themeConfig: BrainThemeConfig;
  activePresetId: NeonThemePreset['id'] | 'custom';
  colorMode: BrainColorMode;
  layoutMode: BrainLayoutMode;
  showHubLabels: boolean;
  showParticleFlow: boolean;
  autoRotate: boolean;
  showStarfield: boolean;
  enableBloom: boolean;
  isolateBranch: boolean;
  hiddenEdgeKinds: SecondBrainEdgeKind[];
  lastRootPath: string;
}

export interface SecondBrainBookmark {
  id: string;
  label: string;
  rootPath: string;
  maxNodes: number;
  maxDepth: number;
  layoutMode: BrainLayoutMode;
  colorMode: BrainColorMode;
  themeConfig: BrainThemeConfig;
  activePresetId: NeonThemePreset['id'] | 'custom';
  savedAt: string;
}

const PREFS_KEY = 'panelforge.secondBrain.prefs.v1';
const BOOKMARKS_KEY = 'panelforge.secondBrain.bookmarks.v1';
const MAX_BOOKMARKS = 12;

export function loadSecondBrainPrefs(): Partial<SecondBrainPrefs> {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Partial<SecondBrainPrefs>;
    if (!parsed || typeof parsed !== 'object') return {};
    const theme = parsed.themeConfig;
    const validTheme: BrainThemeConfig | undefined =
      theme && typeof theme === 'object'
        ? {
            folderNeonEdge: typeof theme.folderNeonEdge === 'string' ? theme.folderNeonEdge : DEFAULT_THEME_CONFIG.folderNeonEdge,
            pathlineColor: typeof theme.pathlineColor === 'string' ? theme.pathlineColor : DEFAULT_THEME_CONFIG.pathlineColor,
            fileCardAccent: typeof theme.fileCardAccent === 'string' ? theme.fileCardAccent : DEFAULT_THEME_CONFIG.fileCardAccent,
            glassOpacity: typeof theme.glassOpacity === 'number' ? Math.max(0.05, Math.min(0.85, theme.glassOpacity)) : DEFAULT_THEME_CONFIG.glassOpacity,
            neonGlowIntensity: typeof theme.neonGlowIntensity === 'number' ? Math.max(0.1, Math.min(1.5, theme.neonGlowIntensity)) : DEFAULT_THEME_CONFIG.neonGlowIntensity,
          }
        : undefined;
    return {
      ...parsed,
      themeConfig: validTheme,
      hiddenEdgeKinds: Array.isArray(parsed.hiddenEdgeKinds)
        ? parsed.hiddenEdgeKinds.filter((k): k is SecondBrainEdgeKind => ['contains', 'wikilink', 'import', 'tag'].includes(String(k)))
        : undefined,
    };
  } catch {
    return {};
  }
}

export function saveSecondBrainPrefs(prefs: SecondBrainPrefs): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

export function loadSecondBrainBookmarks(): SecondBrainBookmark[] {
  try {
    const raw = window.localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is SecondBrainBookmark => Boolean(item && typeof item.id === 'string' && typeof item.rootPath === 'string' && typeof item.label === 'string'))
      .slice(0, MAX_BOOKMARKS);
  } catch {
    return [];
  }
}

export function saveSecondBrainBookmarks(bookmarks: SecondBrainBookmark[]): void {
  try {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks.slice(0, MAX_BOOKMARKS)));
  } catch {
    // Ignore storage quota errors.
  }
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  // Tokenize **bold** and `code` cleanly without any raw HTML injection.
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={key++} className="font-semibold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code key={key++} className="rounded bg-slate-800/90 px-1 py-0.5 font-mono text-[8.5px] text-amber-200">
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export const SafeMarkdownPreview: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let inCode = false;
  let codeLines: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trimStart().startsWith('```')) {
      if (inCode) {
        blocks.push(
          <pre key={`code-${i}`} className="overflow-x-auto rounded border border-slate-800 bg-[#04070d] p-1.5 font-mono text-[8.5px] text-emerald-200">
            {codeLines.join('\n')}
          </pre>,
        );
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(line);
      continue;
    }
    if (/^###\s+/.test(line)) {
      blocks.push(<h4 key={i} className="pt-1 text-[9.5px] font-bold text-slate-100">{renderInlineMarkdown(line.replace(/^###\s+/, ''))}</h4>);
    } else if (/^##\s+/.test(line)) {
      blocks.push(<h3 key={i} className="pt-1 text-[10px] font-bold text-white">{renderInlineMarkdown(line.replace(/^##\s+/, ''))}</h3>);
    } else if (/^#\s+/.test(line)) {
      blocks.push(<h2 key={i} className="border-b border-slate-800 pb-0.5 pt-1 text-[11px] font-bold text-white">{renderInlineMarkdown(line.replace(/^#\s+/, ''))}</h2>);
    } else if (/^\s*[-*]\s+/.test(line)) {
      blocks.push(
        <div key={i} className="flex gap-1 pl-1 text-[9px] text-slate-200">
          <span className="text-slate-500">•</span>
          <span className="min-w-0 break-words">{renderInlineMarkdown(line.replace(/^\s*[-*]\s+/, ''))}</span>
        </div>,
      );
    } else if (/^\s*>\s+/.test(line)) {
      blocks.push(
        <blockquote key={i} className="border-l-2 border-slate-600 pl-1.5 text-[9px] italic text-slate-300">
          {renderInlineMarkdown(line.replace(/^\s*>\s+/, ''))}
        </blockquote>,
      );
    } else if (!line.trim()) {
      blocks.push(<div key={i} className="h-1" />);
    } else {
      blocks.push(<p key={i} className="break-words text-[9px] leading-relaxed text-slate-200">{renderInlineMarkdown(line)}</p>);
    }
  }
  if (inCode && codeLines.length > 0) {
    blocks.push(
      <pre key="code-end" className="overflow-x-auto rounded border border-slate-800 bg-[#04070d] p-1.5 font-mono text-[8.5px] text-emerald-200">
        {codeLines.join('\n')}
      </pre>,
    );
  }

  return <div className="max-h-40 space-y-1 overflow-auto rounded border border-slate-800 bg-[#050911] p-2 select-text">{blocks}</div>;
};
