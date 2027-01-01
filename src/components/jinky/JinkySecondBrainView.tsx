import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  ArrowUp,
  Bookmark,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Code,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  HardDrive,
  History,
  Layers,
  LocateFixed,
  MessageSquare,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  SecondBrainBrowseResult,
  SecondBrainDrive,
  SecondBrainEdgeKind,
  SecondBrainFileContent,
  SecondBrainGraph,
  SecondBrainNode,
  SecondBrainNodeType,
  SecondBrainRootPreset,
  SecondBrainSearchResult,
} from '../../types/secondBrain';
import {
  buildHierarchicalBrainLayout,
  buildInitialBrainLayout,
  computeFolderRecursiveSizes,
  findShortestBrainPath,
  runBrainForceIterations,
  type BrainLayoutVec3,
} from './secondBrainForceLayout';
import {
  DEFAULT_THEME_CONFIG,
  FOLDER_BACK_Z,
  FOLDER_FRONT_REST_Z,
  FOLDER_H,
  FOLDER_TAB_H,
  NEON_THEME_PRESETS,
  buildFileNodeVisual,
  buildFolderNodeVisual,
  createSharedHologramAssets,
  isHeavyModelFile,
  isRecentlyModified,
  type BrainNodeVisual,
  type BrainThemeConfig,
  type NeonThemePreset,
} from './secondBrainHologram';
import {
  SafeMarkdownPreview,
  findDuplicateAndLargeFiles,
  getStudioHandoffForFile,
  loadSecondBrainBookmarks,
  loadSecondBrainPrefs,
  saveSecondBrainBookmarks,
  saveSecondBrainPrefs,
  sortAndFilterDrawerItems,
  type BrainColorMode,
  type BrainLayoutMode,
  type DrawerSortMode,
  type SecondBrainBookmark,
} from './secondBrainUiHelpers';

interface JinkySecondBrainViewProps {
  onClose: () => void;
  onAskJinkyAboutNode?: (prompt: string) => void;
  onActivity?: (title: string, detail?: string, tone?: 'normal' | 'success' | 'error') => void;
  useMic?: boolean;
  voiceSpeaking?: boolean;
  onToggleMic?: () => void;
}

const EDGE_KIND_META: Array<{ kind: SecondBrainEdgeKind; label: string; color: string }> = [
  { kind: 'contains', label: 'Contains', color: '#ef4444' },
  { kind: 'wikilink', label: 'Wikilink', color: '#2dd4bf' },
  { kind: 'import', label: 'Import', color: '#3b82f6' },
  { kind: 'tag', label: 'Tag', color: '#facc15' },
];

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg', '.ico']);
const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);
const MARKDOWN_EXTS = new Set(['.md', '.mdx']);
const RECENT_ACTIVITY_COLOR = '#38bdf8';
const DRAWER_PAGE_SIZE = 24;
const DRAWER_COL_STEP = 2.65;
const DRAWER_ROW_STEP = 1.95;

function computeDrawerGridDims(itemCount: number): { cols: number; rows: number } {
  if (itemCount <= 0) return { cols: 1, rows: 1 };
  const cols = Math.min(6, Math.max(2, Math.ceil(Math.sqrt(itemCount * 1.45))));
  const rows = Math.ceil(itemCount / cols);
  return { cols, rows };
}

const NODE_TYPE_META: Array<{ type: SecondBrainNodeType; label: string; color: string }> = [
  { type: 'hub', label: 'Hubs', color: '#f8fafc' },
  { type: 'folder', label: 'Folders', color: '#FF0000' },
  { type: 'note', label: 'Notes', color: '#2dd4bf' },
  { type: 'code', label: 'Code', color: '#3b82f6' },
  { type: 'config', label: 'Config', color: '#facc15' },
  { type: 'data', label: 'Data', color: '#f472b6' },
  { type: 'media', label: 'Media', color: '#a78bfa' },
  { type: 'other', label: 'Files', color: '#F79C5F' },
];

const NODE_TYPE_COLORS = new Map<SecondBrainNodeType, string>(
  NODE_TYPE_META.map((item) => [item.type, item.color]),
);

const _tmpVec = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _tmpFileColor = new THREE.Color();
const _tmpPathColor = new THREE.Color();
const _dimEdgeColor = new THREE.Color('#1c1018');
const _shortestPathColor = new THREE.Color('#fde047');

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${Math.max(0, Math.round(bytes || 0))} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function getMediaKind(extension: string): 'image' | 'audio' | 'video' | null {
  const ext = extension.toLowerCase();
  const normalized = ext.startsWith('.') ? ext : `.${ext}`;
  if (IMAGE_EXTS.has(normalized)) return 'image';
  if (AUDIO_EXTS.has(normalized)) return 'audio';
  if (VIDEO_EXTS.has(normalized)) return 'video';
  return null;
}

function isMarkdownExt(extension: string): boolean {
  const ext = extension.toLowerCase();
  const normalized = ext.startsWith('.') ? ext : `.${ext}`;
  return MARKDOWN_EXTS.has(normalized);
}

function heatmapHex(ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio));
  if (t < 0.35) return '#2563eb';
  if (t < 0.65) return '#22d3ee';
  if (t < 0.85) return '#facc15';
  return '#fb7185';
}

function diskSizeHex(bytes: number, maxBytes: number): string {
  if (bytes <= 0 || maxBytes <= 0) return '#334155';
  // Logarithmic scale so small notes vs multi-GB .gguf models both stay distinguishable.
  const ratio = Math.log10(bytes + 1) / Math.max(1, Math.log10(maxBytes + 1));
  if (ratio < 0.32) return '#2dd4bf';
  if (ratio < 0.58) return '#38bdf8';
  if (ratio < 0.78) return '#facc15';
  if (ratio < 0.90) return '#f97316';
  return '#ff0055';
}

