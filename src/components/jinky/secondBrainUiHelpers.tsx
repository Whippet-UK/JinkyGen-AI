import React from 'react';
import type { SecondBrainEdgeKind } from '../../types/secondBrain';
import { DEFAULT_THEME_CONFIG, type BrainThemeConfig, type NeonThemePreset } from './secondBrainHologram';

export type BrainColorMode = 'type' | 'heatmap' | 'size';
export type BrainLayoutMode = 'force' | 'tree';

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
