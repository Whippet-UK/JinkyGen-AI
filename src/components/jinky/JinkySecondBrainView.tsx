import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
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

interface JinkySecondBrainViewProps {
  onClose: () => void;
  onAskJinkyAboutNode?: (prompt: string) => void;
  onActivity?: (title: string, detail?: string, tone?: 'normal' | 'success' | 'error') => void;
  useMic?: boolean;
  voiceSpeaking?: boolean;
  onToggleMic?: () => void;
}

type AccentThemeId = 'cyan' | 'magenta' | 'emerald' | 'sky';
type ColorMode = 'type' | 'heatmap';

const ACCENT_THEMES: Record<AccentThemeId, { label: string; hex: string; dimHex: string; linkHex: string; edgeHighlight: string }> = {
  cyan: { label: 'Cyan', hex: '#22d3ee', dimHex: '#083344', linkHex: '#155e75', edgeHighlight: '#67e8f9' },
  magenta: { label: 'Orchid', hex: '#f472b6', dimHex: '#500724', linkHex: '#831843', edgeHighlight: '#f9a8d4' },
  emerald: { label: 'Emerald', hex: '#34d399', dimHex: '#022c22', linkHex: '#065f46', edgeHighlight: '#6ee7b7' },
  sky: { label: 'Cobalt', hex: '#38bdf8', dimHex: '#082f49', linkHex: '#075985', edgeHighlight: '#7dd3fc' },
};

const NODE_TYPE_META: Array<{ type: SecondBrainNodeType; label: string; color: string }> = [
  { type: 'hub', label: 'Hubs', color: '#f8fafc' },
  { type: 'folder', label: 'Folders', color: '#fb923c' },
  { type: 'note', label: 'Notes', color: '#2dd4bf' },
  { type: 'code', label: 'Code', color: '#3b82f6' },
  { type: 'config', label: 'Config', color: '#facc15' },
  { type: 'data', label: 'Data', color: '#f472b6' },
  { type: 'media', label: 'Media', color: '#a78bfa' },
  { type: 'other', label: 'Files', color: '#64748b' },
];

const NODE_TYPE_COLORS = new Map<SecondBrainNodeType, string>(
  NODE_TYPE_META.map((item) => [item.type, item.color]),
);

