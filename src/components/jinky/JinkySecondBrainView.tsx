import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ArrowUp,
  Brain,
  ChevronLeft,
  ChevronRight,
  FileText,
  Folder,
  FolderOpen,
  HardDrive,
  LocateFixed,
  MessageSquare,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  SecondBrainBrowseResult,
  SecondBrainDrive,
  SecondBrainFileContent,
  SecondBrainGraph,
  SecondBrainNode,
  SecondBrainNodeType,
  SecondBrainRootPreset,
} from '../../types/secondBrain';
import {
  buildInitialBrainLayout,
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
  type BrainNodeVisual,
  type BrainThemeConfig,
  type NeonThemePreset,
} from './secondBrainHologram';

interface JinkySecondBrainViewProps {
  onClose: () => void;
  onAskJinkyAboutNode?: (prompt: string) => void;
  onActivity?: (title: string, detail?: string, tone?: 'normal' | 'success' | 'error') => void;
  useMic?: boolean;
  voiceSpeaking?: boolean;
  onToggleMic?: () => void;
}

type ColorMode = 'type' | 'heatmap';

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
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function heatmapHex(ratio: number): string {
  const t = Math.max(0, Math.min(1, ratio));
  if (t < 0.35) return '#2563eb';
  if (t < 0.65) return '#22d3ee';
  if (t < 0.85) return '#facc15';
  return '#fb7185';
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
  const [roots, setRoots] = useState<SecondBrainRootPreset[]>([]);
  const [drives, setDrives] = useState<SecondBrainDrive[]>([]);
  const [rootInput, setRootInput] = useState('');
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
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pathEndId, setPathEndId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [fileContent, setFileContent] = useState<SecondBrainFileContent | null>(null);
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const [repel, setRepel] = useState(145);
  const [linkLength, setLinkLength] = useState(20);
  const [showHubLabels, setShowHubLabels] = useState(true);
  const [showParticleFlow, setShowParticleFlow] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [showStarfield, setShowStarfield] = useState(true);
  const [themeConfig, setThemeConfig] = useState<BrainThemeConfig>(() => ({ ...DEFAULT_THEME_CONFIG }));
  const [activePresetId, setActivePresetId] = useState<NeonThemePreset['id'] | 'custom'>('crimson');
  const [openFolderIds, setOpenFolderIds] = useState<Set<string>>(() => new Set());
  const [colorMode, setColorMode] = useState<ColorMode>('type');
  const [hiddenTypes, setHiddenTypes] = useState<Set<SecondBrainNodeType>>(() => new Set());
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const layoutRef = useRef<Map<string, BrainLayoutVec3>>(new Map());
  const graphRef = useRef<SecondBrainGraph | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const openFolderIdsRef = useRef<Set<string>>(openFolderIds);
  const pathIdsRef = useRef<string[]>([]);
  const showHubLabelsRef = useRef(showHubLabels);
  const showParticleFlowRef = useRef(showParticleFlow);
  const autoRotateRef = useRef(autoRotate);
  const showStarfieldRef = useRef(showStarfield);
  const themeConfigRef = useRef<BrainThemeConfig>(themeConfig);
  const colorModeRef = useRef(colorMode);
  const hiddenTypesRef = useRef(hiddenTypes);

  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const sceneApiRef = useRef<{
    rebuildScene: (nextGraph: SecondBrainGraph) => void;
    applyPositions: () => void;
    updateVisualStyles: () => void;
    fitCamera: () => void;
    focusNode: (nodeId: string) => void;
  } | null>(null);

  const pathIds = useMemo(() => {
    if (!graph || !selectedId || !pathEndId || selectedId === pathEndId) return [];
    return findShortestBrainPath(graph.edges, selectedId, pathEndId);
  }, [graph, selectedId, pathEndId]);

  const nodeMap = useMemo(
    () => new Map((graph?.nodes ?? []).map((node) => [node.id, node])),
    [graph],
  );

  const selectedNode = selectedId ? nodeMap.get(selectedId) ?? null : null;
  const pathEndNode = pathEndId ? nodeMap.get(pathEndId) ?? null : null;

  const selectedConnections = useMemo(() => {
    if (!graph || !selectedId) return [];
    const seen = new Set<string>();
    const list: Array<{ node: SecondBrainNode; kind: string }> = [];
    for (const edge of graph.edges) {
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
  }, [graph, nodeMap, selectedId]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || !graph) return [];
    return graph.nodes
      .filter((node) =>
        node.name.toLowerCase().includes(q)
        || node.relativePath.toLowerCase().includes(q)
        || (node.tags?.some((tag) => tag.includes(q)) ?? false),
      )
      .sort((a, b) => b.degree - a.degree)
      .slice(0, 12);
  }, [graph, searchQuery]);

  // Keep refs synced for the WebGL loop without tearing down the canvas.
  useEffect(() => { graphRef.current = graph; }, [graph]);
  useEffect(() => { selectedIdRef.current = selectedId; sceneApiRef.current?.updateVisualStyles(); }, [selectedId]);
  useEffect(() => { hoveredIdRef.current = hoveredId; sceneApiRef.current?.updateVisualStyles(); }, [hoveredId]);
  useEffect(() => { openFolderIdsRef.current = openFolderIds; sceneApiRef.current?.updateVisualStyles(); }, [openFolderIds]);
  useEffect(() => { pathIdsRef.current = pathIds; sceneApiRef.current?.updateVisualStyles(); }, [pathIds]);
  useEffect(() => { showHubLabelsRef.current = showHubLabels; sceneApiRef.current?.updateVisualStyles(); }, [showHubLabels]);
  useEffect(() => { showParticleFlowRef.current = showParticleFlow; sceneApiRef.current?.updateVisualStyles(); }, [showParticleFlow]);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { showStarfieldRef.current = showStarfield; sceneApiRef.current?.updateVisualStyles(); }, [showStarfield]);
  useEffect(() => { themeConfigRef.current = themeConfig; sceneApiRef.current?.updateVisualStyles(); }, [themeConfig]);
  useEffect(() => { colorModeRef.current = colorMode; sceneApiRef.current?.updateVisualStyles(); }, [colorMode]);
  useEffect(() => { hiddenTypesRef.current = hiddenTypes; sceneApiRef.current?.updateVisualStyles(); }, [hiddenTypes]);

  const scanFolder = useCallback(async (targetPath?: string, overrides?: { maxNodes?: number; maxDepth?: number }) => {
    setLoading(true);
    setScanError(null);
    setSelectedId(null);
    setPathEndId(null);
    setOpenFolderIds(new Set());
    setFileContent(null);
    setFileError(null);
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
      setRootInput(data.rootPath);
      const initialPositions = buildInitialBrainLayout(data.nodes, data.edges);
      runBrainForceIterations(data.nodes, data.edges, initialPositions, {
        repel,
        linkLength,
        iterations: 110,
      });
      layoutRef.current = initialPositions;
      graphRef.current = data;
      setGraph(data);
      sceneApiRef.current?.rebuildScene(data);
      onActivity?.('Second Brain scanned', `${data.nodes.length} nodes · ${data.edges.length} connections in ${data.rootLabel}`, 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to scan folder.';
      setScanError(msg);
      onActivity?.('Second Brain scan failed', msg, 'error');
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
      if (active) await scanFolder();
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-run light layout relaxation when Repel or Link length changes.
  useEffect(() => {
    const activeGraph = graphRef.current;
    if (!activeGraph || activeGraph.nodes.length === 0) return;
    runBrainForceIterations(activeGraph.nodes, activeGraph.edges, layoutRef.current, {
      repel,
      linkLength,
      iterations: 28,
    });
    sceneApiRef.current?.applyPositions();
  }, [repel, linkLength]);

  // Read file preview when selecting a file node.
  useEffect(() => {
    if (!graph || !selectedNode || !selectedNode.isFile) {
      setFileContent(null);
      setFileError(null);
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

  // Escape key closes the 3D view.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSelectNode = useCallback((nodeId: string, shiftKey = false) => {
    if (shiftKey && selectedIdRef.current && selectedIdRef.current !== nodeId) {
      setPathEndId(nodeId);
      sceneApiRef.current?.focusNode(nodeId);
      return;
    }
    const clickedNode = graphRef.current?.nodes.find((item) => item.id === nodeId);
    const wasSelected = selectedIdRef.current === nodeId;
    setPathEndId(null);
    setSelectedId(nodeId);
    if (clickedNode && !clickedNode.isFile) {
      setOpenFolderIds((prev) => {
        const next = new Set(prev);
        if (wasSelected && next.has(nodeId)) next.delete(nodeId);
        else next.add(nodeId);
        return next;
      });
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

    // Starfield background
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
      size: 1.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    const hologramAssets = createSharedHologramAssets();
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

      for (let i = 0; i < currentGraph.edges.length; i += 1) {
        const edge = currentGraph.edges[i];
        const srcNode = nodeById.get(edge.source);
        const dstNode = nodeById.get(edge.target);
        if (!srcNode || !dstNode || hidden.has(srcNode.type) || hidden.has(dstNode.type)) continue;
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
      const relatedSet = new Set<string>(activeNodes);
      if (focusId) {
        relatedSet.add(focusId);
        for (const edge of currentGraph.edges) {
          if (edge.source === focusId) relatedSet.add(edge.target);
          else if (edge.target === focusId) relatedSet.add(edge.source);
        }
      }

      const hidden = hiddenTypesRef.current;
      const showAllLabels = showHubLabelsRef.current;
      const isHeatmap = colorModeRef.current === 'heatmap';

      _tmpFileColor.set(theme.fileCardAccent);

      for (const node of currentGraph.nodes) {
        const visible = !hidden.has(node.type);
        const visual = nodeVisuals.get(node.id);
        if (!visual) continue;
        visual.group.visible = visible;
        if (!visible) {
          const sp = labelSprites.get(node.id);
          if (sp) sp.visible = false;
          continue;
        }

        const isPathNode = pathSet.has(node.id);
        const isHovered = node.id === hoveredIdRef.current;
        const isSelected = node.id === selectedIdRef.current;
        const isOpen = openIds.has(node.id);
        const isRelated = !focusId || relatedSet.has(node.id) || isPathNode;
        const dimFactor = isRelated ? 1 : 0.28;

        if (visual.kind === 'folder') {
          const hexColor = isPathNode && activePath.length > 1
            ? '#fde047'
            : isHeatmap
              ? heatmapHex(node.degree / Math.max(1, maxDegree))
              : theme.folderNeonEdge;
          _tmpColor.set(hexColor);
          const edgeBoost = isHovered || isSelected || isOpen ? 1.45 : isPathNode ? 1.3 : 1.0;

          visual.backGlassMat.opacity = glassOp * (isRelated ? 1 : 0.55);
          visual.frontGlassMat.opacity = Math.min(0.96, (glassOp + 0.04) * (isRelated ? 1 : 0.55));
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
          visual.tabLabelMat.opacity = isRelated ? 0.98 : 0.30;
          visual.frontLabelMat.opacity = isRelated ? 0.92 : 0.25;

          visual.haloMat.color.copy(_tmpColor);
          visual.haloMat.opacity = Math.min(0.75, ((visual.isHub ? 0.34 : 0.18) * glow * edgeBoost) * dimFactor);

          for (const inner of visual.innerCards) {
            inner.glassMat.emissive.copy(_tmpFileColor);
            inner.glassMat.emissiveIntensity = ((inner.isHeavy ? 0.36 : 0.18) * glow * (isOpen ? 1.35 : 1)) * dimFactor;
            inner.glassMat.opacity = Math.min(0.9, (glassOp + (inner.isHeavy ? 0.20 : 0.08)) * (isOpen ? 1.1 : 0.9));
            inner.edgeMat.color.copy(_tmpFileColor);
            inner.edgeMat.opacity = Math.min(1, ((inner.isHeavy ? 0.96 : 0.72) * glow * (isOpen ? 1.3 : 1)) * dimFactor);
            inner.barMat.color.copy(_tmpFileColor);
            inner.barMat.opacity = Math.min(1, (0.90 * glow * (isOpen ? 1.2 : 1)) * dimFactor);
          }

          const wantHubLabel =
            isHovered
            || isSelected
            || isPathNode
            || (showAllLabels && hubIds.has(node.id));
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
            (sprite.material as THREE.SpriteMaterial).opacity = isRelated ? 0.96 : 0.22;
          }
        } else {
          // Leaf glass data card or heavy .gguf/.safetensors model block
          const hexColor = isPathNode && activePath.length > 1
            ? '#fde047'
            : isHeatmap
              ? heatmapHex(node.degree / Math.max(1, maxDegree))
              : theme.fileCardAccent;
          _tmpColor.set(hexColor);
          const focusBoost = isHovered || isSelected ? 1.45 : isPathNode ? 1.3 : 1.0;

          visual.glassMat.opacity = Math.min(0.95, (glassOp + (visual.isHeavy ? 0.22 : 0.08)) * (isRelated ? 1 : 0.50));
          visual.glassMat.emissive.copy(_tmpColor);
          visual.glassMat.emissiveIntensity = ((visual.isHeavy ? 0.36 : 0.14) * glow * focusBoost) * dimFactor;
          visual.edgeMat.color.copy(_tmpColor);
          visual.edgeMat.opacity = Math.min(1, ((visual.isHeavy ? 0.98 : 0.80) * glow * focusBoost) * dimFactor);
          visual.barMat.color.copy(_tmpColor);
          visual.barMat.opacity = Math.min(1, (0.95 * glow * focusBoost) * dimFactor);
          visual.labelMat.opacity = isRelated ? 0.96 : 0.28;
          if (visual.coreMat) {
            visual.coreMat.color.copy(_tmpColor);
            visual.coreMat.emissive.copy(_tmpColor);
            visual.coreMat.emissiveIntensity = (0.62 * glow * focusBoost) * dimFactor;
            visual.coreMat.opacity = isRelated ? 0.30 : 0.08;
          }
          visual.haloMat.color.copy(_tmpColor);
          visual.haloMat.opacity = Math.min(0.75, ((visual.isHeavy ? 0.42 : 0.15) * glow * focusBoost) * dimFactor);

          const wantCardLabel = isHovered || isSelected || isPathNode;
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
            (sprite.material as THREE.SpriteMaterial).opacity = isRelated ? 0.96 : 0.22;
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

    const focusNode = (nodeId: string) => {
      const pos = layoutRef.current.get(nodeId);
      if (!pos) return;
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
          size: 1.35,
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

    const getHitNodeId = (event: PointerEvent): string | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      const visibleHit = hits.find((hit) => hit.object.parent?.visible ?? hit.object.visible);
      return (visibleHit?.object.userData?.nodeId as string | undefined) ?? null;
    };

    const onPointerDown = (event: PointerEvent) => {
      pointerDownPos = { x: event.clientX, y: event.clientY };
    };
    const onPointerUp = (event: PointerEvent) => {
      const moved = Math.hypot(event.clientX - pointerDownPos.x, event.clientY - pointerDownPos.y);
      if (moved > 5) return;
      const hitId = getHitNodeId(event);
      if (hitId) {
        handleSelectNode(hitId, event.shiftKey);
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
      const hitId = getHitNodeId(event);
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

      for (const visual of nodeVisuals.values()) {
        if (!visual.group.visible) continue;
        const pos = layoutRef.current.get(visual.nodeId);
        if (pos) {
          // Keep every folder & card upright in 3D space while facing the viewer cleanly around Y
          visual.group.rotation.y = Math.atan2(camX - pos.x, camZ - pos.z);
        }

        const isHovered = visual.nodeId === hovered;
        const isSelected = visual.nodeId === selected;

        if (visual.kind === 'folder') {
          const isOpen = openIds.has(visual.nodeId);
          // Hover tilts front cover forward ~15° (0.262 rad); Open slides cover forward on Z and fans inner cards
          const targetTilt = isOpen ? 0.35 : isHovered ? 0.262 : 0;
          const targetFrontZ = isOpen ? FOLDER_FRONT_REST_Z + 0.78 : FOLDER_FRONT_REST_Z;
          const targetFan = isOpen ? 1 : 0;
          const targetScale = visual.baseScale * (isOpen ? 1.12 : isHovered || isSelected ? 1.07 : 1.0);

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

            // Fan cards smoothly upward and outward like an accordion drawer in local 3D space
            const openX = spread * 0.92;
            const openY = 0.22 + frac * 0.88;
            const openZ = FOLDER_BACK_Z + 0.26 + frac * 0.62;
            const openRotX = -0.06 + frac * 0.26;
            const openRotZ = -spread * 0.14;

            inner.group.position.set(
              restX + (openX - restX) * fan,
              restY + (openY - restY) * fan,
              restZ + (openZ - restZ) * fan,
            );
            inner.group.rotation.x = openRotX * fan;
            inner.group.rotation.z = openRotZ * fan;
          }
        } else {
          const targetScale = visual.baseScale * (isSelected ? 1.24 : isHovered ? 1.15 : 1.0);
          visual.currentScale = THREE.MathUtils.damp(visual.currentScale, targetScale, 8.5, dt);
          visual.group.scale.setScalar(visual.currentScale);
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
          if (!a || !b || !srcNode || !dstNode || hidden.has(srcNode.type) || hidden.has(dstNode.type)) {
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
      renderer.render(scene, camera);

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

  const handleRelayout = () => {
    if (!graph) return;
    const fresh = buildInitialBrainLayout(graph.nodes, graph.edges);
    runBrainForceIterations(graph.nodes, graph.edges, fresh, { repel, linkLength, iterations: 120 });
    layoutRef.current = fresh;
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

            {/* Search */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search the brain..."
                className="w-full rounded border border-slate-700 bg-[#050911] py-1.5 pr-2 pl-7 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              {searchResults.length > 0 && (
                <div className="mt-1 max-h-36 overflow-y-auto rounded border border-slate-700 bg-[#060b14]">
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
            </div>

            {/* Inspector */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2">
              <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Inspector
              </div>
              {!selectedNode ? (
                <p className="text-[10px] leading-relaxed text-slate-400">
                  Click a node to focus it — only that node and its connections light up, and you can read its file here. Shift-click a second node to trace the shortest path.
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
                    </div>
                    <div className="mt-0.5 break-all font-mono text-[9px] text-slate-400">
                      {selectedNode.relativePath}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-slate-400">
                      <span>{selectedNode.isFile ? (isHeavyModelFile(selectedNode) ? `Model · ${formatBytes(selectedNode.sizeBytes)}` : formatBytes(selectedNode.sizeBytes)) : 'Folder'}</span>
                      <span>{selectedNode.degree} links</span>
                      {!selectedNode.isFile && (
                        <button
                          type="button"
                          onClick={() => {
                            setOpenFolderIds((prev) => {
                              const next = new Set(prev);
                              if (next.has(selectedNode.id)) next.delete(selectedNode.id);
                              else next.add(selectedNode.id);
                              return next;
                            });
                          }}
                          className="rounded border px-1.5 py-0.5 text-[9px] font-medium text-slate-100 hover:bg-slate-800"
                          style={{ borderColor: `${themeConfig.folderNeonEdge}99` }}
                        >
                          {openFolderIds.has(selectedNode.id) ? 'Close drawer' : 'Open drawer'}
                        </button>
                      )}
                    </div>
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
                      {fileLoading ? (
                        <p className="text-[9px] text-slate-400">Loading preview…</p>
                      ) : fileError ? (
                        <p className="text-[9px] text-red-300">{fileError}</p>
                      ) : fileContent && !fileContent.isText ? (
                        <p className="text-[9px] text-slate-400">Binary file — text preview unavailable.</p>
                      ) : fileContent ? (
                        <pre className="max-h-36 overflow-auto whitespace-pre-wrap break-words rounded border border-slate-800 bg-[#050911] p-1.5 font-mono text-[9px] leading-relaxed text-slate-200 select-text">
                          {fileContent.content || '(empty file)'}
                        </pre>
                      ) : null}
                      {fileContent?.truncated && (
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
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Forces</div>
              <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                <span>Repel</span>
                <input
                  type="range"
                  min={40}
                  max={360}
                  value={repel}
                  onChange={(event) => setRepel(Number(event.target.value))}
                  className="w-28 accent-cyan-400"
                />
              </label>
              <label className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                <span>Link length</span>
                <input
                  type="range"
                  min={10}
                  max={48}
                  value={linkLength}
                  onChange={(event) => setLinkLength(Number(event.target.value))}
                  className="w-28 accent-cyan-400"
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

              <div className="grid grid-cols-2 gap-1 border-t border-slate-800/90 pt-2">
                <button
                  type="button"
                  onClick={() => setColorMode('type')}
                  className={'rounded border py-1 text-[10px] font-medium ' + (colorMode === 'type' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                  style={colorMode === 'type' ? { borderColor: themeConfig.folderNeonEdge } : undefined}
                >
                  Neon Theme
                </button>
                <button
                  type="button"
                  onClick={() => setColorMode('heatmap')}
                  className={'rounded border py-1 text-[10px] font-medium ' + (colorMode === 'heatmap' ? 'bg-slate-800 text-white' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                  style={colorMode === 'heatmap' ? { borderColor: themeConfig.folderNeonEdge } : undefined}
                >
                  Heatmap
                </button>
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

      {/* Bottom control hint */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 -translate-x-1/2 rounded-full border border-slate-800/80 bg-[#080d16]/85 px-3 py-1 text-[10px] text-slate-400">
        drag = orbit · scroll = zoom · hover = peek folder · click = open drawer · shift+click = trace path · esc = close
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