function createHubLabelSprite(text: string, emphasize: boolean, maxAnisotropy: number): THREE.Sprite {
  const label = text.length > 26 ? text.slice(0, 25) + '…' : text;
  const canvas = document.createElement('canvas');
  const fontSize = emphasize ? 34 : 26;
  const ctx = canvas.getContext('2d')!;
  ctx.font = `${emphasize ? '700' : '600'} ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  const textWidth = Math.ceil(ctx.measureText(label).width);
  canvas.width = Math.max(64, textWidth + 32);
  canvas.height = fontSize + 20;
  ctx.font = `${emphasize ? '700' : '600'} ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(4, 7, 13, 0.94)';
  ctx.strokeText(label, canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = emphasize ? '#ffffff' : '#e2e8f0';
  ctx.fillText(label, canvas.width / 2, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(material);
  const scale = emphasize ? 0.095 : 0.070;
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  sprite.renderOrder = 22;
  return sprite;
}

export const JinkySecondBrainView: React.FC<JinkySecondBrainViewProps> = ({
  onClose,
  onAskJinkyAboutNode,
  onActivity,
  useMic = false,
  voiceSpeaking = false,
  onToggleMic,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const initialPrefs = useMemo(() => loadSecondBrainPrefs(), []);
  const [roots, setRoots] = useState<SecondBrainRootPreset[]>([]);
  const [drives, setDrives] = useState<SecondBrainDrive[]>([]);
  const [rootInput, setRootInput] = useState(() => initialPrefs.lastRootPath ?? '');
  const [maxNodes, setMaxNodes] = useState(420);
  const [maxDepth, setMaxDepth] = useState(5);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [browseResult, setBrowseResult] = useState<SecondBrainBrowseResult | null>(null);
  const [browseLoading, setBrowseLoading] = useState(false);
  const [browseError, setBrowseError] = useState<string | null>(null);
  const [graph, setGraph] = useState<SecondBrainGraph | null>(null);
  const [loading, setLoading] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState<'names' | 'content'>('names');
  const [contentSearchResults, setContentSearchResults] = useState<SecondBrainSearchResult | null>(null);
  const [contentSearchLoading, setContentSearchLoading] = useState(false);
  const [contentSearchError, setContentSearchError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pathEndId, setPathEndId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<SecondBrainFileContent | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [markdownRaw, setMarkdownRaw] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const [repel, setRepel] = useState(145);
  const [linkLength, setLinkLength] = useState(20);
  const [showHubLabels, setShowHubLabels] = useState(initialPrefs.showHubLabels ?? true);
  const [showParticleFlow, setShowParticleFlow] = useState(initialPrefs.showParticleFlow ?? true);
  const [autoRotate, setAutoRotate] = useState(initialPrefs.autoRotate ?? true);
  const [showStarfield, setShowStarfield] = useState(initialPrefs.showStarfield ?? true);
  const [enableBloom, setEnableBloom] = useState(initialPrefs.enableBloom ?? true);
  const [isolateBranch, setIsolateBranch] = useState(initialPrefs.isolateBranch ?? false);
  const [themeConfig, setThemeConfig] = useState<BrainThemeConfig>(() => ({
    ...DEFAULT_THEME_CONFIG,
    ...(initialPrefs.themeConfig ?? {}),
  }));
  const [activePresetId, setActivePresetId] = useState<NeonThemePreset['id'] | 'custom'>(
    initialPrefs.activePresetId ?? 'crimson',
  );
  const [openFolderIds, setOpenFolderIds] = useState<Set<string>>(() => new Set());
  const [drawerPage, setDrawerPage] = useState(0);
  const [drawerFilter, setDrawerFilter] = useState('');
  const [drawerSort, setDrawerSort] = useState<DrawerSortMode>('name');
  const [colorMode, setColorMode] = useState<BrainColorMode>(initialPrefs.colorMode ?? 'type');
  const [layoutMode, setLayoutMode] = useState<BrainLayoutMode>(initialPrefs.layoutMode ?? 'force');
  const [hiddenTypes, setHiddenTypes] = useState<Set<SecondBrainNodeType>>(() => new Set());
  const [hiddenEdgeKinds, setHiddenEdgeKinds] = useState<Set<SecondBrainEdgeKind>>(
    () => new Set(initialPrefs.hiddenEdgeKinds ?? []),
  );
  const [bookmarks, setBookmarks] = useState<SecondBrainBookmark[]>(() => loadSecondBrainBookmarks());
  const [bookmarkLabel, setBookmarkLabel] = useState('');
  const [changedPaths, setChangedPaths] = useState<Set<string>>(() => new Set());
  const [liveWatch, setLiveWatch] = useState(true);
  const [storageAuditOpen, setStorageAuditOpen] = useState(false);
  const [revealNotice, setRevealNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const layoutRef = useRef<Map<string, BrainLayoutVec3>>(new Map());
  const graphRef = useRef<SecondBrainGraph | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const openFolderIdsRef = useRef<Set<string>>(openFolderIds);
  const drawerPageRef = useRef(drawerPage);
  const drawerSortRef = useRef<DrawerSortMode>(drawerSort);
  const drawerFilterRef = useRef(drawerFilter);
  const pathIdsRef = useRef<string[]>([]);
  const showHubLabelsRef = useRef(showHubLabels);
  const showParticleFlowRef = useRef(showParticleFlow);
  const autoRotateRef = useRef(autoRotate);
  const showStarfieldRef = useRef(showStarfield);
  const enableBloomRef = useRef(enableBloom);
  const isolateBranchRef = useRef(isolateBranch);
  const themeConfigRef = useRef<BrainThemeConfig>(themeConfig);
  const colorModeRef = useRef<BrainColorMode>(colorMode);
  const layoutModeRef = useRef<BrainLayoutMode>(layoutMode);
  const hiddenTypesRef = useRef(hiddenTypes);
  const hiddenEdgeKindsRef = useRef<Set<SecondBrainEdgeKind>>(hiddenEdgeKinds);
  const recursiveSizesRef = useRef<Map<string, number>>(new Map());
  const changedPathsRef = useRef<Set<string>>(changedPaths);
  const pulseUntilByPathRef = useRef<Map<string, number>>(new Map());
  const prevModifiedMapRef = useRef<Map<string, string>>(new Map());
  const lastScannedRootRef = useRef<string>('');
  const hasAttemptedInitialFallbackRef = useRef(false);

  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const sceneApiRef = useRef<{
    rebuildScene: (nextGraph: SecondBrainGraph) => void;
    applyPositions: () => void;
    updateVisualStyles: () => void;
    fitCamera: () => void;
    focusNode: (nodeId: string, openDrawerCount?: number) => void;
  } | null>(null);

  const pathIds = useMemo(() => {
    if (!graph || !selectedId || !pathEndId || selectedId === pathEndId) return [];
    const visibleEdges = graph.edges.filter((edge) => !hiddenEdgeKinds.has(edge.kind));
    return findShortestBrainPath(visibleEdges, selectedId, pathEndId);
  }, [graph, hiddenEdgeKinds, selectedId, pathEndId]);

  const nodeMap = useMemo(
    () => new Map((graph?.nodes ?? []).map((node) => [node.id, node])),
    [graph],
  );

  const recursiveSizes = useMemo(
    () => computeFolderRecursiveSizes(graph?.nodes ?? []),
    [graph],
  );

  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const pathEndNode = pathEndId ? nodeMap.get(pathEndId) ?? null : null;

  const selectedFolderStats = useMemo(() => {
    if (!graph || !selectedNode || selectedNode.isFile) return null;
    const byParent = new Map<string, SecondBrainNode[]>();
    for (const node of graph.nodes) {
      if (!node.parentId) continue;
      const list = byParent.get(node.parentId);
      if (list) list.push(node);
      else byParent.set(node.parentId, [node]);
    }
    const queue = [...(byParent.get(selectedNode.id) ?? [])];
    const seen = new Set<string>([selectedNode.id]);
    let fileCount = 0;
    let folderCount = 0;
    const heavyModels: SecondBrainNode[] = [];
    const topFiles: SecondBrainNode[] = [];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (seen.has(curr.id)) continue;
      seen.add(curr.id);
      if (curr.isFile) {
        fileCount += 1;
        topFiles.push(curr);
        if (isHeavyModelFile(curr)) heavyModels.push(curr);
      } else {
        folderCount += 1;
        const kids = byParent.get(curr.id);
        if (kids) queue.push(...kids);
      }
    }
    topFiles.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
    heavyModels.sort((a, b) => (b.sizeBytes || 0) - (a.sizeBytes || 0));
    return {
      totalBytes: recursiveSizes.get(selectedNode.id) ?? 0,
      fileCount,
      folderCount,
      heavyModels: heavyModels.slice(0, 6),
      topFiles: topFiles.slice(0, 8),
    };
  }, [graph, recursiveSizes, selectedNode]);

  const breadcrumbNodes = useMemo(() => {
    if (!graph) return [];
    const chain: SecondBrainNode[] = [];
    const focus = selectedNode;
    if (focus) {
      let cursor: SecondBrainNode | undefined = focus;
      const seen = new Set<string>();
      while (cursor && !seen.has(cursor.id)) {
        seen.add(cursor.id);
        chain.push(cursor);
        cursor = cursor.parentId ? nodeMap.get(cursor.parentId) : undefined;
      }
      chain.reverse();
    } else {
      const rootNode = graph.nodes.find((n) => n.depth === 0);
      if (rootNode) chain.push(rootNode);
    }
    return chain;
  }, [graph, nodeMap, selectedNode]);

  const edgeKindCounts = useMemo(() => {
    const counts: Record<SecondBrainEdgeKind, number> = {
      contains: 0,
      wikilink: 0,
      import: 0,
      tag: 0,
    };
    if (!graph) return counts;
    for (const edge of graph.edges) {
      counts[edge.kind] = (counts[edge.kind] ?? 0) + 1;
    }
    return counts;
  }, [graph]);

  const recentNodes = useMemo(() => {
    if (!graph) return [];
    return graph.nodes
      .filter((node) => node.isFile && (changedPaths.has(node.path) || isRecentlyModified(node.modifiedAt)))
      .sort((a, b) => {
        const aChanged = changedPaths.has(a.path) ? 1 : 0;
        const bChanged = changedPaths.has(b.path) ? 1 : 0;
        if (aChanged !== bChanged) return bChanged - aChanged;
        return Date.parse(b.modifiedAt || '') - Date.parse(a.modifiedAt || '');
      })
      .slice(0, 10);
  }, [changedPaths, graph]);

  const storageAudit = useMemo(
    () => findDuplicateAndLargeFiles(graph?.nodes ?? []),
    [graph],
  );

  const selectedMediaKind = selectedNode?.isFile ? getMediaKind(selectedNode.extension) : null;
  const selectedIsMarkdown = selectedNode?.isFile ? isMarkdownExt(selectedNode.extension) : false;
  const selectedStudioHandoff = selectedNode?.isFile ? getStudioHandoffForFile(selectedNode.name) : null;

  const selectedConnections = useMemo(() => {
    if (!graph || !selectedId) return [];
    const seen = new Set<string>();
    const list: Array<{ node: SecondBrainNode; kind: string }> = [];
    for (const edge of graph.edges) {
      if (hiddenEdgeKinds.has(edge.kind)) continue;
      let otherId: string | null = null;
      if (edge.source === selectedId) otherId = edge.target;
      else if (edge.target === selectedId) otherId = edge.source;
      if (!otherId || seen.has(otherId)) continue;
      const other = nodeMap.get(otherId);
      if (!other) continue;
      seen.add(otherId);
      list.push({ node: other, kind: edge.kind });
    }
    return list.sort((a, b) => b.node.degree - a.node.degree).slice(0, 24);
  }, [graph, hiddenEdgeKinds, nodeMap, selectedId]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !graph || searchMode !== 'names') return [];
    return graph.nodes
      .filter((node) =>
        node.name.toLowerCase().includes(q)
        || node.relativePath.toLowerCase().includes(q)
        || (node.tags?.some((tag) => tag.includes(q)) ?? false),
      )
      .sort((a, b) => b.degree - a.degree)
      .slice(0, 12);
  }, [graph, searchMode, searchQuery]);

  // Persist Neon Customizer & viewer prefs across reloads.
  useEffect(() => {
    saveSecondBrainPrefs({
      themeConfig,
      activePresetId,
      colorMode,
      layoutMode,
      showHubLabels,
      showParticleFlow,
      autoRotate,
      showStarfield,
      enableBloom,
      isolateBranch,
      hiddenEdgeKinds: [...hiddenEdgeKinds],
      lastRootPath: graph?.rootPath || rootInput || '',
    });
  }, [
    activePresetId,
    autoRotate,
    colorMode,
    enableBloom,
    graph?.rootPath,
    hiddenEdgeKinds,
    isolateBranch,
    layoutMode,
    rootInput,
    showHubLabels,
    showParticleFlow,
    showStarfield,
    themeConfig,
  ]);

  const activeDrawerFolderId = useMemo(() => {
    if (openFolderIds.size === 0) return null;
    if (selectedNode && !selectedNode.isFile && openFolderIds.has(selectedNode.id)) return selectedNode.id;
    if (selectedNode?.parentId && openFolderIds.has(selectedNode.parentId)) return selectedNode.parentId;
    const first = openFolderIds.values().next().value;
    return first ?? null;
  }, [openFolderIds, selectedNode]);

  const activeDrawerFolderNode = activeDrawerFolderId ? nodeMap.get(activeDrawerFolderId) ?? null : null;

  const activeDrawerAllChildren = useMemo(() => {
    if (!graph || !activeDrawerFolderId) return [];
    return graph.nodes.filter((node) => node.parentId === activeDrawerFolderId && !hiddenTypes.has(node.type));
  }, [activeDrawerFolderId, graph, hiddenTypes]);

  const activeDrawerChildren = useMemo(
    () => sortAndFilterDrawerItems(activeDrawerAllChildren, drawerSort, drawerFilter),
    [activeDrawerAllChildren, drawerFilter, drawerSort],
  );

  const drawerTotalPages = Math.max(1, Math.ceil(activeDrawerChildren.length / DRAWER_PAGE_SIZE));
  const clampedDrawerPage = Math.min(drawerPage, drawerTotalPages - 1);

  const filteredFolderInspectorItems = activeDrawerChildren;

  useEffect(() => {
    if (drawerPage !== clampedDrawerPage) setDrawerPage(clampedDrawerPage);
  }, [clampedDrawerPage, drawerPage]);

  // Keep refs synced for the WebGL loop without tearing down the canvas.
  useEffect(() => { graphRef.current = graph; }, [graph]);
  useEffect(() => { recursiveSizesRef.current = recursiveSizes; sceneApiRef.current?.updateVisualStyles(); }, [recursiveSizes]);
  useEffect(() => { changedPathsRef.current = changedPaths; sceneApiRef.current?.updateVisualStyles(); }, [changedPaths]);
  useEffect(() => { selectedIdRef.current = selectedId; setRevealNotice(null); sceneApiRef.current?.updateVisualStyles(); }, [selectedId]);
  useEffect(() => { hoveredIdRef.current = hoveredId; sceneApiRef.current?.updateVisualStyles(); }, [hoveredId]);
  useEffect(() => { openFolderIdsRef.current = openFolderIds; sceneApiRef.current?.updateVisualStyles(); }, [openFolderIds]);
  useEffect(() => { drawerPageRef.current = clampedDrawerPage; sceneApiRef.current?.updateVisualStyles(); }, [clampedDrawerPage]);
  useEffect(() => { drawerSortRef.current = drawerSort; sceneApiRef.current?.updateVisualStyles(); }, [drawerSort]);
  useEffect(() => { drawerFilterRef.current = drawerFilter; sceneApiRef.current?.updateVisualStyles(); }, [drawerFilter]);
  useEffect(() => { pathIdsRef.current = pathIds; sceneApiRef.current?.updateVisualStyles(); }, [pathIds]);
  useEffect(() => { showHubLabelsRef.current = showHubLabels; sceneApiRef.current?.updateVisualStyles(); }, [showHubLabels]);
  useEffect(() => { showParticleFlowRef.current = showParticleFlow; sceneApiRef.current?.updateVisualStyles(); }, [showParticleFlow]);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { showStarfieldRef.current = showStarfield; sceneApiRef.current?.updateVisualStyles(); }, [showStarfield]);
  useEffect(() => { enableBloomRef.current = enableBloom; sceneApiRef.current?.updateVisualStyles(); }, [enableBloom]);
  useEffect(() => { isolateBranchRef.current = isolateBranch; sceneApiRef.current?.updateVisualStyles(); }, [isolateBranch]);
  useEffect(() => { themeConfigRef.current = themeConfig; sceneApiRef.current?.updateVisualStyles(); }, [themeConfig]);
  useEffect(() => { colorModeRef.current = colorMode; sceneApiRef.current?.updateVisualStyles(); }, [colorMode]);
  useEffect(() => { layoutModeRef.current = layoutMode; }, [layoutMode]);
  useEffect(() => { hiddenTypesRef.current = hiddenTypes; sceneApiRef.current?.updateVisualStyles(); }, [hiddenTypes]);
  useEffect(() => { hiddenEdgeKindsRef.current = hiddenEdgeKinds; sceneApiRef.current?.updateVisualStyles(); }, [hiddenEdgeKinds]);

  const scanFolder = useCallback(async (
    targetPath?: string,
    overrides?: { maxNodes?: number; maxDepth?: number; layoutMode?: BrainLayoutMode },
  ): Promise<boolean> => {
    setLoading(true);
    setScanError(null);
    setSelectedId(null);
    setPathEndId(null);
    setOpenFolderIds(new Set());
    setFileContent(null);
    setFileError(null);
    setContentSearchResults(null);
    setContentSearchError(null);
    try {
      const response = await fetch('/api/jinky/second-brain/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rootPath: targetPath?.trim() || undefined,
          maxNodes: overrides?.maxNodes ?? maxNodes,
          maxDepth: overrides?.maxDepth ?? maxDepth,
        }),
      });
      const data = (await response.json()) as SecondBrainGraph & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || `Scan failed (HTTP ${response.status}).`);
      }

      // Detect newly added or modified files compared to the previous scan of the same root.
      const nextModifiedMap = new Map<string, string>();
      const nextChanged = new Set<string>();
      const sameRoot = lastScannedRootRef.current === data.rootPath && prevModifiedMapRef.current.size > 0;
      for (const node of data.nodes) {
        if (!node.isFile) continue;
        nextModifiedMap.set(node.path, node.modifiedAt);
        if (sameRoot) {
          const prevMtime = prevModifiedMapRef.current.get(node.path);
          if (!prevMtime || prevMtime !== node.modifiedAt) {
            nextChanged.add(node.path);
          }
        }
      }
      prevModifiedMapRef.current = nextModifiedMap;
      lastScannedRootRef.current = data.rootPath;
      changedPathsRef.current = nextChanged;
      setChangedPaths(nextChanged);

      setRootInput(data.rootPath);
      const effectiveLayout = overrides?.layoutMode ?? layoutModeRef.current;
      let initialPositions: Map<string, BrainLayoutVec3>;
      if (effectiveLayout === 'tree') {
        initialPositions = buildHierarchicalBrainLayout(data.nodes);
      } else {
        initialPositions = buildInitialBrainLayout(data.nodes, data.edges);
        runBrainForceIterations(data.nodes, data.edges, initialPositions, {
          repel,
          linkLength,
          iterations: 110,
        });
      }
      layoutRef.current = initialPositions;
      recursiveSizesRef.current = computeFolderRecursiveSizes(data.nodes);
      graphRef.current = data;
      setGraph(data);
      sceneApiRef.current?.rebuildScene(data);
      const changeSuffix = nextChanged.size > 0 ? ` · ${nextChanged.size} changed` : '';
      onActivity?.(
        'Second Brain scanned',
        `${data.nodes.length} nodes · ${data.edges.length} connections in ${data.rootLabel}${changeSuffix}`,
        'success',
      );
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to scan folder.';
      setScanError(msg);
      onActivity?.('Second Brain scan failed', msg, 'error');
      return false;
    } finally {
      setLoading(false);
    }
  }, [linkLength, maxDepth, maxNodes, onActivity, repel]);

  const browseDirectory = useCallback(async (dirPath?: string) => {
    setBrowseLoading(true);
    setBrowseError(null);
    try {
      const response = await fetch('/api/jinky/second-brain/browse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dirPath: dirPath?.trim() || undefined }),
      });
      const data = (await response.json()) as SecondBrainBrowseResult & { error?: string };
      if (!response.ok) throw new Error(data.error || `Browse failed (HTTP ${response.status}).`);
      setBrowseResult(data);
      if (data.drives) setDrives(data.drives);
    } catch (error) {
      setBrowseError(error instanceof Error ? error.message : 'Unable to browse this folder.');
    } finally {
      setBrowseLoading(false);
    }
  }, []);

  // Load quick-pick PC folders + drives and perform the initial workspace scan.
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch('/api/jinky/second-brain/roots');
        if (response.ok && active) {
          const data = (await response.json()) as { roots?: SecondBrainRootPreset[]; drives?: SecondBrainDrive[] };
          setRoots(data.roots ?? []);
          setDrives(data.drives ?? []);
        }
      } catch {
        // Preset loading is optional.
      }
      if (!active) return;
      const savedRoot = initialPrefs.lastRootPath?.trim();
      const ok = await scanFolder(savedRoot || undefined);
      if (!ok && active && savedRoot && !hasAttemptedInitialFallbackRef.current) {
        hasAttemptedInitialFallbackRef.current = true;
        await scanFolder();
      }
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-run layout when layoutMode switches between Force and Tree.
  useEffect(() => {
    const activeGraph = graphRef.current;
    if (!activeGraph || activeGraph.nodes.length === 0) return;
    if (layoutMode === 'tree') {
      layoutRef.current = buildHierarchicalBrainLayout(activeGraph.nodes);
    } else {
      const next = buildInitialBrainLayout(activeGraph.nodes, activeGraph.edges);
      runBrainForceIterations(activeGraph.nodes, activeGraph.edges, next, {
        repel,
        linkLength,
        iterations: 100,
      });
      layoutRef.current = next;
    }
    sceneApiRef.current?.applyPositions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutMode]);

  // Re-run light layout relaxation when Repel or Link length changes in Force mode.
  useEffect(() => {
    if (layoutModeRef.current !== 'force') return;
    const activeGraph = graphRef.current;
    if (!activeGraph || activeGraph.nodes.length === 0) return;
    runBrainForceIterations(activeGraph.nodes, activeGraph.edges, layoutRef.current, {
      repel,
      linkLength,
      iterations: 28,
    });
    sceneApiRef.current?.applyPositions();
  }, [repel, linkLength]);

  // Read text preview when selecting a non-media file node.
  useEffect(() => {
    setCopiedPath(false);
    setMarkdownRaw(false);
    if (!graph || !selectedNode || !selectedNode.isFile || getMediaKind(selectedNode.extension)) {
      setFileContent(null);
      setFileError(null);
      setFileLoading(false);
      return;
    }
    let cancelled = false;
    setFileLoading(true);
    setFileError(null);
    void (async () => {
      try {
        const response = await fetch('/api/jinky/second-brain/read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rootPath: graph.rootPath, filePath: selectedNode.path }),
        });
        const data = (await response.json()) as SecondBrainFileContent & { error?: string };
        if (!response.ok) throw new Error(data.error || `Read failed (HTTP ${response.status}).`);
        if (!cancelled) {
          setFileContent(data);
          onActivity?.('Second Brain file read', selectedNode.relativePath, 'normal');
        }
      } catch (error) {
        if (!cancelled) {
          setFileContent(null);
          setFileError(error instanceof Error ? error.message : 'Unable to preview this file.');
        }
      } finally {
        if (!cancelled) setFileLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [graph, onActivity, selectedNode]);

  // Lightweight live mtime watcher so newly edited files pulse briefly in 3D without manual Rescan.
  useEffect(() => {
    const rootPath = graph?.rootPath;
    if (!liveWatch || !rootPath) return;
    let cancelled = false;
    const poll = async () => {
      if (cancelled || document.hidden) return;
      try {
        const res = await fetch(`/api/jinky/second-brain/recent-changes?rootPath=${encodeURIComponent(rootPath)}`);
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { initialized?: boolean; changedPaths?: string[] };
        if (!data.initialized || !Array.isArray(data.changedPaths) || data.changedPaths.length === 0) return;
        const expiresAt = Date.now() + 4500;
        for (const p of data.changedPaths) {
          pulseUntilByPathRef.current.set(p, expiresAt);
        }
        setChangedPaths((prev) => {
          const next = new Set(prev);
          for (const p of data.changedPaths!) next.add(p);
          return next;
        });
      } catch {
        // Ignore transient watch polling errors.
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 6000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [graph?.rootPath, liveWatch]);

  // Escape key closes the 3D view.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSelectNode = useCallback((nodeId: string, shiftKey = false, fromInnerCard = false) => {
    if (shiftKey && selectedIdRef.current && selectedIdRef.current !== nodeId) {
      setPathEndId(nodeId);
      sceneApiRef.current?.focusNode(nodeId);
      return;
    }
    const currentGraph = graphRef.current;
    const clickedNode = currentGraph?.nodes.find((item) => item.id === nodeId);
    const wasSelected = selectedIdRef.current === nodeId;
    setPathEndId(null);
    setSelectedId(nodeId);

    if (!fromInnerCard && clickedNode && !clickedNode.isFile) {
      const wasOpen = openFolderIdsRef.current.has(nodeId);
      const willOpen = !(wasSelected && wasOpen);
      setOpenFolderIds(willOpen ? new Set([nodeId]) : new Set());
      if (!wasOpen) {
        setDrawerPage(0);
        setDrawerFilter('');
      }
      const directChildCount = currentGraph
        ? currentGraph.nodes.filter((n) => n.parentId === nodeId && !hiddenTypesRef.current.has(n.type)).length
        : 0;
      sceneApiRef.current?.focusNode(nodeId, willOpen && directChildCount > 0 ? Math.min(directChildCount, DRAWER_PAGE_SIZE) : 0);
      return;
    }

    // If clicking a child node that lives inside the currently open folder drawer, keep the grid steady!
    if (clickedNode?.parentId && openFolderIdsRef.current.has(clickedNode.parentId)) {
      return;
    }

    sceneApiRef.current?.focusNode(nodeId);
  }, []);

  // Initialize Three.js WebGL scene once.
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#04070d');
    scene.fog = new THREE.FogExp2('#04070d', 0.0042);

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(52, width / height, 0.5, 900);
    camera.position.set(0, 26, 138);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Hardware-GPU selective bloom pass; tuned high threshold so white text stays razor sharp without glare.
    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let outputPass: OutputPass | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(width / 2)), Math.max(1, Math.floor(height / 2))),
        enableBloomRef.current ? Math.min(0.42, 0.26 * themeConfigRef.current.neonGlowIntensity) : 0,
        0.26,
        0.78,
      );
      composer.addPass(bloomPass);
      outputPass = new OutputPass();
      composer.addPass(outputPass);
    }

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 12;
    controls.maxDistance = 360;
    controls.autoRotateSpeed = 0.45;
    controls.addEventListener('start', () => {
      cameraGoalRef.current = null;
    });

    // Procedural environment reflections for dark translucent holographic glass
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Lighting rig tuned for translucent dark glass and glowing neon outlines
    const hemiLight = new THREE.HemisphereLight('#cbd5e1', '#090d16', 0.85);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight('#fff4eb', 1.25);
    keyLight.position.set(70, 110, 95);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#ff6b6b', 0.65);
    rimLight.position.set(-90, -40, -100);
    scene.add(rimLight);

    const hologramAssets = createSharedHologramAssets();

    // Starfield background (using soft circular radial glow sprite so stars never render as squares)
    const starCount = 1350;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const r = 195 + Math.random() * 320;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = Math.random();
      const c = tint > 0.78 ? new THREE.Color('#fca5a5') : tint > 0.52 ? new THREE.Color('#cbd5e1') : new THREE.Color('#e2e8f0');
      const dim = 0.42 + Math.random() * 0.55;
      starColors[i * 3] = c.r * dim;
      starColors[i * 3 + 1] = c.g * dim;
      starColors[i * 3 + 2] = c.b * dim;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 2.1,
      map: hologramAssets.glowTexture,
      alphaTest: 0.01,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    const graphGroup = new THREE.Group();
    scene.add(graphGroup);

    const nodeVisuals = new Map<string, BrainNodeVisual>();
    const labelSprites = new Map<string, THREE.Sprite>();
    const childrenByParent = new Map<string, string[]>();
    const nodeById = new Map<string, SecondBrainNode>();
    let hubIds = new Set<string>();
    let inactiveLines: THREE.LineSegments | null = null;
    let activeLines: THREE.LineSegments | null = null;
    const activeTubeGroup = new THREE.Group();
    graphGroup.add(activeTubeGroup);
    let flowPoints: THREE.Points | null = null;
    let flowProgress: Float32Array = new Float32Array(0);
    let flowSpeeds: Float32Array = new Float32Array(0);
    let flowEdges: Array<{ source: string; target: string }> = [];
    let raycastTargets: THREE.Object3D[] = [];
    let maxDegree = 1;
    let lastTubeSignature = '';

    const clearActiveTubes = () => {
      for (const child of [...activeTubeGroup.children]) {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          (child.material as THREE.Material).dispose();
        }
        activeTubeGroup.remove(child);
      }
      lastTubeSignature = '';
    };

    const clearGraphObjects = () => {
      for (const visual of nodeVisuals.values()) {
        visual.dispose();
        graphGroup.remove(visual.group);
      }
      nodeVisuals.clear();
      for (const sprite of labelSprites.values()) {
        const mat = sprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.dispose();
        graphGroup.remove(sprite);
      }
      labelSprites.clear();
      if (inactiveLines) {
        inactiveLines.geometry.dispose();
        (inactiveLines.material as THREE.Material).dispose();
        graphGroup.remove(inactiveLines);
        inactiveLines = null;
      }
      if (activeLines) {
        activeLines.geometry.dispose();
        (activeLines.material as THREE.Material).dispose();
        graphGroup.remove(activeLines);
        activeLines = null;
      }
      clearActiveTubes();
      if (flowPoints) {
        flowPoints.geometry.dispose();
        (flowPoints.material as THREE.Material).dispose();
        graphGroup.remove(flowPoints);
        flowPoints = null;
      }
      childrenByParent.clear();
      nodeById.clear();
      raycastTargets = [];
      flowEdges = [];
    };

    const computeActiveHierarchy = (focusId: string | null): { activeNodes: Set<string>; ancestorEdges: Array<[string, string]> } => {
      const activeNodes = new Set<string>();
      const ancestorEdges: Array<[string, string]> = [];
      if (!focusId) return { activeNodes, ancestorEdges };

      activeNodes.add(focusId);
      // Walk UP the parent chain to root
      let cursor = nodeById.get(focusId);
      const seenUp = new Set<string>([focusId]);
      while (cursor && cursor.parentId && !seenUp.has(cursor.parentId)) {
        seenUp.add(cursor.parentId);
        activeNodes.add(cursor.parentId);
        ancestorEdges.push([cursor.parentId, cursor.id]);
        cursor = nodeById.get(cursor.parentId);
      }

      // Walk DOWN descendants
      const queue: string[] = [focusId];
      const seenDown = new Set<string>([focusId]);
      while (queue.length > 0 && seenDown.size < 160) {
        const current = queue.shift()!;
        const kids = childrenByParent.get(current);
        if (!kids) continue;
        for (const kidId of kids) {
          if (seenDown.has(kidId)) continue;
          seenDown.add(kidId);
          activeNodes.add(kidId);
          queue.push(kidId);
        }
      }

      return { activeNodes, ancestorEdges };
    };

    const rebuildActiveTubes = (
      focusId: string | null,
      activePath: string[],
      ancestorEdges: Array<[string, string]>,
      pathHex: string,
      glow: number,
    ) => {
      const tubePairs: Array<{ a: string; b: string; isShortest: boolean }> = [];
      if (activePath.length > 1) {
        for (let i = 0; i < activePath.length - 1; i += 1) {
          tubePairs.push({ a: activePath[i], b: activePath[i + 1], isShortest: true });
        }
      } else if (focusId) {
        for (const [parentId, childId] of ancestorEdges) {
          tubePairs.push({ a: parentId, b: childId, isShortest: false });
        }
      }

      const capped = tubePairs.slice(0, 22);
      const signature = `${capped.map((p) => `${p.a}>${p.b}:${p.isShortest ? 1 : 0}`).join('|')}|${pathHex}|${glow.toFixed(2)}`;
      if (signature === lastTubeSignature) return;

      clearActiveTubes();
      lastTubeSignature = signature;

      const hidden = hiddenTypesRef.current;
      for (const pair of capped) {
        const na = nodeById.get(pair.a);
        const nb = nodeById.get(pair.b);
        if (!na || !nb || hidden.has(na.type) || hidden.has(nb.type)) continue;
        const pa = layoutRef.current.get(pair.a);
        const pb = layoutRef.current.get(pair.b);
        if (!pa || !pb) continue;
        _tmpVec.set(pa.x, pa.y, pa.z);
        _tmpVecB.set(pb.x, pb.y, pb.z);
        if (_tmpVec.distanceToSquared(_tmpVecB) < 0.01) continue;
        _tmpMid.copy(_tmpVec).lerp(_tmpVecB, 0.5);
        _tmpMid.y += pair.isShortest ? 1.15 : 0.45;
        const curve = new THREE.QuadraticBezierCurve3(
          _tmpVec.clone(),
          _tmpMid.clone(),
          _tmpVecB.clone(),
        );
        const tubeGeo = new THREE.TubeGeometry(curve, 14, pair.isShortest ? 0.17 : 0.11, 6, false);
        const tubeMat = new THREE.MeshBasicMaterial({
          color: pair.isShortest ? _shortestPathColor : pathHex,
          transparent: true,
          opacity: Math.min(1, (pair.isShortest ? 0.92 : 0.72) * Math.max(0.55, glow)),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const tube = new THREE.Mesh(tubeGeo, tubeMat);
        tube.renderOrder = 3;
        activeTubeGroup.add(tube);
      }
    };

    const syncPathlines = () => {
      const currentGraph = graphRef.current;
      if (!currentGraph || !inactiveLines || !activeLines) return;

      const theme = themeConfigRef.current;
      const glow = theme.neonGlowIntensity;
      const focusId = hoveredIdRef.current ?? selectedIdRef.current;
      const activePath = pathIdsRef.current;
      const pathEdgeKeys = new Set<string>();
      for (let i = 0; i < activePath.length - 1; i += 1) {
        const a = activePath[i];
        const b = activePath[i + 1];
        pathEdgeKeys.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      }

      const { activeNodes, ancestorEdges } = computeActiveHierarchy(focusId);
      const hidden = hiddenTypesRef.current;
      const hiddenEdges = hiddenEdgeKindsRef.current;
      const isolate = isolateBranchRef.current && Boolean(focusId);
      const isolatedAllowed = new Set<string>(activeNodes);
      if (isolate && focusId) {
        for (const p of activePath) isolatedAllowed.add(p);
        for (const edge of currentGraph.edges) {
          if (hiddenEdges.has(edge.kind)) continue;
          if (edge.source === focusId) isolatedAllowed.add(edge.target);
          else if (edge.target === focusId) isolatedAllowed.add(edge.source);
        }
      }

      const inPosAttr = inactiveLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const inColAttr = inactiveLines.geometry.getAttribute('color') as THREE.BufferAttribute;
      const inPos = inPosAttr.array as Float32Array;
      const inCol = inColAttr.array as Float32Array;

      const acPosAttr = activeLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      const acColAttr = activeLines.geometry.getAttribute('color') as THREE.BufferAttribute;
      const acPos = acPosAttr.array as Float32Array;
      const acCol = acColAttr.array as Float32Array;

      _tmpPathColor.set(theme.pathlineColor);
      let inCount = 0;
      let acCount = 0;

      const openIds = openFolderIdsRef.current;
      const activeOpenFolder = openIds.size > 0 ? openIds.values().next().value ?? null : null;

      for (let i = 0; i < currentGraph.edges.length; i += 1) {
        const edge = currentGraph.edges[i];
        if (hiddenEdges.has(edge.kind)) continue;
        // Skip direct 'contains' lasers fanning out of the open folder so they don't slash across the popped-up 3D grid cards.
        if (activeOpenFolder && edge.kind === 'contains' && (edge.source === activeOpenFolder || edge.target === activeOpenFolder)) continue;
        const srcNode = nodeById.get(edge.source);
        const dstNode = nodeById.get(edge.target);
        if (!srcNode || !dstNode || hidden.has(srcNode.type) || hidden.has(dstNode.type)) continue;
        if (isolate && (!isolatedAllowed.has(edge.source) || !isolatedAllowed.has(edge.target))) continue;
        const a = layoutRef.current.get(edge.source);
        const b = layoutRef.current.get(edge.target);
        if (!a || !b) continue;

        const key = edge.source < edge.target ? `${edge.source}|${edge.target}` : `${edge.target}|${edge.source}`;
        const isShortest = pathEdgeKeys.has(key);
        const isDirect = Boolean(focusId && (edge.source === focusId || edge.target === focusId));
        const isHierarchy = Boolean(focusId && activeNodes.has(edge.source) && activeNodes.has(edge.target));
        const isActive = isShortest || isDirect || isHierarchy;

        if (isActive) {
          const idx = acCount * 6;
          acPos[idx] = a.x; acPos[idx + 1] = a.y; acPos[idx + 2] = a.z;
          acPos[idx + 3] = b.x; acPos[idx + 4] = b.y; acPos[idx + 5] = b.z;
          _tmpColor.copy(isShortest ? _shortestPathColor : _tmpPathColor);
          const mult = isShortest ? 1.0 : Math.min(1.35, 0.85 + glow * 0.35);
          acCol[idx] = Math.min(1, _tmpColor.r * mult);
          acCol[idx + 1] = Math.min(1, _tmpColor.g * mult);
          acCol[idx + 2] = Math.min(1, _tmpColor.b * mult);
          acCol[idx + 3] = acCol[idx];
          acCol[idx + 4] = acCol[idx + 1];
          acCol[idx + 5] = acCol[idx + 2];
          acCount += 1;
        } else {
          const idx = inCount * 6;
          inPos[idx] = a.x; inPos[idx + 1] = a.y; inPos[idx + 2] = a.z;
          inPos[idx + 3] = b.x; inPos[idx + 4] = b.y; inPos[idx + 5] = b.z;
          if (focusId) {
            _tmpColor.copy(_tmpPathColor).lerp(_dimEdgeColor, 0.45);
          } else {
            _tmpColor.copy(_tmpPathColor);
          }
          inCol[idx] = _tmpColor.r;
          inCol[idx + 1] = _tmpColor.g;
          inCol[idx + 2] = _tmpColor.b;
          inCol[idx + 3] = _tmpColor.r;
          inCol[idx + 4] = _tmpColor.g;
          inCol[idx + 5] = _tmpColor.b;
          inCount += 1;
        }
      }

      inactiveLines.geometry.setDrawRange(0, inCount * 2);
      inPosAttr.needsUpdate = true;
      inColAttr.needsUpdate = true;
      (inactiveLines.material as THREE.LineBasicMaterial).opacity = 0.25;

      activeLines.geometry.setDrawRange(0, acCount * 2);
      acPosAttr.needsUpdate = true;
      acColAttr.needsUpdate = true;
      (activeLines.material as THREE.LineBasicMaterial).opacity = 1.0;

      rebuildActiveTubes(focusId, activePath, ancestorEdges, theme.pathlineColor, glow);
    };

    const updateVisualStyles = () => {
      const currentGraph = graphRef.current;
      starPoints.visible = showStarfieldRef.current;
      if (!currentGraph) return;

      const theme = themeConfigRef.current;
      const glow = theme.neonGlowIntensity;
      const glassOp = theme.glassOpacity;
      const focusId = hoveredIdRef.current ?? selectedIdRef.current;
      const activePath = pathIdsRef.current;
      const pathSet = new Set(activePath);
      const openIds = openFolderIdsRef.current;
      const { activeNodes } = computeActiveHierarchy(focusId);

      // Include direct graph neighbors (imports/wikilinks/tags) in active set
      const hiddenEdges = hiddenEdgeKindsRef.current;
      const relatedSet = new Set<string>(activeNodes);
      if (focusId) {
        relatedSet.add(focusId);
        for (const edge of currentGraph.edges) {
          if (hiddenEdges.has(edge.kind)) continue;
          if (edge.source === focusId) relatedSet.add(edge.target);
          else if (edge.target === focusId) relatedSet.add(edge.source);
        }
      }

      const hidden = hiddenTypesRef.current;
      const showAllLabels = showHubLabelsRef.current;
      const activeColorMode = colorModeRef.current;
      const isolate = isolateBranchRef.current && Boolean(focusId);
      const sizes = recursiveSizesRef.current;
      const changed = changedPathsRef.current;
      let maxSize = 1;
      if (activeColorMode === 'size') {
        for (const val of sizes.values()) {
          if (val > maxSize) maxSize = val;
        }
      }

      if (bloomPass) {
        bloomPass.strength = enableBloomRef.current ? Math.min(0.42, 0.26 * glow) : 0;
      }

      const activeOpenFolder = openIds.size > 0 ? openIds.values().next().value ?? null : null;
      const drawerPageIds = new Set<string>();
      const drawerAllChildIds = new Set<string>();
      if (activeOpenFolder) {
        const rawKids = (childrenByParent.get(activeOpenFolder) ?? [])
          .map((id) => nodeById.get(id))
          .filter((n): n is SecondBrainNode => Boolean(n && !hidden.has(n.type)));
        for (const kid of rawKids) drawerAllChildIds.add(kid.id);
        const kids = sortAndFilterDrawerItems(rawKids, drawerSortRef.current, drawerFilterRef.current);
        const totalPages = Math.max(1, Math.ceil(kids.length / DRAWER_PAGE_SIZE));
        const page = Math.min(drawerPageRef.current, totalPages - 1);
        for (const kid of kids.slice(page * DRAWER_PAGE_SIZE, (page + 1) * DRAWER_PAGE_SIZE)) {
          drawerPageIds.add(kid.id);
        }
      }

      _tmpFileColor.set(theme.fileCardAccent);

      for (const node of currentGraph.nodes) {
        const isPathNode = pathSet.has(node.id);
        const isRelated = !focusId || relatedSet.has(node.id) || isPathNode;
        const visible = !hidden.has(node.type) && (!isolate || isRelated);
        const visual = nodeVisuals.get(node.id);
        if (!visual) continue;
        visual.group.visible = visible;
        if (!visible) {
          const sp = labelSprites.get(node.id);
          if (sp) sp.visible = false;
          continue;
        }

        const isHovered = node.id === hoveredIdRef.current;
        const isSelected = node.id === selectedIdRef.current;
        const isOpen = openIds.has(node.id);
        const isInDrawerGrid = drawerPageIds.has(node.id);
        const isDrawerOffPage = drawerAllChildIds.has(node.id) && !isInDrawerGrid;
        const isRecentOrChanged = node.isFile && (changed.has(node.path) || isRecentlyModified(node.modifiedAt));
        const dimFactor = isInDrawerGrid ? 1 : isDrawerOffPage ? 0.14 : isRelated ? 1 : 0.28;

        if (visual.kind === 'folder') {
          const hexColor = isPathNode && activePath.length > 1
            ? '#fde047'
            : activeColorMode === 'heatmap'
              ? heatmapHex(node.degree / Math.max(1, maxDegree))
              : activeColorMode === 'size'
                ? diskSizeHex(sizes.get(node.id) ?? 0, maxSize)
                : theme.folderNeonEdge;
          _tmpColor.set(hexColor);
          const edgeBoost = isHovered || isSelected || isOpen || isInDrawerGrid ? 1.38 : isPathNode ? 1.25 : 1.0;

          visual.backGlassMat.opacity = glassOp * (isRelated || isInDrawerGrid ? 1 : 0.55);
          visual.frontGlassMat.opacity = Math.min(0.96, (glassOp + 0.04) * (isRelated || isInDrawerGrid ? 1 : 0.55));
          visual.backGlassMat.emissive.copy(_tmpColor);
          visual.frontGlassMat.emissive.copy(_tmpColor);
          visual.backGlassMat.emissiveIntensity = (0.09 * glow * edgeBoost) * dimFactor;
          visual.frontGlassMat.emissiveIntensity = (0.14 * glow * edgeBoost) * dimFactor;

          visual.backEdgeMat.color.copy(_tmpColor);
          visual.frontEdgeMat.color.copy(_tmpColor);
          visual.backEdgeMat.opacity = Math.min(1, (0.70 * glow * edgeBoost) * dimFactor);
          visual.frontEdgeMat.opacity = Math.min(1, (0.88 * glow * edgeBoost) * dimFactor);
          visual.tabBarMat.color.copy(_tmpColor);
          visual.tabBarMat.opacity = Math.min(1, (0.92 * glow * edgeBoost) * dimFactor);
          visual.railMat.color.copy(_tmpColor);
          visual.railMat.opacity = Math.min(0.9, (0.36 * glow * edgeBoost) * dimFactor);
          visual.tabLabelMat.opacity = isRelated || isInDrawerGrid ? 0.98 : 0.30;
          visual.frontLabelMat.opacity = isRelated || isInDrawerGrid ? 0.92 : 0.25;

          visual.haloMat.color.copy(_tmpColor);
          visual.haloMat.opacity = Math.min(0.60, ((visual.isHub ? 0.26 : 0.16) * glow * edgeBoost) * dimFactor);

          for (const inner of visual.innerCards) {
            const innerNode = inner.fileNodeId ? nodeById.get(inner.fileNodeId) : undefined;
            const innerIsSelected = Boolean(inner.fileNodeId && inner.fileNodeId === selectedIdRef.current);
            const innerIsRecent = Boolean(innerNode && (changed.has(innerNode.path) || isRecentlyModified(innerNode.modifiedAt)));
            const innerAccent = innerIsSelected ? '#fde047' : innerIsRecent && activeColorMode === 'type' ? RECENT_ACTIVITY_COLOR : theme.fileCardAccent;
            // When this folder is open, its real children pop above it in a clean grid — keep decorative pocket tabs subtle & label-free.
            const pocketFade = isOpen ? 0.22 : 1;
            inner.glassMat.emissive.set(innerAccent);
            inner.glassMat.emissiveIntensity = ((inner.isHeavy ? 0.32 : 0.14) * glow) * dimFactor * pocketFade;
            inner.glassMat.opacity = Math.min(0.85, (glassOp + 0.06) * pocketFade);
            inner.edgeMat.color.set(innerAccent);
            inner.edgeMat.opacity = Math.min(1, ((inner.isHeavy ? 0.85 : 0.65) * glow) * dimFactor * pocketFade);
            inner.barMat.color.set(innerAccent);
            inner.barMat.opacity = Math.min(1, (0.80 * glow) * dimFactor * pocketFade);
            if (inner.labelMat) {
              inner.labelMat.opacity = isOpen ? 0 : 0.2;
            }
          }

          // Hide giant white floating label sprite while this folder's pop-up grid is open (or for cards inside the grid) to keep titles clean.
          const wantHubLabel =
            !isOpen
            && !isInDrawerGrid
            && (isHovered || isSelected || isPathNode || (showAllLabels && hubIds.has(node.id)));
          let sprite = labelSprites.get(node.id);
          if (wantHubLabel && !sprite) {
            sprite = createHubLabelSprite(node.name, isSelected || isPathNode || node.depth === 0, maxAnisotropy);
            const pos = layoutRef.current.get(node.id);
            if (pos) {
              sprite.position.set(pos.x, pos.y + (FOLDER_H * 0.5 + FOLDER_TAB_H) * visual.baseScale + 1.85, pos.z);
            }
            labelSprites.set(node.id, sprite);
            graphGroup.add(sprite);
          }
          if (sprite) {
            sprite.visible = wantHubLabel;
            (sprite.material as THREE.SpriteMaterial).opacity = isRelated ? 0.94 : 0.22;
          }
        } else {
          // Leaf glass data card or heavy .gguf/.safetensors model block
          const hexColor = isPathNode && activePath.length > 1
            ? '#fde047'
            : isSelected && isInDrawerGrid
              ? '#fde047'
              : activeColorMode === 'heatmap'
                ? heatmapHex(node.degree / Math.max(1, maxDegree))
                : activeColorMode === 'size'
                  ? diskSizeHex(sizes.get(node.id) ?? node.sizeBytes, maxSize)
                  : isRecentOrChanged
                    ? RECENT_ACTIVITY_COLOR
                    : theme.fileCardAccent;
          _tmpColor.set(hexColor);
          const focusBoost = isHovered || isSelected ? 1.40 : isPathNode ? 1.28 : isInDrawerGrid ? 1.15 : isRecentOrChanged ? 1.16 : 1.0;

          visual.glassMat.opacity = Math.min(0.95, (glassOp + (visual.isHeavy ? 0.22 : isInDrawerGrid ? 0.16 : 0.08)) * (isRelated || isInDrawerGrid ? 1 : isDrawerOffPage ? 0.25 : 0.50));
          visual.glassMat.emissive.copy(_tmpColor);
          visual.glassMat.emissiveIntensity = ((visual.isHeavy ? 0.34 : 0.14) * glow * focusBoost) * dimFactor;
          visual.edgeMat.color.copy(_tmpColor);
          visual.edgeMat.opacity = Math.min(1, ((visual.isHeavy ? 0.96 : 0.80) * glow * focusBoost) * dimFactor);
          visual.barMat.color.copy(_tmpColor);
          visual.barMat.opacity = Math.min(1, (0.92 * glow * focusBoost) * dimFactor);
          visual.labelMat.opacity = isInDrawerGrid ? 1.0 : isRelated ? 0.96 : isDrawerOffPage ? 0.14 : 0.28;
          if (visual.coreMat) {
            visual.coreMat.color.copy(_tmpColor);
            visual.coreMat.emissive.copy(_tmpColor);
            visual.coreMat.emissiveIntensity = (0.52 * glow * focusBoost) * dimFactor;
            visual.coreMat.opacity = isRelated || isInDrawerGrid ? 0.28 : 0.06;
          }
          visual.haloMat.color.copy(_tmpColor);
          visual.haloMat.opacity = Math.min(0.55, ((visual.isHeavy ? 0.32 : 0.13) * glow * focusBoost) * dimFactor);

          // Cards arranged in the popped-up 3D grid already have razor-sharp CanvasTexture labels — suppress duplicate giant sprites there.
          const wantCardLabel = !isInDrawerGrid && (isHovered || isSelected || isPathNode);
          let sprite = labelSprites.get(node.id);
          if (wantCardLabel && !sprite) {
            sprite = createHubLabelSprite(node.name, isSelected || isPathNode, maxAnisotropy);
            const pos = layoutRef.current.get(node.id);
            if (pos) sprite.position.set(pos.x, pos.y + visual.baseScale * 1.1 + 1.5, pos.z);
            labelSprites.set(node.id, sprite);
            graphGroup.add(sprite);
          }
          if (sprite) {
            sprite.visible = wantCardLabel;
            (sprite.material as THREE.SpriteMaterial).opacity = isRelated ? 0.94 : 0.22;
          }
        }
      }

      syncPathlines();

      if (flowPoints) {
        flowPoints.visible = showParticleFlowRef.current;
        (flowPoints.material as THREE.PointsMaterial).color.set(theme.pathlineColor);
        (flowPoints.material as THREE.PointsMaterial).opacity = Math.min(1, 0.78 * Math.max(0.5, glow));
      }
      rimLight.color.set(theme.pathlineColor);
    };

    const applyPositions = () => {
      const currentGraph = graphRef.current;
      if (!currentGraph) return;
      for (const node of currentGraph.nodes) {
        const pos = layoutRef.current.get(node.id);
        const visual = nodeVisuals.get(node.id);
        const sprite = labelSprites.get(node.id);
        if (!pos || !visual) continue;
        visual.group.position.set(pos.x, pos.y, pos.z);
        if (sprite) {
          const yOff = visual.kind === 'folder'
            ? (FOLDER_H * 0.5 + FOLDER_TAB_H) * visual.baseScale + 1.85
            : visual.baseScale * 1.1 + 1.5;
          sprite.position.set(pos.x, pos.y + yOff, pos.z);
        }
      }
      lastTubeSignature = '';
      syncPathlines();
    };

    const fitCamera = () => {
      cameraGoalRef.current = {
        pos: new THREE.Vector3(0, 26, 138),
        target: new THREE.Vector3(0, 0, 0),
      };
    };

    const focusNode = (nodeId: string, openDrawerCount = 0) => {
      const pos = layoutRef.current.get(nodeId);
      if (!pos) return;
      if (openDrawerCount > 0) {
        const folderVisual = nodeVisuals.get(nodeId);
        const folderScale = folderVisual?.baseScale ?? 1.2;
        const { cols, rows } = computeDrawerGridDims(openDrawerCount);
        const baseY = pos.y + (FOLDER_H * 0.5 + FOLDER_TAB_H) * folderScale + 2.35;
        const gridTopY = baseY + (rows - 1) * DRAWER_ROW_STEP + 1.2;
        const midY = (pos.y - 1.2 + gridTopY) * 0.52;
        _tmpTarget.set(pos.x, midY, pos.z);
        const dir = camera.position.clone().sub(controls.target);
        if (dir.lengthSq() < 1) dir.set(0, 0.18, 1);
        dir.normalize();
        const halfV = Math.max(4.5, (gridTopY - (pos.y - 1.6)) * 0.58);
        const halfH = Math.max(6.0, (cols * DRAWER_COL_STEP) * 0.58) / Math.max(0.95, camera.aspect);
        const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const dist = Math.max(22, (Math.max(halfV, halfH) / tanHalfFov) * 1.18);
        cameraGoalRef.current = {
          pos: _tmpTarget.clone().addScaledVector(dir, dist),
          target: _tmpTarget.clone(),
        };
        return;
      }
      _tmpTarget.set(pos.x, pos.y, pos.z);
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1) dir.set(0, 0.25, 1);
      dir.normalize();
      cameraGoalRef.current = {
        pos: _tmpTarget.clone().addScaledVector(dir, 26),
        target: _tmpTarget.clone(),
      };
    };

    const rebuildScene = (nextGraph: SecondBrainGraph) => {
      clearGraphObjects();
      maxDegree = Math.max(1, ...nextGraph.nodes.map((node) => node.degree));
      hubIds = new Set(nextGraph.hubs.map((hub) => hub.id));

      for (const node of nextGraph.nodes) {
        nodeById.set(node.id, node);
        if (node.depth === 0 || (node.type === 'hub' && node.degree >= 2)) hubIds.add(node.id);
        if (node.parentId) {
          const list = childrenByParent.get(node.parentId);
          if (list) list.push(node.id);
          else childrenByParent.set(node.parentId, [node.id]);
        }
      }

      // Build direct child file lookup so each folder carries tucked-in inner cards
      const childFilesByFolder = new Map<string, SecondBrainNode[]>();
      for (const node of nextGraph.nodes) {
        if (!node.isFile || !node.parentId) continue;
        const list = childFilesByFolder.get(node.parentId);
        if (list) list.push(node);
        else childFilesByFolder.set(node.parentId, [node]);
      }

      const theme = themeConfigRef.current;
      for (const node of nextGraph.nodes) {
        if (!node.isFile) {
          const kids = childFilesByFolder.get(node.id) ?? [];
          const folderVisual = buildFolderNodeVisual(
            node,
            kids,
            hologramAssets,
            theme,
            maxAnisotropy,
            hubIds.has(node.id),
          );
          nodeVisuals.set(node.id, folderVisual);
          raycastTargets.push(folderVisual.hitbox);
          graphGroup.add(folderVisual.group);
        } else {
          const fileVisual = buildFileNodeVisual(node, hologramAssets, theme, maxAnisotropy);
          nodeVisuals.set(node.id, fileVisual);
          raycastTargets.push(fileVisual.hitbox);
          graphGroup.add(fileVisual.group);
        }
      }

      if (nextGraph.edges.length > 0) {
        // Inactive pathline layer (0.25 subtle opacity)
        const inGeo = new THREE.BufferGeometry();
        inGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nextGraph.edges.length * 6), 3));
        inGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nextGraph.edges.length * 6), 3));
        const inMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        });
        inactiveLines = new THREE.LineSegments(inGeo, inMat);
        inactiveLines.frustumCulled = false;
        inactiveLines.renderOrder = 0;
        graphGroup.add(inactiveLines);

        // Active hierarchy pathline layer (1.0 boosted neon opacity)
        const acGeo = new THREE.BufferGeometry();
        acGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nextGraph.edges.length * 6), 3));
        acGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nextGraph.edges.length * 6), 3));
        const acMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 1.0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        activeLines = new THREE.LineSegments(acGeo, acMat);
        activeLines.frustumCulled = false;
        activeLines.renderOrder = 2;
        graphGroup.add(activeLines);

        // Glowing data pulses gliding along pathlines
        const maxFlow = Math.min(nextGraph.edges.length, 240);
        flowEdges = nextGraph.edges.slice(0, maxFlow).map((edge) => ({ source: edge.source, target: edge.target }));
        const flowPos = new Float32Array(maxFlow * 3);
        flowProgress = new Float32Array(maxFlow);
        flowSpeeds = new Float32Array(maxFlow);
        for (let i = 0; i < maxFlow; i += 1) {
          flowProgress[i] = Math.random();
          flowSpeeds[i] = 0.14 + Math.random() * 0.22;
        }
        const flowGeo = new THREE.BufferGeometry();
        flowGeo.setAttribute('position', new THREE.BufferAttribute(flowPos, 3));
        const flowMat = new THREE.PointsMaterial({
          size: 1.45,
          map: hologramAssets.glowTexture,
          alphaTest: 0.01,
          color: theme.pathlineColor,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        flowPoints = new THREE.Points(flowGeo, flowMat);
        flowPoints.renderOrder = 3;
        graphGroup.add(flowPoints);
      }

      applyPositions();
      updateVisualStyles();
      fitCamera();
    };

    sceneApiRef.current = { rebuildScene, applyPositions, updateVisualStyles, fitCamera, focusNode };

    // Raycasting for click / Shift+Click / hover
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getHitNode = (event: PointerEvent): { nodeId: string; isInnerCard: boolean } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(raycastTargets, false);
      const visibleHit = hits.find((hit) => hit.object.parent?.visible ?? hit.object.visible);
      const nodeId = (visibleHit?.object.userData?.nodeId as string | undefined) ?? null;
      return nodeId ? { nodeId, isInnerCard: false } : null;
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      const moved = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y);
      if (moved > 5) return;
      const hit = getHitNode(event);
      if (hit) {
        handleSelectNode(hit.nodeId, event.shiftKey, hit.isInnerCard);
      } else if (!event.shiftKey) {
        setPathEndId(null);
        setSelectedId(null);
        setOpenFolderIds(new Set());
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 40) return;
      lastHoverCheck = now;
      const hit = getHitNode(event);
      const hitId = hit?.nodeId ?? null;
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
      if (hitId !== hoveredIdRef.current) {
        setHoveredId(hitId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
      if (bloomPass) bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      controls.autoRotate = autoRotateRef.current && !isSoftwareGl && !cameraGoalRef.current;
      const goal = cameraGoalRef.current;
      if (goal) {
        camera.position.x = THREE.MathUtils.damp(camera.position.x, goal.pos.x, 6, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, goal.pos.y, 6, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, goal.pos.z, 6, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, goal.target.x, 6, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, goal.target.y, 6, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, goal.target.z, 6, dt);
        if (camera.position.distanceTo(goal.pos) < 0.35 && controls.target.distanceTo(goal.target) < 0.25) {
          cameraGoalRef.current = null;
        }
      }

      // Smooth interactive accordion folder animations & upright camera-facing yaw
      const hovered = hoveredIdRef.current;
      const selected = selectedIdRef.current;
      const openIds = openFolderIdsRef.current;
      const camX = camera.position.x;
      const camZ = camera.position.z;

      // Compute spacious rows×columns pop-up grid targets above the active open folder.
      const hiddenNow = hiddenTypesRef.current;
      const activeOpenFolderId = openIds.size > 0 ? openIds.values().next().value ?? null : null;
      const drawerGridTargets = new Map<string, { x: number; y: number; z: number }>();
      if (activeOpenFolderId) {
        const folderPos = layoutRef.current.get(activeOpenFolderId);
        const folderVis = nodeVisuals.get(activeOpenFolderId);
        if (folderPos && folderVis?.group.visible) {
          const rawKids = (childrenByParent.get(activeOpenFolderId) ?? [])
            .map((id) => nodeById.get(id))
            .filter((n): n is SecondBrainNode => Boolean(n && !hiddenNow.has(n.type)));
          const kids = sortAndFilterDrawerItems(rawKids, drawerSortRef.current, drawerFilterRef.current);
          const totalPages = Math.max(1, Math.ceil(kids.length / DRAWER_PAGE_SIZE));
          const page = Math.min(drawerPageRef.current, totalPages - 1);
          const pageItems = kids.slice(page * DRAWER_PAGE_SIZE, (page + 1) * DRAWER_PAGE_SIZE);
          const { cols, rows } = computeDrawerGridDims(pageItems.length);

          let fwdX = camX - folderPos.x;
          let fwdZ = camZ - folderPos.z;
          const len = Math.hypot(fwdX, fwdZ) || 1;
          fwdX /= len;
          fwdZ /= len;
          const rightX = fwdZ;
          const rightZ = -fwdX;
          const baseY = folderPos.y + (FOLDER_H * 0.5 + FOLDER_TAB_H) * folderVis.baseScale + 2.35;

          for (let i = 0; i < pageItems.length; i += 1) {
            const col = i % cols;
            const row = Math.floor(i / cols);
            const offsetX = (col - (cols - 1) * 0.5) * DRAWER_COL_STEP;
            const offsetY = (rows - 1 - row) * DRAWER_ROW_STEP;
            drawerGridTargets.set(pageItems[i].id, {
              x: folderPos.x + rightX * offsetX + fwdX * 1.8,
              y: baseY + offsetY,
              z: folderPos.z + rightZ * offsetX + fwdZ * 1.8,
            });
          }
        }
      }

      const wallNow = Date.now();
      const pulseMap = pulseUntilByPathRef.current;
      for (const visual of nodeVisuals.values()) {
        if (!visual.group.visible) continue;
        const basePos = layoutRef.current.get(visual.nodeId);
        const gridTarget = drawerGridTargets.get(visual.nodeId);
        if (gridTarget) {
          visual.group.position.x = THREE.MathUtils.damp(visual.group.position.x, gridTarget.x, 9.0, dt);
          visual.group.position.y = THREE.MathUtils.damp(visual.group.position.y, gridTarget.y, 9.0, dt);
          visual.group.position.z = THREE.MathUtils.damp(visual.group.position.z, gridTarget.z, 9.0, dt);
        } else if (basePos) {
          visual.group.position.x = THREE.MathUtils.damp(visual.group.position.x, basePos.x, 7.5, dt);
          visual.group.position.y = THREE.MathUtils.damp(visual.group.position.y, basePos.y, 7.5, dt);
          visual.group.position.z = THREE.MathUtils.damp(visual.group.position.z, basePos.z, 7.5, dt);
        }

        const curX = visual.group.position.x;
        const curZ = visual.group.position.z;
        // Keep every folder & card upright in 3D space while facing the viewer cleanly around Y
        visual.group.rotation.y = Math.atan2(camX - curX, camZ - curZ);

        const isHovered = visual.nodeId === hovered;
        const isSelected = visual.nodeId === selected;
        const isInGrid = Boolean(gridTarget);
        const nodeObj = nodeById.get(visual.nodeId);
        let pulseBoost = 0;
        if (nodeObj?.isFile) {
          const expiresAt = pulseMap.get(nodeObj.path);
          if (expiresAt !== undefined) {
            if (expiresAt > wallNow) {
              pulseBoost = 0.5 + 0.5 * Math.sin(now * 0.014);
            } else {
              pulseMap.delete(nodeObj.path);
            }
          }
        }

        if (visual.kind === 'folder') {
          const isOpen = openIds.has(visual.nodeId);
          // Hover tilts front cover forward ~15° (0.262 rad); Open slides cover forward on Z while child nodes rise in a grid above
          const targetTilt = isOpen ? 0.36 : isHovered ? 0.262 : 0;
          const targetFrontZ = isOpen ? FOLDER_FRONT_REST_Z + 0.72 : FOLDER_FRONT_REST_Z;
          const targetFan = isOpen ? 0.2 : 0;
          const targetScale = isInGrid
            ? (isSelected ? 0.78 : isHovered ? 0.72 : 0.64)
            : visual.baseScale * (isOpen ? 1.12 : isHovered || isSelected ? 1.07 : 1.0);

          visual.currentTilt = THREE.MathUtils.damp(visual.currentTilt, targetTilt, 8.5, dt);
          visual.currentFrontZ = THREE.MathUtils.damp(visual.currentFrontZ, targetFrontZ, 7.5, dt);
          visual.currentFan = THREE.MathUtils.damp(visual.currentFan, targetFan, 7.0, dt);
          visual.currentScale = THREE.MathUtils.damp(visual.currentScale, targetScale, 8.0, dt);

          visual.frontPivot.rotation.x = visual.currentTilt;
          visual.frontPivot.position.z = visual.currentFrontZ;
          visual.group.scale.setScalar(visual.currentScale);

          const fan = visual.currentFan;
          for (let i = 0; i < visual.innerCards.length; i += 1) {
            const inner = visual.innerCards[i];
            const frac = inner.count > 1 ? i / (inner.count - 1) : 0.5;
            const spread = frac - 0.5;
            const restX = spread * 0.16;
            const restY = -0.18 + i * 0.035;
            const restZ = FOLDER_BACK_Z + 0.12 + frac * 0.22;

            // Keep decorative tabs softly peeking inside the open pocket instead of stacking over titles
            const openX = spread * 0.32;
            const openY = -0.05 + frac * 0.16;
            const openZ = FOLDER_BACK_Z + 0.18 + frac * 0.26;
            inner.group.position.set(
              restX + (openX - restX) * fan,
              restY + (openY - restY) * fan,
              restZ + (openZ - restZ) * fan,
            );
            inner.group.rotation.x = 0.08 * fan;
            inner.group.rotation.z = -spread * 0.06 * fan;
          }
        } else {
          const targetScale = (isInGrid
            ? (isSelected ? 1.28 : isHovered ? 1.18 : 1.08)
            : visual.baseScale * (isSelected ? 1.24 : isHovered ? 1.15 : 1.0)) * (1 + pulseBoost * 0.16);
          visual.currentScale = THREE.MathUtils.damp(visual.currentScale, targetScale, 8.5, dt);
          visual.group.scale.setScalar(visual.currentScale);
          if (pulseBoost > 0) {
            visual.haloMat.color.set(RECENT_ACTIVITY_COLOR);
            visual.haloMat.opacity = Math.min(0.9, 0.35 + pulseBoost * 0.5);
          }
        }
      }

      if (flowPoints && flowPoints.visible && flowEdges.length > 0) {
        const attr = flowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const hidden = hiddenTypesRef.current;
        for (let i = 0; i < flowEdges.length; i += 1) {
          flowProgress[i] += flowSpeeds[i] * dt;
          if (flowProgress[i] > 1) flowProgress[i] -= 1;
          const e = flowEdges[i];
          const srcNode = nodeById.get(e.source);
          const dstNode = nodeById.get(e.target);
          const a = layoutRef.current.get(e.source);
          const b = layoutRef.current.get(e.target);
          const srcVis = srcNode ? nodeVisuals.get(srcNode.id)?.group.visible : false;
          const dstVis = dstNode ? nodeVisuals.get(dstNode.id)?.group.visible : false;
          if (!a || !b || !srcNode || !dstNode || !srcVis || !dstVis || hidden.has(srcNode.type) || hidden.has(dstNode.type)) {
            arr[i * 3] = 0; arr[i * 3 + 1] = -9999; arr[i * 3 + 2] = 0;
            continue;
          }
          const t = flowProgress[i];
          _tmpVec.set(
            a.x + (b.x - a.x) * t,
            a.y + (b.y - a.y) * t,
            a.z + (b.z - a.z) * t,
          );
          arr[i * 3] = _tmpVec.x;
          arr[i * 3 + 1] = _tmpVec.y;
          arr[i * 3 + 2] = _tmpVec.z;
        }
        attr.needsUpdate = true;
      }

      controls.update();
      if (isSoftwareGl || !composer || !enableBloomRef.current) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }

      if (isSoftwareGl) afterDraw(tick);
      else frameId = window.requestAnimationFrame(tick);
    };

    if (graphRef.current) {
      rebuildScene(graphRef.current);
    }
    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      clearGraphObjects();
      hologramAssets.dispose();
      envTarget.dispose();
      starGeo.dispose();
      starMat.dispose();
      bloomPass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      renderer.dispose();
      sceneApiRef.current = null;
    };
  }, [handleSelectNode]);

  const toggleTypeFilter = (type: SecondBrainNodeType) => {
    setHiddenTypes((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  const toggleEdgeKindFilter = (kind: SecondBrainEdgeKind) => {
    setHiddenEdgeKinds((prev) => {
      const next = new Set(prev);
      if (next.has(kind)) next.delete(kind);
      else next.add(kind);
      return next;
    });
  };

  const handleSearchContent = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (!graph || q.length < 2) {
      setContentSearchError(q.length < 2 ? 'Enter at least 2 characters to search file contents.' : null);
      return;
    }
    setContentSearchLoading(true);
    setContentSearchError(null);
    try {
      const response = await fetch('/api/jinky/second-brain/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rootPath: graph.rootPath, query: q }),
      });
      const data = (await response.json()) as SecondBrainSearchResult & { error?: string };
      if (!response.ok) throw new Error(data.error || `Search failed (HTTP ${response.status}).`);
      setContentSearchResults(data);
    } catch (error) {
      setContentSearchError(error instanceof Error ? error.message : 'Unable to search file contents.');
    } finally {
      setContentSearchLoading(false);
    }
  };

  const handleSaveBookmark = () => {
    const rootPath = graph?.rootPath || rootInput.trim();
    if (!rootPath) return;
    const label = bookmarkLabel.trim() || graph?.rootLabel || rootPath.split(/[\\/]/).filter(Boolean).pop() || rootPath;
    const next: SecondBrainBookmark[] = [
      {
        id: `bm_${Date.now().toString(36)}`,
        label,
        rootPath,
        maxNodes,
        maxDepth,
        layoutMode,
        colorMode,
        themeConfig: { ...themeConfig },
        activePresetId,
        savedAt: new Date().toISOString(),
      },
      ...bookmarks.filter((item) => item.rootPath !== rootPath || item.label !== label),
    ].slice(0, 12);
    setBookmarks(next);
    saveSecondBrainBookmarks(next);
    setBookmarkLabel('');
    onActivity?.('Second Brain bookmark saved', label, 'success');
  };

  const handleLoadBookmark = (bookmark: SecondBrainBookmark) => {
    setMaxNodes(bookmark.maxNodes);
    setMaxDepth(bookmark.maxDepth);
    setLayoutMode(bookmark.layoutMode);
    setColorMode(bookmark.colorMode);
    setActivePresetId(bookmark.activePresetId);
    setThemeConfig({ ...bookmark.themeConfig });
    void scanFolder(bookmark.rootPath, {
      maxNodes: bookmark.maxNodes,
      maxDepth: bookmark.maxDepth,
      layoutMode: bookmark.layoutMode,
    });
  };

  const handleDeleteBookmark = (bookmarkId: string) => {
    const next = bookmarks.filter((item) => item.id !== bookmarkId);
    setBookmarks(next);
    saveSecondBrainBookmarks(next);
  };

  const handleCopyPath = async (targetPath: string) => {
    try {
      await navigator.clipboard.writeText(targetPath);
      setCopiedPath(true);
      window.setTimeout(() => setCopiedPath(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  const handleRevealPath = async (targetPath: string) => {
    if (!graph?.rootPath) return;
    setRevealNotice(null);
    try {
      const response = await fetch('/api/jinky/second-brain/reveal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rootPath: graph.rootPath, filePath: targetPath }),
      });
      const data = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setRevealNotice({ tone: 'error', text: data.error || `Reveal failed (HTTP ${response.status}).` });
        return;
      }
      setRevealNotice({ tone: 'ok', text: 'Opened in file explorer.' });
      window.setTimeout(() => setRevealNotice(null), 2400);
    } catch (error) {
      setRevealNotice({ tone: 'error', text: error instanceof Error ? error.message : 'Unable to reveal this item.' });
    }
  };

  const handleAskJinkyFolder = () => {
    if (!onAskJinkyAboutNode || !selectedNode || !selectedFolderStats) return;
    const heavyList = selectedFolderStats.heavyModels.length > 0
      ? `\nHeavy model files:\n${selectedFolderStats.heavyModels.map((f) => `- ${f.name} (${formatBytes(f.sizeBytes)})`).join('\n')}`
      : '';
    const topList = selectedFolderStats.topFiles.length > 0
      ? `\nLargest files:\n${selectedFolderStats.topFiles.map((f) => `- ${f.relativePath} (${formatBytes(f.sizeBytes)})`).join('\n')}`
      : '';
    onAskJinkyAboutNode(
      `Summarize what is in this folder from my Second Brain (${selectedNode.relativePath || selectedNode.name}):\n`
      + `- Total recursive size: ${formatBytes(selectedFolderStats.totalBytes)}\n`
      + `- Files: ${selectedFolderStats.fileCount}\n`
      + `- Subfolders: ${selectedFolderStats.folderCount}`
      + `${heavyList}${topList}`,
    );
  };

  const handleRelayout = () => {
    if (!graph) return;
    if (layoutMode === 'tree') {
      layoutRef.current = buildHierarchicalBrainLayout(graph.nodes);
    } else {
      const fresh = buildInitialBrainLayout(graph.nodes, graph.edges);
      runBrainForceIterations(graph.nodes, graph.edges, fresh, { repel, linkLength, iterations: 120 });
      layoutRef.current = fresh;
    }
    sceneApiRef.current?.applyPositions();
    sceneApiRef.current?.fitCamera();
  };

  const applyNeonPreset = (preset: NeonThemePreset) => {
    setActivePresetId(preset.id);
    setThemeConfig({ ...preset.theme });
  };

  const updateThemeField = <K extends keyof BrainThemeConfig>(key: K, value: BrainThemeConfig[K]) => {
    setActivePresetId('custom');
    setThemeConfig((prev) => ({ ...prev, [key]: value }));
  };

  const accentHex = themeConfig.folderNeonEdge;
  const accent = { hex: accentHex };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-[#04070d] text-slate-100 select-none"
      role="dialog"
      aria-modal="true"
      aria-label="3D Second Brain"
    >
      {/* Isolated WebGL canvas mount */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* Top center pill toolbar */}
      <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-slate-700/80 bg-[#090f1b]/92 px-2 py-1 shadow-xl">
          <button
            type="button"
            onClick={() => sceneApiRef.current?.fitCamera()}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800"
            title="Fit the whole brain back into view"
          >
            <LocateFixed className="h-3.5 w-3.5" style={{ color: accent.hex }} /> Fit
          </button>
          <button
            type="button"
            onClick={handleRelayout}
            disabled={!graph}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            title="Re-run 3D force layout"
          >
            <Sparkles className="h-3.5 w-3.5" style={{ color: accent.hex }} /> Re-layout
          </button>
          <button
            type="button"
            onClick={() => void scanFolder(rootInput || graph?.rootPath)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
            title="Rescan the current folder"
          >
            <RefreshCw className={'h-3.5 w-3.5 ' + (loading ? 'animate-spin' : '')} /> Rescan
          </button>
          {onToggleMic && (
            <>
              <div className="mx-1 h-4 w-px bg-slate-700/80" />
              <button
                type="button"
                onClick={onToggleMic}
                className={'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ' + (useMic ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30' : 'text-slate-300 hover:bg-slate-800')}
                title="Voice stays active while 3D Second Brain is open — click to mute or unmute Jinky's mic"
              >
                {useMic ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                <span>{voiceSpeaking ? 'Speaking' : useMic ? 'Listening' : 'Mic off'}</span>
              </button>
            </>
          )}
          <div className="mx-1 h-4 w-px bg-slate-700/80" />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-red-500/20 hover:text-red-200"
            title="Close 3D Second Brain (Esc)"
          >
            <X className="h-3.5 w-3.5" /> Close
          </button>
        </div>

        {/* Clickable breadcrumb trail */}
        {breadcrumbNodes.length > 0 && (
          <div className="pointer-events-auto mt-1.5 flex max-w-[min(70vw,640px)] items-center gap-1 overflow-x-auto rounded-full border border-slate-800/90 bg-[#080d16]/88 px-2.5 py-0.5 text-[10px] text-slate-300 shadow-lg">
            {breadcrumbNodes.map((crumb, idx) => (
              <React.Fragment key={crumb.id}>
                {idx > 0 && <ChevronRight className="h-2.5 w-2.5 shrink-0 text-slate-600" />}
                <button
                  type="button"
                  onClick={() => handleSelectNode(crumb.id, false)}
                  className={'max-w-[140px] truncate rounded px-1 py-0.5 hover:bg-slate-800 ' + (idx === breadcrumbNodes.length - 1 ? 'font-semibold text-white' : 'text-slate-400')}
                  title={crumb.path}
                >
                  {crumb.name}
                </button>
              </React.Fragment>
            ))}
            {selectedNode && !selectedNode.isFile && selectedNode.depth > 0 && (
              <button
                type="button"
                onClick={() => void scanFolder(selectedNode.path)}
                className="ml-1 inline-flex shrink-0 items-center gap-1 rounded-full border border-cyan-500/50 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-medium text-cyan-200 hover:bg-cyan-500/25"
                title="Re-scan using this folder as the root"
              >
                <FolderInput className="h-2.5 w-2.5" /> Dive
              </button>
            )}
          </div>
        )}
      </div>

      {/* Left panel */}
      <div className="absolute top-3 left-3 bottom-3 z-20 flex items-start gap-1.5 pointer-events-none">
        {!leftCollapsed ? (
          <aside className="pointer-events-auto flex max-h-full w-64 flex-col gap-2 overflow-y-auto rounded-lg border border-slate-700/80 bg-[#080d16]/92 p-3 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <Brain className="h-4 w-4 shrink-0" style={{ color: accent.hex }} />
                  <h2 className="truncate text-xs font-bold uppercase tracking-wider text-slate-100">
                    Second Brain
                  </h2>
                </div>
                <p className="mt-0.5 text-[10px] text-slate-400">
                  {loading
                    ? 'Scanning folder…'
                    : graph
                      ? `${graph.nodes.length} nodes · ${graph.edges.length} connections${graph.truncated ? ' (capped)' : ''}`
                      : 'Choose a PC folder to scan'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeftCollapsed(true)}
                className="rounded border border-slate-700/80 p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                title="Collapse left panel"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Folder selector */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2 space-y-1.5">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <FolderOpen className="h-3 w-3" /> PC Folder
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setBrowserOpen(true);
                    void browseDirectory(rootInput || graph?.rootPath);
                  }}
                  className="inline-flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-medium text-cyan-200 hover:bg-cyan-500/25"
                >
                  <HardDrive className="h-2.5 w-2.5" /> Browse PC…
                </button>
              </div>
              {roots.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {roots.filter((r) => r.available).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => void scanFolder(preset.path)}
                      className={'rounded border px-1.5 py-0.5 text-[10px] transition-colors ' + (graph?.rootPath === preset.path ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-[#080d16] text-slate-300 hover:bg-slate-800')}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  void scanFolder(rootInput);
                }}
                className="flex gap-1"
              >
                <input
                  type="text"
                  value={rootInput}
                  onChange={(event) => setRootInput(event.target.value)}
                  placeholder="C:\ or any folder path"
                  className="min-w-0 flex-1 rounded border border-slate-700 bg-[#050911] px-2 py-1 text-[10px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="shrink-0 rounded border border-slate-600 bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                >
                  Scan
                </button>
              </form>
              <div className="flex items-center justify-between gap-2 text-[9px] text-slate-400">
                <label className="flex items-center gap-1">
                  <span>Nodes</span>
                  <select
                    value={maxNodes}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setMaxNodes(next);
                      void scanFolder(rootInput || graph?.rootPath, { maxNodes: next });
                    }}
                    className="rounded border border-slate-700 bg-[#050911] px-1 py-0.5 text-[9px] text-slate-200"
                  >
                    <option value={250}>250</option>
                    <option value={420}>420</option>
                    <option value={700}>700</option>
                    <option value={1000}>1000</option>
                  </select>
                </label>
                <label className="flex items-center gap-1">
                  <span>Depth</span>
                  <select
                    value={maxDepth}
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setMaxDepth(next);
                      void scanFolder(rootInput || graph?.rootPath, { maxDepth: next });
                    }}
                    className="rounded border border-slate-700 bg-[#050911] px-1 py-0.5 text-[9px] text-slate-200"
                  >
                    <option value={3}>3</option>
                    <option value={5}>5</option>
                    <option value={8}>8</option>
                  </select>
                </label>
              </div>
              {scanError && <p className="text-[10px] text-red-300">{scanError}</p>}
            </div>

            {/* Bookmarks */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  <Bookmark className="h-3 w-3" /> Bookmarks
                </span>
                <span className="font-mono text-[9px] text-slate-500">{bookmarks.length}/12</span>
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  handleSaveBookmark();
                }}
                className="flex gap-1"
              >
                <input
                  type="text"
                  value={bookmarkLabel}
                  onChange={(event) => setBookmarkLabel(event.target.value)}
                  placeholder="Save current view…"
                  className="min-w-0 flex-1 rounded border border-slate-700 bg-[#050911] px-2 py-1 text-[10px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!graph && !rootInput.trim()}
                  className="shrink-0 rounded border border-slate-600 bg-slate-800 px-2 py-1 text-[10px] font-medium text-slate-100 hover:bg-slate-700 disabled:opacity-40"
                >
                  Save
                </button>
              </form>
              {bookmarks.length > 0 && (
                <div className="max-h-24 space-y-0.5 overflow-y-auto">
                  {bookmarks.map((bm) => (
                    <div key={bm.id} className="flex items-center gap-1 rounded px-1 py-0.5 hover:bg-slate-800/80">
                      <button
                        type="button"
                        onClick={() => handleLoadBookmark(bm)}
                        className="min-w-0 flex-1 truncate text-left text-[10px] text-slate-200"
                        title={bm.rootPath}
                      >
                        {bm.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(bm.id)}
                        className="rounded p-0.5 text-slate-500 hover:text-red-300"
                        title="Delete bookmark"
                      >
                        <Trash2 className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Search (Names / Content) */}
            <div className="space-y-1">
              <div className="flex items-center gap-1 text-[9px]">
                <button
                  type="button"
                  onClick={() => {
                    setSearchMode('names');
                    setContentSearchError(null);
                  }}
                  className={'flex-1 rounded border py-0.5 font-medium ' + (searchMode === 'names' ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-100' : 'border-slate-800 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                >
                  Names
                </button>
                <button
                  type="button"
                  onClick={() => setSearchMode('content')}
                  className={'flex-1 rounded border py-0.5 font-medium ' + (searchMode === 'content' ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-100' : 'border-slate-800 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                >
                  Content
                </button>
              </div>
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (searchMode === 'content') void handleSearchContent();
                }}
                className="relative flex gap-1"
              >
                <Search className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder={searchMode === 'content' ? 'Search inside files…' : 'Search node names...'}
                  className="min-w-0 flex-1 rounded border border-slate-700 bg-[#050911] py-1.5 pr-2 pl-7 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                {searchMode === 'content' && (
                  <button
                    type="submit"
                    disabled={contentSearchLoading || !graph}
                    className="shrink-0 rounded border border-cyan-500/60 bg-cyan-500/15 px-2 text-[10px] font-medium text-cyan-100 hover:bg-cyan-500/25 disabled:opacity-40"
                  >
                    {contentSearchLoading ? '…' : 'Go'}
                  </button>
                )}
              </form>
              {searchMode === 'names' && searchResults.length > 0 && (
                <div className="max-h-36 overflow-y-auto rounded border border-slate-700 bg-[#060b14]">
                  {searchResults.map((node) => (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        handleSelectNode(node.id, false);
                        setSearchQuery('');
                      }}
                      className="flex w-full items-center justify-between gap-2 px-2 py-1 text-left text-[10px] text-slate-200 hover:bg-slate-800"
                    >
                      <span className="truncate">{node.name}</span>
                      <span className="shrink-0 text-slate-500">{node.degree}</span>
                    </button>
                  ))}
                </div>
              )}
              {searchMode === 'content' && contentSearchError && (
                <p className="text-[9px] text-red-300">{contentSearchError}</p>
              )}
              {searchMode === 'content' && contentSearchResults && (
                <div className="max-h-40 overflow-y-auto rounded border border-slate-700 bg-[#060b14] p-1 space-y-1">
                  <div className="px-1 text-[9px] text-slate-400">
                    {contentSearchResults.matches.length} matches in {contentSearchResults.scannedFiles} files{contentSearchResults.truncated ? ' (capped)' : ''}
                  </div>
                  {contentSearchResults.matches.length === 0 ? (
                    <p className="px-1 text-[9px] text-slate-500">No text matches found.</p>
                  ) : (
                    contentSearchResults.matches.map((match) => {
                      const graphNode = graph?.nodes.find((n) => n.path === match.path);
                      return (
                        <button
                          key={`${match.path}:${match.lineNumber ?? 0}`}
                          type="button"
                          onClick={() => {
                            if (graphNode) {
                              handleSelectNode(graphNode.id, false);
                            } else if (!match.isFile) {
                              void scanFolder(match.path);
                            } else {
                              const parent = match.path.replace(/[\\/][^\\/]+$/, '');
                              if (parent) void scanFolder(parent);
                            }
                          }}
                          className="block w-full rounded px-1.5 py-1 text-left hover:bg-slate-800"
                        >
                          <div className="flex items-center justify-between gap-1 text-[9.5px] font-medium text-slate-200">
                            <span className="truncate">{match.name}</span>
                            {match.lineNumber && <span className="shrink-0 font-mono text-[8.5px] text-cyan-300">:{match.lineNumber}</span>}
                          </div>
                          <div className="truncate font-mono text-[8.5px] text-slate-400">{match.snippet}</div>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Inspector */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Inspector
                </span>
                {selectedNode && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleRevealPath(selectedNode.path)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080d16] px-1.5 py-0.5 text-[9px] text-slate-300 hover:bg-slate-800"
                      title="Open this item in your PC file explorer"
                    >
                      <ExternalLink className="h-2.5 w-2.5" /> Reveal
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyPath(selectedNode.path)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080d16] px-1.5 py-0.5 text-[9px] text-slate-300 hover:bg-slate-800"
                      title="Copy full path to clipboard"
                    >
                      {copiedPath ? <Check className="h-2.5 w-2.5 text-emerald-400" /> : <Copy className="h-2.5 w-2.5" />}
                      {copiedPath ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
              {revealNotice && (
                <p className={'mb-1.5 text-[9px] ' + (revealNotice.tone === 'error' ? 'text-red-300' : 'text-emerald-300')}>
                  {revealNotice.text}
                </p>
              )}
              {!selectedNode ? (
                <p className="text-[10px] leading-relaxed text-slate-400">
                  Click a folder to open its accordion drawer — click any fanned inner card to inspect that file directly. Shift-click a second node to trace the shortest path.
                </p>
              ) : (
                <div className="space-y-2 text-[10px]">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: NODE_TYPE_COLORS.get(selectedNode.type) ?? '#94a3b8' }}
                      />
                      <span className="truncate font-semibold text-slate-100">{selectedNode.name}</span>
                      {selectedNode.isFile && (changedPaths.has(selectedNode.path) || isRecentlyModified(selectedNode.modifiedAt)) && (
                        <span className="shrink-0 rounded border border-sky-400/50 bg-sky-500/15 px-1 text-[8px] font-medium text-sky-200">
                          {changedPaths.has(selectedNode.path) ? 'Changed' : 'Recent'}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 break-all font-mono text-[9px] text-slate-400">
                      {selectedNode.relativePath || selectedNode.path}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-slate-400">
                      <span>
                        {selectedNode.isFile
                          ? (isHeavyModelFile(selectedNode) ? `Model · ${formatBytes(selectedNode.sizeBytes)}` : formatBytes(selectedNode.sizeBytes))
                          : selectedFolderStats
                            ? `${formatBytes(selectedFolderStats.totalBytes)} · ${selectedFolderStats.fileCount} files`
                            : 'Folder'}
                      </span>
                      <span>{selectedNode.degree} links</span>
                    </div>
                    {selectedStudioHandoff && (
                      <div className="mt-1.5 rounded border border-amber-500/35 bg-amber-950/20 px-1.5 py-1 text-[9px] text-amber-200">
                        <span className="font-semibold">Use in {selectedStudioHandoff.studioLabel}:</span>{' '}
                        <span className="opacity-85">{selectedStudioHandoff.hint}</span>
                      </div>
                    )}
                    {!selectedNode.isFile && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            const isOpen = openFolderIds.has(selectedNode.id);
                            if (isOpen) {
                              setOpenFolderIds(new Set());
                            } else {
                              setOpenFolderIds(new Set([selectedNode.id]));
                              setDrawerPage(0);
                              setDrawerFilter('');
                              const cnt = graph?.nodes.filter((n) => n.parentId === selectedNode.id && !hiddenTypes.has(n.type)).length ?? 0;
                              sceneApiRef.current?.focusNode(selectedNode.id, Math.min(cnt, DRAWER_PAGE_SIZE));
                            }
                          }}
                          className="rounded border px-1.5 py-0.5 text-[9px] font-medium text-slate-100 hover:bg-slate-800"
                          style={{ borderColor: `${themeConfig.folderNeonEdge}99` }}
                        >
                          {openFolderIds.has(selectedNode.id) ? 'Close grid' : 'Pop open grid'}
                        </button>
                        {selectedNode.depth > 0 && (
                          <button
                            type="button"
                            onClick={() => void scanFolder(selectedNode.path)}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-medium text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <FolderInput className="h-2.5 w-2.5" /> Dive in
                          </button>
                        )}
                        {onAskJinkyAboutNode && selectedFolderStats && (
                          <button
                            type="button"
                            onClick={handleAskJinkyFolder}
                            className="inline-flex items-center gap-1 rounded border border-amber-500/50 bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-200 hover:bg-amber-500/25"
                          >
                            <MessageSquare className="h-2.5 w-2.5" /> Ask Jinky
                          </button>
                        )}
                      </div>
                    )}
                    {!selectedNode.isFile && openFolderIds.has(selectedNode.id) && activeDrawerChildren.length > 0 && (
                      <div className="mt-2 space-y-1 rounded border border-slate-800 bg-[#070c16] p-1.5">
                        <div className="flex items-center justify-between text-[9px] text-slate-400">
                          <span>Items in folder ({activeDrawerChildren.length})</span>
                          {drawerTotalPages > 1 && (
                            <span className="font-mono text-cyan-300">
                              p.{clampedDrawerPage + 1}/{drawerTotalPages}
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={drawerFilter}
                          onChange={(event) => setDrawerFilter(event.target.value)}
                          placeholder="Filter files in folder…"
                          className="w-full rounded border border-slate-700 bg-[#04070d] px-1.5 py-0.5 text-[9.5px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                        />
                        <div className="max-h-28 space-y-0.5 overflow-y-auto">
                          {filteredFolderInspectorItems.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectNode(item.id, false)}
                              className="flex w-full items-center justify-between gap-1 rounded px-1 py-0.5 text-left text-[9px] text-slate-200 hover:bg-slate-800"
                            >
                              <span className="truncate">{item.name}</span>
                              <span className="shrink-0 font-mono text-[8px] text-slate-500">
                                {item.isFile ? formatBytes(item.sizeBytes) : 'dir'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {pathEndNode && pathIds.length > 1 && (
                    <div className="rounded border border-amber-500/40 bg-amber-500/10 p-1.5 text-[9px] text-amber-200">
                      <div className="font-semibold">Shortest path ({pathIds.length - 1} hops)</div>
                      <div className="mt-0.5 break-words">
                        {pathIds.map((id) => nodeMap.get(id)?.name ?? id).join(' → ')}
                      </div>
                    </div>
                  )}

                  {selectedNode.isFile && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-300">
                          <FileText className="h-3 w-3" /> File preview
                        </span>
                        <div className="flex items-center gap-1">
                          {selectedIsMarkdown && fileContent?.isText && (
                            <button
                              type="button"
                              onClick={() => setMarkdownRaw((prev) => !prev)}
                              className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080d16] px-1.5 py-0.5 text-[9px] text-slate-300 hover:bg-slate-800"
                              title="Toggle raw vs rendered Markdown"
                            >
                              {markdownRaw ? <Eye className="h-2.5 w-2.5" /> : <Code className="h-2.5 w-2.5" />}
                              {markdownRaw ? 'Rendered' : 'Raw'}
                            </button>
                          )}
                          {onAskJinkyAboutNode && (
                            <button
                              type="button"
                              onClick={() => {
                                const snippet = fileContent?.isText ? fileContent.content.slice(0, 1200) : (selectedNode.excerpt ?? '');
                                onAskJinkyAboutNode(
                                  `Explain what this file does from my Second Brain (${selectedNode.relativePath}):\n\n${snippet ? '```\n' + snippet + '\n```' : '(no text preview available)'}`,
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded border border-cyan-500/50 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] text-cyan-200 hover:bg-cyan-500/25"
                            >
                              <MessageSquare className="h-2.5 w-2.5" /> Ask Jinky
                            </button>
                          )}
                        </div>
                      </div>
                      {selectedMediaKind && graph ? (
                        <div className="overflow-hidden rounded border border-slate-800 bg-[#050911] p-1">
                          {selectedMediaKind === 'image' && (
                            <img
                              src={`/api/jinky/second-brain/media?rootPath=${encodeURIComponent(graph.rootPath)}&filePath=${encodeURIComponent(selectedNode.path)}`}
                              alt={selectedNode.name}
                              className="max-h-40 w-full rounded object-contain"
                            />
                          )}
                          {selectedMediaKind === 'audio' && (
                            <audio
                              controls
                              className="w-full"
                              src={`/api/jinky/second-brain/media?rootPath=${encodeURIComponent(graph.rootPath)}&filePath=${encodeURIComponent(selectedNode.path)}`}
                            />
                          )}
                          {selectedMediaKind === 'video' && (
                            <video
                              controls
                              className="max-h-40 w-full rounded"
                              src={`/api/jinky/second-brain/media?rootPath=${encodeURIComponent(graph.rootPath)}&filePath=${encodeURIComponent(selectedNode.path)}`}
                            />
                          )}
                        </div>
                      ) : fileLoading ? (
                        <p className="text-[9px] text-slate-400">Loading preview…</p>
                      ) : fileError ? (
                        <p className="text-[9px] text-red-300">{fileError}</p>
                      ) : fileContent && !fileContent.isText ? (
                        <p className="text-[9px] text-slate-400">Binary file — text preview unavailable.</p>
                      ) : fileContent && selectedIsMarkdown && !markdownRaw ? (
                        <SafeMarkdownPreview content={fileContent.content || '(empty file)'} />
                      ) : fileContent ? (
                        <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded border border-slate-800 bg-[#050911] p-1.5 font-mono text-[9px] leading-relaxed text-slate-200 select-text">
                          {fileContent.content || '(empty file)'}
                        </pre>
                      ) : null}
                      {fileContent?.truncated && !selectedMediaKind && (
                        <p className="text-[9px] text-slate-500">Preview truncated to first 64 KB.</p>
                      )}
                    </div>
                  )}

                  {selectedConnections.length > 0 && (
                    <div>
                      <div className="mb-1 text-[9px] font-semibold uppercase tracking-wide text-slate-400">
                        Connections
                      </div>
                      <div className="max-h-28 space-y-0.5 overflow-y-auto">
                        {selectedConnections.map(({ node, kind }) => (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => handleSelectNode(node.id, false)}
                            className="flex w-full items-center justify-between gap-1 rounded px-1 py-0.5 text-left text-[9px] text-slate-300 hover:bg-slate-800"
                          >
                            <span className="truncate">{node.name}</span>
                            <span className="shrink-0 text-slate-500">{kind}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Recent / Changed Activity + Live Watch toggle */}
            {graph && (
              <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2">
                <div className="mb-1 flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    <History className="h-3 w-3 text-sky-400" /> Recent / Changed
                  </span>
                  <button
                    type="button"
                    onClick={() => setLiveWatch((prev) => !prev)}
                    className={'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[8.5px] font-medium ' + (liveWatch ? 'border-sky-500/60 bg-sky-500/15 text-sky-200' : 'border-slate-700 bg-[#080d16] text-slate-400')}
                    title="Poll this folder every 6 seconds and pulse newly edited files in 3D"
                  >
                    <Radio className="h-2.5 w-2.5" /> {liveWatch ? 'Live watch' : 'Paused'}
                  </button>
                </div>
                {recentNodes.length === 0 ? (
                  <p className="text-[9px] text-slate-500">No files modified in the last 24h yet.</p>
                ) : (
                  <div className="max-h-24 space-y-0.5 overflow-y-auto">
                    {recentNodes.map((node) => {
                      const isChanged = changedPaths.has(node.path);
                      return (
                        <button
                          key={node.id}
                          type="button"
                          onClick={() => handleSelectNode(node.id, false)}
                          className="flex w-full items-center justify-between gap-2 rounded px-1.5 py-0.5 text-left text-[10px] text-slate-300 hover:bg-slate-800"
                        >
                          <span className="truncate">{node.name}</span>
                          <span className="shrink-0 text-[8.5px] text-sky-300">{isChanged ? 'new' : '24h'}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Collapsible Storage & Duplicates Audit */}
            {graph && (storageAudit.largestFiles.length > 0 || storageAudit.duplicates.length > 0) && (
              <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2">
                <button
                  type="button"
                  onClick={() => setStorageAuditOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-1 text-left"
                >
                  <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                    <Layers className="h-3 w-3 text-amber-400" /> Storage &amp; Duplicates
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[8.5px] text-amber-300">
                    {storageAudit.duplicates.length > 0
                      ? `${storageAudit.duplicates.length} dup`
                      : `${storageAudit.largestFiles.length} big`}
                    <ChevronRight className={'h-3 w-3 transition-transform ' + (storageAuditOpen ? 'rotate-90' : '')} />
                  </span>
                </button>
                {storageAuditOpen && (
                  <div className="mt-2 space-y-2 text-[9px]">
                    {storageAudit.duplicates.length > 0 && (
                      <div>
                        <div className="mb-1 flex items-center justify-between text-amber-200">
                          <span className="font-semibold">Possible duplicates</span>
                          <span className="font-mono">{formatBytes(storageAudit.totalDuplicateWasteBytes)} extra</span>
                        </div>
                        <div className="max-h-24 space-y-0.5 overflow-y-auto">
                          {storageAudit.duplicates.map((group) => (
                            <button
                              key={group.key}
                              type="button"
                              onClick={() => handleSelectNode(group.nodes[0].id, false)}
                              className="flex w-full items-center justify-between gap-1 rounded px-1 py-0.5 text-left text-slate-300 hover:bg-slate-800"
                              title={group.nodes.map((n) => n.relativePath).join('\n')}
                            >
                              <span className="truncate">{group.name} (×{group.nodes.length})</span>
                              <span className="shrink-0 font-mono text-[8.5px] text-amber-300">{formatBytes(group.sizeBytes)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {storageAudit.largestFiles.length > 0 && (
                      <div>
                        <div className="mb-1 font-semibold text-slate-300">Largest files</div>
                        <div className="max-h-28 space-y-0.5 overflow-y-auto">
                          {storageAudit.largestFiles.map((file) => (
                            <button
                              key={file.id}
                              type="button"
                              onClick={() => handleSelectNode(file.id, false)}
                              className="flex w-full items-center justify-between gap-1 rounded px-1 py-0.5 text-left text-slate-300 hover:bg-slate-800"
                              title={file.relativePath}
                            >
                              <span className="truncate">{file.name}</span>
                              <span className="shrink-0 font-mono text-[8.5px] text-slate-400">{formatBytes(file.sizeBytes)}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Top Hubs */}
            {graph && graph.hubs.length > 0 && (
              <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2">
                <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Top Hubs
                </div>
                <div className="space-y-0.5">
                  {graph.hubs.slice(0, 8).map((hub) => (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => handleSelectNode(hub.id, false)}
                      className={'flex w-full items-center justify-between gap-2 rounded px-1.5 py-0.5 text-left text-[10px] transition-colors ' + (selectedId === hub.id ? 'bg-slate-700/70 text-white' : 'text-slate-300 hover:bg-slate-800')}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: NODE_TYPE_COLORS.get(hub.type) ?? '#94a3b8' }}
                        />
                        <span className="truncate">{hub.name}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[9px] text-slate-400">{hub.degree}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Forces */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Forces</span>
                {layoutMode === 'tree' && <span className="text-[8.5px] text-slate-500">Force mode only</span>}
              </div>
              <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                <span>Repel</span>
                <input
                  type="range"
                  min={40}
                  max={360}
                  value={repel}
                  disabled={layoutMode === 'tree'}
                  onChange={(event) => setRepel(Number(event.target.value))}
                  className="w-28 accent-cyan-400 disabled:opacity-40"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                <span>Link length</span>
                <input
                  type="range"
                  min={10}
                  max={48}
                  value={linkLength}
                  disabled={layoutMode === 'tree'}
                  onChange={(event) => setLinkLength(Number(event.target.value))}
                  className="w-28 accent-cyan-400 disabled:opacity-40"
                />
              </label>
            </div>

            {/* Display */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2 space-y-1">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Display</div>
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Hub labels</span>
                <input type="checkbox" checked={showHubLabels} onChange={(e) => setShowHubLabels(e.target.checked)} className="accent-cyan-400" />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Particle flow</span>
                <input type="checkbox" checked={showParticleFlow} onChange={(e) => setShowParticleFlow(e.target.checked)} className="accent-cyan-400" />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Auto-rotate</span>
                <input type="checkbox" checked={autoRotate} onChange={(e) => setAutoRotate(e.target.checked)} className="accent-cyan-400" />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Starfield</span>
                <input type="checkbox" checked={showStarfield} onChange={(e) => setShowStarfield(e.target.checked)} className="accent-cyan-400" />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Neon bloom</span>
                <input type="checkbox" checked={enableBloom} onChange={(e) => setEnableBloom(e.target.checked)} className="accent-cyan-400" />
              </label>
              <label className="flex cursor-pointer items-center justify-between text-[10px] text-slate-300">
                <span>Isolate branch</span>
                <input type="checkbox" checked={isolateBranch} onChange={(e) => setIsolateBranch(e.target.checked)} className="accent-cyan-400" />
              </label>
            </div>

            {/* Neon Color Theme Customizer */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Neon Customizer
                </span>
                <button
                  type="button"
                  onClick={() => applyNeonPreset(NEON_THEME_PRESETS[0])}
                  className="text-[9px] text-slate-400 hover:text-slate-100"
                  title="Reset to Crimson Red default theme"
                >
                  Reset
                </button>
              </div>

              <div className="grid grid-cols-1 gap-1">
                {NEON_THEME_PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyNeonPreset(preset)}
                      className={'flex items-center justify-between gap-2 rounded border px-2 py-1 text-left text-[10px] font-medium transition-colors ' + (isActive ? 'bg-slate-800/90 text-white' : 'border-slate-700/80 bg-[#080d16] text-slate-300 hover:bg-slate-800')}
                      style={isActive ? { borderColor: preset.swatch } : undefined}
                    >
                      <span className="flex items-center gap-1.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-sm border border-white/25"
                          style={{ backgroundColor: preset.swatch }}
                        />
                        <span>{preset.label}</span>
                      </span>
                      <span className="font-mono text-[9px] text-slate-400">
                        {preset.swatch.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 border-t border-slate-800/90 pt-2">
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                  <span>Folder Neon Edge</span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-slate-400 uppercase">{themeConfig.folderNeonEdge}</span>
                    <input
                      type="color"
                      value={themeConfig.folderNeonEdge}
                      onChange={(event) => updateThemeField('folderNeonEdge', event.target.value)}
                      className="h-5 w-7 cursor-pointer rounded border border-slate-600 bg-transparent p-0"
                    />
                  </span>
                </label>
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                  <span>3D Pathline</span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-slate-400 uppercase">{themeConfig.pathlineColor}</span>
                    <input
                      type="color"
                      value={themeConfig.pathlineColor}
                      onChange={(event) => updateThemeField('pathlineColor', event.target.value)}
                      className="h-5 w-7 cursor-pointer rounded border border-slate-600 bg-transparent p-0"
                    />
                  </span>
                </label>
                <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                  <span>File Card Accent</span>
                  <span className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-slate-400 uppercase">{themeConfig.fileCardAccent}</span>
                    <input
                      type="color"
                      value={themeConfig.fileCardAccent}
                      onChange={(event) => updateThemeField('fileCardAccent', event.target.value)}
                      className="h-5 w-7 cursor-pointer rounded border border-slate-600 bg-transparent p-0"
                    />
                  </span>
                </label>
              </div>

              <div className="space-y-1.5 border-t border-slate-800/90 pt-2">
                <label className="block space-y-0.5 text-[10px] text-slate-300">
                  <span className="flex items-center justify-between">
                    <span>Glass Opacity</span>
                    <span className="font-mono text-[9px] text-slate-400">{Math.round(themeConfig.glassOpacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.05}
                    max={0.85}
                    step={0.01}
                    value={themeConfig.glassOpacity}
                    onChange={(event) => updateThemeField('glassOpacity', Number(event.target.value))}
                    className="w-full"
                    style={{ accentColor: themeConfig.folderNeonEdge }}
                  />
                </label>
                <label className="block space-y-0.5 text-[10px] text-slate-300">
                  <span className="flex items-center justify-between">
                    <span>Neon Glow</span>
                    <span className="font-mono text-[9px] text-slate-400">{Math.round(themeConfig.neonGlowIntensity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.10}
                    max={1.50}
                    step={0.01}
                    value={themeConfig.neonGlowIntensity}
                    onChange={(event) => updateThemeField('neonGlowIntensity', Number(event.target.value))}
                    className="w-full"
                    style={{ accentColor: themeConfig.pathlineColor }}
                  />
                </label>
              </div>

              <div className="space-y-1.5 border-t border-slate-800/90 pt-2">
                <div className="grid grid-cols-3 gap-1">
                  <button
                    type="button"
                    onClick={() => setColorMode('type')}
                    className={'rounded border py-1 text-[9.5px] font-medium ' + (colorMode === 'type' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                    style={colorMode === 'type' ? { borderColor: themeConfig.folderNeonEdge } : undefined}
                  >
                    Neon
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorMode('heatmap')}
                    className={'rounded border py-1 text-[9.5px] font-medium ' + (colorMode === 'heatmap' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                    style={colorMode === 'heatmap' ? { borderColor: themeConfig.folderNeonEdge } : undefined}
                  >
                    Links
                  </button>
                  <button
                    type="button"
                    onClick={() => setColorMode('size')}
                    className={'rounded border py-1 text-[9.5px] font-medium ' + (colorMode === 'size' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                    style={colorMode === 'size' ? { borderColor: themeConfig.folderNeonEdge } : undefined}
                  >
                    Size
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setLayoutMode('force')}
                    className={'rounded border py-1 text-[9.5px] font-medium ' + (layoutMode === 'force' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                    style={layoutMode === 'force' ? { borderColor: themeConfig.pathlineColor } : undefined}
                  >
                    Force layout
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('tree')}
                    className={'rounded border py-1 text-[9.5px] font-medium ' + (layoutMode === 'tree' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                    style={layoutMode === 'tree' ? { borderColor: themeConfig.pathlineColor } : undefined}
                  >
                    Tree shelves
                  </button>
                </div>
              </div>
            </div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={() => setLeftCollapsed(false)}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#080d16]/92 px-2 py-1.5 text-[10px] font-medium text-slate-200 hover:bg-slate-800"
          >
            <ChevronRight className="h-3.5 w-3.5" /> Brain
          </button>
        )}
      </div>

      {/* Right Filter panel */}
      <div className="pointer-events-none absolute top-3 right-3 z-20 flex items-start gap-1.5">
        {!rightCollapsed ? (
          <aside className="pointer-events-auto w-44 rounded-lg border border-slate-700/80 bg-[#080d16]/92 p-3 shadow-2xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Filter</span>
              <button
                type="button"
                onClick={() => setRightCollapsed(true)}
                className="rounded border border-slate-700/80 p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                title="Collapse filter panel"
              >
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
            <div className="space-y-1">
              {NODE_TYPE_META.map((item) => {
                const count = graph?.typeCounts[item.type] ?? 0;
                const isHidden = hiddenTypes.has(item.type);
                return (
                  <button
                    key={item.type}
                    type="button"
                    onClick={() => toggleTypeFilter(item.type)}
                    className={'flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-[10px] transition-opacity hover:bg-slate-800/80 ' + (isHidden ? 'opacity-35 line-through' : 'opacity-100')}
                  >
                    <span className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-slate-200">{item.label}</span>
                    </span>
                    <span className="font-mono text-[9px] text-slate-400">{count}</span>
                  </button>
                );
              })}
            </div>
            {hiddenTypes.size > 0 && (
              <button
                type="button"
                onClick={() => setHiddenTypes(new Set())}
                className="mt-2 w-full rounded border border-slate-700 py-1 text-[9px] text-slate-300 hover:bg-slate-800"
              >
                Show all types
              </button>
            )}

            <div className="mt-3 border-t border-slate-800 pt-2">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Edges</div>
              <div className="space-y-1">
                {EDGE_KIND_META.map((item) => {
                  const count = edgeKindCounts[item.kind] ?? 0;
                  const isHidden = hiddenEdgeKinds.has(item.kind);
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => toggleEdgeKindFilter(item.kind)}
                      className={'flex w-full items-center justify-between gap-2 rounded px-1.5 py-1 text-left text-[10px] transition-opacity hover:bg-slate-800/80 ' + (isHidden ? 'opacity-35 line-through' : 'opacity-100')}
                    >
                      <span className="flex items-center gap-2">
                        <span className="h-1.5 w-3 rounded-sm" style={{ backgroundColor: item.color }} />
                        <span className="text-slate-200">{item.label}</span>
                      </span>
                      <span className="font-mono text-[9px] text-slate-400">{count}</span>
                    </button>
                  );
                })}
              </div>
              {hiddenEdgeKinds.size > 0 && (
                <button
                  type="button"
                  onClick={() => setHiddenEdgeKinds(new Set())}
                  className="mt-2 w-full rounded border border-slate-700 py-1 text-[9px] text-slate-300 hover:bg-slate-800"
                >
                  Show all edges
                </button>
              )}
            </div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={() => setRightCollapsed(false)}
            className="pointer-events-auto inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-[#080d16]/92 px-2 py-1.5 text-[10px] font-medium text-slate-200 hover:bg-slate-800"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Filter
          </button>
        )}
      </div>

      {/* Floating pop-up folder grid sort, filter, pagination & close bar */}
      {activeDrawerFolderNode && (activeDrawerAllChildren.length > 0 || drawerFilter.trim().length > 0) && (
        <div className="pointer-events-auto absolute bottom-11 left-1/2 z-20 flex max-w-[94vw] -translate-x-1/2 flex-wrap items-center justify-center gap-1.5 rounded-full border border-slate-700/90 bg-[#080d16]/94 px-3 py-1 text-[10px] text-slate-200 shadow-2xl">
          <span className="max-w-[140px] truncate font-semibold text-white">
            {activeDrawerFolderNode.name}
          </span>
          <span className="text-slate-500">
            {activeDrawerChildren.length}/{activeDrawerAllChildren.length}
          </span>
          <div className="h-3.5 w-px bg-slate-700" />
          <div className="flex items-center gap-0.5" role="group" aria-label="Sort pop-up grid">
            {(['name', 'size', 'recent'] as DrawerSortMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setDrawerSort(mode);
                  setDrawerPage(0);
                }}
                className={'rounded-full px-1.5 py-0.5 text-[9px] capitalize transition-colors ' + (drawerSort === mode ? 'bg-cyan-500/25 font-semibold text-cyan-100' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200')}
              >
                {mode}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={drawerFilter}
            onChange={(event) => {
              setDrawerFilter(event.target.value);
              setDrawerPage(0);
            }}
            placeholder="Filter…"
            aria-label="Filter files in pop-up grid"
            className="w-24 rounded-full border border-slate-700 bg-[#050911] px-2 py-0.5 text-[9.5px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
          {drawerTotalPages > 1 && (
            <>
              <div className="h-3.5 w-px bg-slate-700" />
              <button
                type="button"
                disabled={clampedDrawerPage === 0}
                onClick={() => setDrawerPage((p) => Math.max(0, p - 1))}
                className="inline-flex items-center gap-0.5 rounded-full border border-slate-700 px-2 py-0.5 hover:bg-slate-800 disabled:opacity-35"
                title="Previous page of files"
              >
                <ChevronLeft className="h-3 w-3" /> Prev
              </button>
              <span className="font-mono text-[10px] text-cyan-200">
                {clampedDrawerPage + 1} / {drawerTotalPages}
              </span>
              <button
                type="button"
                disabled={clampedDrawerPage >= drawerTotalPages - 1}
                onClick={() => setDrawerPage((p) => Math.min(drawerTotalPages - 1, p + 1))}
                className="inline-flex items-center gap-0.5 rounded-full border border-slate-700 px-2 py-0.5 hover:bg-slate-800 disabled:opacity-35"
                title="Next page of files"
              >
                Next <ChevronRight className="h-3 w-3" />
              </button>
            </>
          )}
          <div className="h-3.5 w-px bg-slate-700" />
          <button
            type="button"
            onClick={() => setOpenFolderIds(new Set())}
            className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-slate-300 hover:bg-red-500/20 hover:text-red-200"
            title="Close popped-up folder grid"
          >
            <X className="h-3 w-3" /> Close grid
          </button>
        </div>
      )}

      {/* Bottom control hint */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-slate-800/80 bg-[#080d16]/85 px-3 py-1 text-[10px] text-slate-400">
        drag = orbit · scroll = zoom · hover = peek folder · click folder = pop up grid · shift+click = trace path · esc = close
      </div>

      {/* Inline PC drive & folder browser */}
      {browserOpen && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Browse PC folders"
        >
          <div className="flex max-h-[80vh] w-full max-w-lg flex-col rounded-lg border border-slate-700 bg-[#080d16] shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-3 py-2">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-cyan-300" />
                <span className="text-xs font-semibold text-slate-100">Choose any PC folder or drive</span>
              </div>
              <button
                type="button"
                onClick={() => setBrowserOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 px-3 py-2">
              {(browseResult?.drives ?? drives).map((drive) => (
                <button
                  key={drive.path}
                  type="button"
                  onClick={() => void browseDirectory(drive.path)}
                  className={'rounded border px-2 py-0.5 text-[10px] font-medium ' + (browseResult?.currentPath === drive.path ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-[#0b1220] text-slate-200 hover:bg-slate-800')}
                >
                  {drive.label}
                </button>
              ))}
              {browseResult?.parentPath && (
                <button
                  type="button"
                  onClick={() => void browseDirectory(browseResult.parentPath!)}
                  className="ml-auto inline-flex items-center gap-1 rounded border border-slate-700 bg-[#0b1220] px-2 py-0.5 text-[10px] text-slate-200 hover:bg-slate-800"
                >
                  <ArrowUp className="h-3 w-3" /> Up
                </button>
              )}
            </div>

            <div className="border-b border-slate-800 bg-[#050911] px-3 py-1.5 font-mono text-[10px] text-slate-300 break-all">
              {browseResult?.currentPath ?? 'Loading…'}
            </div>

            <div className="min-h-[200px] flex-1 overflow-y-auto p-2">
              {browseLoading ? (
                <p className="p-2 text-[11px] text-slate-400">Reading folders…</p>
              ) : browseError ? (
                <p className="p-2 text-[11px] text-red-300">{browseError}</p>
              ) : browseResult && browseResult.folders.length === 0 ? (
                <p className="p-2 text-[11px] text-slate-400">No subfolders here. You can still scan this folder.</p>
              ) : (
                <div className="grid grid-cols-1 gap-0.5 sm:grid-cols-2">
                  {(browseResult?.folders ?? []).map((folder) => (
                    <button
                      key={folder.path}
                      type="button"
                      onClick={() => void browseDirectory(folder.path)}
                      className="flex items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] text-slate-200 hover:bg-slate-800"
                    >
                      <Folder className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                      <span className="truncate">{folder.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-800 px-3 py-2">
              <button
                type="button"
                onClick={() => setBrowserOpen(false)}
                className="rounded border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!browseResult?.currentPath}
                onClick={() => {
                  if (!browseResult?.currentPath) return;
                  setBrowserOpen(false);
                  void scanFolder(browseResult.currentPath);
                }}
                className="rounded border border-cyan-500/70 bg-cyan-500/20 px-3 py-1 text-[11px] font-medium text-cyan-100 hover:bg-cyan-500/30 disabled:opacity-40"
              >
                Scan this folder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