const _tmpVec = new THREE.Vector3();
const _tmpTarget = new THREE.Vector3();
const _tmpColor = new THREE.Color();
const _dimColor = new THREE.Color('#132032');
const _pathColor = new THREE.Color('#fde047');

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

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.45)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLabelSprite(text: string, emphasize: boolean, maxAnisotropy: number): THREE.Sprite {
  const label = text.length > 26 ? text.slice(0, 25) + '…' : text;
  const canvas = document.createElement('canvas');
  const fontSize = emphasize ? 34 : 26;
  const ctx = canvas.getContext('2d')!;
  ctx.font = `${emphasize ? '700' : '600'} ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  const textWidth = Math.ceil(ctx.measureText(label).width);
  canvas.width = Math.max(64, textWidth + 28);
  canvas.height = fontSize + 20;
  ctx.font = `${emphasize ? '700' : '600'} ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(4, 7, 13, 0.92)';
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
  const scale = emphasize ? 0.095 : 0.072;
  sprite.scale.set(canvas.width * scale, canvas.height * scale, 1);
  sprite.renderOrder = 20;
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
  const [accentTheme, setAccentTheme] = useState<AccentThemeId>('cyan');
  const [colorMode, setColorMode] = useState<ColorMode>('type');
  const [hiddenTypes, setHiddenTypes] = useState<Set<SecondBrainNodeType>>(() => new Set());
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const layoutRef = useRef<Map<string, BrainLayoutVec3>>(new Map());
  const graphRef = useRef<SecondBrainGraph | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const pathIdsRef = useRef<string[]>([]);
  const showHubLabelsRef = useRef(showHubLabels);
  const showParticleFlowRef = useRef(showParticleFlow);
  const autoRotateRef = useRef(autoRotate);
  const showStarfieldRef = useRef(showStarfield);
  const accentThemeRef = useRef(accentTheme);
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
  useEffect(() => { pathIdsRef.current = pathIds; sceneApiRef.current?.updateVisualStyles(); }, [pathIds]);
  useEffect(() => { showHubLabelsRef.current = showHubLabels; sceneApiRef.current?.updateVisualStyles(); }, [showHubLabels]);
  useEffect(() => { showParticleFlowRef.current = showParticleFlow; sceneApiRef.current?.updateVisualStyles(); }, [showParticleFlow]);
  useEffect(() => { autoRotateRef.current = autoRotate; }, [autoRotate]);
  useEffect(() => { showStarfieldRef.current = showStarfield; sceneApiRef.current?.updateVisualStyles(); }, [showStarfield]);
  useEffect(() => { accentThemeRef.current = accentTheme; sceneApiRef.current?.updateVisualStyles(); }, [accentTheme]);
  useEffect(() => { colorModeRef.current = colorMode; sceneApiRef.current?.updateVisualStyles(); }, [colorMode]);
  useEffect(() => { hiddenTypesRef.current = hiddenTypes; sceneApiRef.current?.updateVisualStyles(); }, [hiddenTypes]);

  const scanFolder = useCallback(async (targetPath?: string, overrides?: { maxNodes?: number; maxDepth?: number }) => {
    setLoading(true);
    setScanError(null);
    setSelectedId(null);
    setPathEndId(null);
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
    setPathEndId(null);
    setSelectedId(nodeId);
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

    // Warm/cool lighting rig so spheres have subtle 3D shading and glowing contrast.
    const hemiLight = new THREE.HemisphereLight('#a5d8ff', '#0b1020', 0.9);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight('#fff5e6', 1.45);
    keyLight.position.set(80, 120, 90);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight('#38bdf8', 0.75);
    rimLight.position.set(-90, -40, -100);
    scene.add(rimLight);

    // Starfield background.
    const starCount = 1400;
    const starPos = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const r = 190 + Math.random() * 320;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const tint = Math.random();
      const c = tint > 0.75 ? new THREE.Color('#7dd3fc') : tint > 0.5 ? new THREE.Color('#cbd5e1') : new THREE.Color('#e2e8f0');
      const dim = 0.45 + Math.random() * 0.55;
      starColors[i * 3] = c.r * dim;
      starColors[i * 3 + 1] = c.g * dim;
      starColors[i * 3 + 2] = c.b * dim;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: 1.35,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    const glowTexture = createGlowTexture();
    const sphereGeo = new THREE.SphereGeometry(1, 20, 14);
    const graphGroup = new THREE.Group();
    scene.add(graphGroup);

    const nodeMeshes = new Map<string, THREE.Mesh>();
    const nodeHalos = new Map<string, THREE.Sprite>();
    const labelSprites = new Map<string, THREE.Sprite>();
    let hubIds = new Set<string>();
    let lineSegments: THREE.LineSegments | null = null;
    let flowPoints: THREE.Points | null = null;
    let flowProgress: Float32Array = new Float32Array(0);
    let flowSpeeds: Float32Array = new Float32Array(0);
    let flowEdges: Array<{ source: string; target: string }> = [];
    let raycastTargets: THREE.Object3D[] = [];
    let maxDegree = 1;

    const clearGraphObjects = () => {
      for (const mesh of nodeMeshes.values()) {
        (mesh.material as THREE.Material).dispose();
        graphGroup.remove(mesh);
      }
      nodeMeshes.clear();
      for (const halo of nodeHalos.values()) {
        (halo.material as THREE.SpriteMaterial).dispose();
        graphGroup.remove(halo);
      }
      nodeHalos.clear();
      for (const sprite of labelSprites.values()) {
        const mat = sprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.dispose();
        graphGroup.remove(sprite);
      }
      labelSprites.clear();
      if (lineSegments) {
        lineSegments.geometry.dispose();
        (lineSegments.material as THREE.Material).dispose();
        graphGroup.remove(lineSegments);
        lineSegments = null;
      }
      if (flowPoints) {
        flowPoints.geometry.dispose();
        (flowPoints.material as THREE.Material).dispose();
        graphGroup.remove(flowPoints);
        flowPoints = null;
      }
      raycastTargets = [];
      flowEdges = [];
    };

    const getNodeBaseColorHex = (node: SecondBrainNode): string => {
      if (colorModeRef.current === 'heatmap') {
        return heatmapHex(node.degree / Math.max(1, maxDegree));
      }
      return NODE_TYPE_COLORS.get(node.type) ?? '#94a3b8';
    };

    const updateVisualStyles = () => {
      const currentGraph = graphRef.current;
      starPoints.visible = showStarfieldRef.current;
      if (!currentGraph) return;

      const theme = ACCENT_THEMES[accentThemeRef.current];
      const focusId = selectedIdRef.current ?? hoveredIdRef.current;
      const activePath = pathIdsRef.current;
      const pathSet = new Set(activePath);
      const pathEdgeKeys = new Set<string>();
      for (let i = 0; i < activePath.length - 1; i += 1) {
        const a = activePath[i];
        const b = activePath[i + 1];
        pathEdgeKeys.add(a < b ? `${a}|${b}` : `${b}|${a}`);
      }

      const neighborSet = new Set<string>();
      if (focusId) {
        neighborSet.add(focusId);
        for (const edge of currentGraph.edges) {
          if (edge.source === focusId) neighborSet.add(edge.target);
          else if (edge.target === focusId) neighborSet.add(edge.source);
        }
      }

      const hidden = hiddenTypesRef.current;
      const showAllLabels = showHubLabelsRef.current;

      for (const node of currentGraph.nodes) {
        const visible = !hidden.has(node.type);
        const mesh = nodeMeshes.get(node.id);
        const halo = nodeHalos.get(node.id);
        if (!mesh || !halo) continue;
        mesh.visible = visible;
        halo.visible = visible;
        if (!visible) continue;

        const isPathNode = pathSet.has(node.id);
        const isFocus = node.id === focusId;
        const isRelated = !focusId || neighborSet.has(node.id) || isPathNode;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        const haloMat = halo.material as THREE.SpriteMaterial;

        const baseHex = isPathNode && activePath.length > 1 ? '#fde047' : getNodeBaseColorHex(node);
        _tmpColor.set(baseHex);
        if (isRelated) {
          mat.color.copy(_tmpColor);
          mat.emissive.copy(_tmpColor);
          mat.emissiveIntensity = isFocus || isPathNode ? 1.15 : node.type === 'hub' ? 0.65 : 0.42;
          mat.opacity = 1;
          haloMat.color.copy(_tmpColor);
          haloMat.opacity = isFocus || isPathNode ? 0.72 : node.type === 'hub' ? 0.42 : 0.24;
        } else {
          mat.color.copy(_dimColor);
          mat.emissive.copy(_dimColor);
          mat.emissiveIntensity = 0.08;
          mat.opacity = 0.22;
          haloMat.opacity = 0.04;
        }

        const wantLabel =
          (node.id === hoveredIdRef.current)
          || node.id === selectedIdRef.current
          || isPathNode
          || (showAllLabels && hubIds.has(node.id))
          || (Boolean(focusId) && neighborSet.has(node.id) && node.degree >= 3);

        let sprite = labelSprites.get(node.id);
        if (wantLabel && !sprite) {
          sprite = createLabelSprite(node.name, isFocus || isPathNode || node.depth === 0, maxAnisotropy);
          const pos = layoutRef.current.get(node.id);
          const radius = mesh.scale.x;
          if (pos) sprite.position.set(pos.x, pos.y + radius + 1.9, pos.z);
          labelSprites.set(node.id, sprite);
          graphGroup.add(sprite);
        }
        if (sprite) {
          sprite.visible = visible && wantLabel;
          (sprite.material as THREE.SpriteMaterial).opacity = isRelated ? 0.96 : 0.18;
        }
      }

      if (lineSegments) {
        const colAttr = lineSegments.geometry.getAttribute('color') as THREE.BufferAttribute;
        const arr = colAttr.array as Float32Array;
        const dimEdge = new THREE.Color('#0c1524');
        const linkBase = new THREE.Color(theme.linkHex);
        const linkHi = new THREE.Color(theme.edgeHighlight);
        const nodeById = new Map(currentGraph.nodes.map((node) => [node.id, node]));

        for (let i = 0; i < currentGraph.edges.length; i += 1) {
          const edge = currentGraph.edges[i];
          const srcNode = nodeById.get(edge.source);
          const dstNode = nodeById.get(edge.target);
          const visible = Boolean(srcNode && dstNode && !hidden.has(srcNode.type) && !hidden.has(dstNode.type));
          const key = edge.source < edge.target ? `${edge.source}|${edge.target}` : `${edge.target}|${edge.source}`;
          const isPathEdge = pathEdgeKeys.has(key);
          const isConnected = focusId && (edge.source === focusId || edge.target === focusId);

          if (!visible) {
            _tmpColor.set('#04070d');
          } else if (isPathEdge) {
            _tmpColor.copy(_pathColor);
          } else if (isConnected) {
            _tmpColor.copy(linkHi);
          } else if (focusId) {
            _tmpColor.copy(dimEdge);
          } else {
            _tmpColor.copy(linkBase);
          }
          const idx = i * 6;
          arr[idx] = _tmpColor.r;
          arr[idx + 1] = _tmpColor.g;
          arr[idx + 2] = _tmpColor.b;
          arr[idx + 3] = _tmpColor.r;
          arr[idx + 4] = _tmpColor.g;
          arr[idx + 5] = _tmpColor.b;
        }
        colAttr.needsUpdate = true;
      }

      if (flowPoints) {
        flowPoints.visible = showParticleFlowRef.current;
        (flowPoints.material as THREE.PointsMaterial).color.set(theme.edgeHighlight);
      }
    };

    const applyPositions = () => {
      const currentGraph = graphRef.current;
      if (!currentGraph) return;
      for (const node of currentGraph.nodes) {
        const pos = layoutRef.current.get(node.id);
        const mesh = nodeMeshes.get(node.id);
        const halo = nodeHalos.get(node.id);
        const sprite = labelSprites.get(node.id);
        if (!pos || !mesh || !halo) continue;
        mesh.position.set(pos.x, pos.y, pos.z);
        halo.position.set(pos.x, pos.y, pos.z);
        if (sprite) sprite.position.set(pos.x, pos.y + mesh.scale.x + 1.9, pos.z);
      }
      if (lineSegments) {
        const posAttr = lineSegments.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        for (let i = 0; i < currentGraph.edges.length; i += 1) {
          const edge = currentGraph.edges[i];
          const a = layoutRef.current.get(edge.source);
          const b = layoutRef.current.get(edge.target);
          if (!a || !b) continue;
          const idx = i * 6;
          arr[idx] = a.x; arr[idx + 1] = a.y; arr[idx + 2] = a.z;
          arr[idx + 3] = b.x; arr[idx + 4] = b.y; arr[idx + 5] = b.z;
        }
        posAttr.needsUpdate = true;
        lineSegments.geometry.computeBoundingSphere();
      }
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
      if (dir.lengthSq() < 1) dir.set(0, 0.3, 1);
      dir.normalize();
      cameraGoalRef.current = {
        pos: _tmpTarget.clone().addScaledVector(dir, 34),
        target: _tmpTarget.clone(),
      };
    };

    const rebuildScene = (nextGraph: SecondBrainGraph) => {
      clearGraphObjects();
      maxDegree = Math.max(1, ...nextGraph.nodes.map((node) => node.degree));
      hubIds = new Set(nextGraph.hubs.map((hub) => hub.id));
      nextGraph.nodes.forEach((node) => {
        if (node.depth === 0 || (node.type === 'hub' && node.degree >= 2)) hubIds.add(node.id);
      });

      for (const node of nextGraph.nodes) {
        const radius = node.depth === 0
          ? 3.1
          : Math.max(0.85, Math.min(2.7, 0.8 + Math.log2(node.degree + 1) * 0.42));
        const baseColor = getNodeBaseColorHex(node);
        const mat = new THREE.MeshStandardMaterial({
          color: baseColor,
          emissive: baseColor,
          emissiveIntensity: node.type === 'hub' ? 0.65 : 0.42,
          roughness: 0.34,
          metalness: 0.18,
          transparent: true,
          opacity: 1,
        });
        const mesh = new THREE.Mesh(sphereGeo, mat);
        mesh.scale.setScalar(radius);
        mesh.userData = { nodeId: node.id };
        nodeMeshes.set(node.id, mesh);
        raycastTargets.push(mesh);
        graphGroup.add(mesh);

        const haloMat = new THREE.SpriteMaterial({
          map: glowTexture,
          color: baseColor,
          transparent: true,
          opacity: node.type === 'hub' ? 0.42 : 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const halo = new THREE.Sprite(haloMat);
        halo.scale.setScalar(radius * 4.4);
        nodeHalos.set(node.id, halo);
        graphGroup.add(halo);
      }

      if (nextGraph.edges.length > 0) {
        const edgePositions = new Float32Array(nextGraph.edges.length * 6);
        const edgeColors = new Float32Array(nextGraph.edges.length * 6);
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute('position', new THREE.BufferAttribute(edgePositions, 3));
        lineGeo.setAttribute('color', new THREE.BufferAttribute(edgeColors, 3));
        const lineMat = new THREE.LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.56,
          depthWrite: false,
        });
        lineSegments = new THREE.LineSegments(lineGeo, lineMat);
        graphGroup.add(lineSegments);

        // Particle flow sprites gliding along edges.
        const maxFlow = Math.min(nextGraph.edges.length, 260);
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
          color: ACCENT_THEMES[accentThemeRef.current].edgeHighlight,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        flowPoints = new THREE.Points(flowGeo, flowMat);
        graphGroup.add(flowPoints);
      }

      applyPositions();
      updateVisualStyles();
      fitCamera();
    };

    sceneApiRef.current = { rebuildScene, applyPositions, updateVisualStyles, fitCamera, focusNode };

    // Raycasting for click / Shift+Click / hover.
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
      const visibleHit = hits.find((hit) => hit.object.visible);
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
      }
    };
    const onPointerMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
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

      if (flowPoints && flowPoints.visible && flowEdges.length > 0) {
        const attr = flowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const hidden = hiddenTypesRef.current;
        const activeGraph = graphRef.current;
        for (let i = 0; i < flowEdges.length; i += 1) {
          flowProgress[i] += flowSpeeds[i] * dt;
          if (flowProgress[i] > 1) flowProgress[i] -= 1;
          const e = flowEdges[i];
          const a = layoutRef.current.get(e.source);
          const b = layoutRef.current.get(e.target);
          if (!a || !b || (activeGraph && hidden.size > 0 && i >= activeGraph.edges.length)) {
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
      sphereGeo.dispose();
      glowTexture.dispose();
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

  const accent = ACCENT_THEMES[accentTheme];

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
                    <div className="mt-1 flex flex-wrap gap-x-2 text-[9px] text-slate-400">
                      <span>{selectedNode.isFile ? formatBytes(selectedNode.sizeBytes) : 'Folder'}</span>
                      <span>{selectedNode.degree} links</span>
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

            {/* Theme */}
            <div className="rounded-md border border-slate-800 bg-[#0b1220] p-2 space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Theme</div>
              <div className="grid grid-cols-4 gap-1">
                {(Object.keys(ACCENT_THEMES) as AccentThemeId[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setAccentTheme(key)}
                    title={ACCENT_THEMES[key].label}
                    className={'h-6 rounded border ' + (accentTheme === key ? 'border-white' : 'border-slate-700')}
                    style={{ background: `linear-gradient(135deg, ${ACCENT_THEMES[key].dimHex} 45%, ${ACCENT_THEMES[key].hex} 100%)` }}
                  />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => setColorMode('type')}
                  className={'rounded border py-1 text-[10px] font-medium ' + (colorMode === 'type' ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
                >
                  By type
                </button>
                <button
                  type="button"
                  onClick={() => setColorMode('heatmap')}
                  className={'rounded border py-1 text-[10px] font-medium ' + (colorMode === 'heatmap' ? 'border-cyan-400/70 bg-cyan-500/20 text-cyan-100' : 'border-slate-700 bg-[#080d16] text-slate-400 hover:bg-slate-800')}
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
        drag = orbit · scroll = zoom · click = focus · shift+click = trace path · esc = close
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
