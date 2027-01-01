import * as THREE from 'three';
import type { SecondBrainNode } from '../../types/secondBrain';

export interface BrainThemeConfig {
  folderNeonEdge: string;
  pathlineColor: string;
  fileCardAccent: string;
  glassOpacity: number;
  neonGlowIntensity: number;
}

export interface NeonThemePreset {
  id: 'crimson' | 'cyber-cyan' | 'synthwave-magenta' | 'matrix-acid' | 'ultraviolet';
  label: string;
  swatch: string;
  theme: BrainThemeConfig;
}

export const DEFAULT_THEME_CONFIG: BrainThemeConfig = {
  folderNeonEdge: '#FF0000',
  pathlineColor: '#FF0000',
  fileCardAccent: '#F79C5F',
  glassOpacity: 0.30,
  neonGlowIntensity: 0.75,
};

export const NEON_THEME_PRESETS: NeonThemePreset[] = [
  {
    id: 'crimson',
    label: 'Crimson Red',
    swatch: '#FF0000',
    theme: { ...DEFAULT_THEME_CONFIG },
  },
  {
    id: 'cyber-cyan',
    label: 'Cyber Cyan',
    swatch: '#00f0ff',
    theme: {
      folderNeonEdge: '#00f0ff',
      pathlineColor: '#00f0ff',
      fileCardAccent: '#7dd3fc',
      glassOpacity: 0.30,
      neonGlowIntensity: 0.75,
    },
  },
  {
    id: 'synthwave-magenta',
    label: 'Synthwave Magenta',
    swatch: '#ff007f',
    theme: {
      folderNeonEdge: '#ff007f',
      pathlineColor: '#ff007f',
      fileCardAccent: '#ffd166',
      glassOpacity: 0.30,
      neonGlowIntensity: 0.75,
    },
  },
  {
    id: 'matrix-acid',
    label: 'Matrix Acid',
    swatch: '#00ff66',
    theme: {
      folderNeonEdge: '#00ff66',
      pathlineColor: '#00ff66',
      fileCardAccent: '#a3ff00',
      glassOpacity: 0.30,
      neonGlowIntensity: 0.75,
    },
  },
  {
    id: 'ultraviolet',
    label: 'Ultraviolet',
    swatch: '#8b5cf6',
    theme: {
      folderNeonEdge: '#8b5cf6',
      pathlineColor: '#8b5cf6',
      fileCardAccent: '#f472b6',
      glassOpacity: 0.30,
      neonGlowIntensity: 0.75,
    },
  },
];

// Folder & card base dimensions in local 3D units (scaled by node depth/degree).
export const FOLDER_W = 2.9;
export const FOLDER_H = 2.15;
export const FOLDER_FRONT_H = 1.68;
export const FOLDER_TAB_H = 0.42;
export const FOLDER_TAB_W = 1.24;
export const FOLDER_PLATE_DEPTH = 0.08;
export const FOLDER_BACK_Z = -0.24;
export const FOLDER_FRONT_REST_Z = 0.16;

export const CARD_W = 1.65;
export const CARD_H = 1.12;
export const CARD_THIN_D = 0.06;
export const CARD_MODEL_D = 0.38;

export function isHeavyModelFile(node: SecondBrainNode): boolean {
  const ext = (node.extension || '').toLowerCase().replace(/^\./, '');
  if (ext === 'gguf' || ext === 'safetensors') return true;
  return /\.(gguf|safetensors)$/i.test(node.name);
}

export function formatCardBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function createRoundedRectPath(
  shape: THREE.Shape,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
}

function buildFolderBackGeometry(): THREE.ExtrudeGeometry {
  const hw = FOLDER_W / 2;
  const hh = FOLDER_H / 2;
  const r = 0.14;
  const tabEndX = -hw + FOLDER_TAB_W;
  const tabSlope = 0.20;
  const tabTopY = hh + FOLDER_TAB_H;

  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  // Step up cleanly into the top-left folder tab
  shape.lineTo(tabEndX + tabSlope, hh);
  shape.lineTo(tabEndX, tabTopY - 0.08);
  shape.quadraticCurveTo(tabEndX - 0.04, tabTopY, tabEndX - 0.14, tabTopY);
  shape.lineTo(-hw + 0.12, tabTopY);
  shape.quadraticCurveTo(-hw, tabTopY, -hw, tabTopY - 0.12);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: FOLDER_PLATE_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -FOLDER_PLATE_DEPTH / 2);
  geo.computeVertexNormals();
  return geo;
}

function buildFolderFrontGeometry(): THREE.ExtrudeGeometry {
  // Pivot is placed at the bottom edge (y = 0) so rotation.x tilts open like an accordion pocket.
  const hw = FOLDER_W / 2 + 0.03;
  const h = FOLDER_FRONT_H;
  const r = 0.13;

  const shape = new THREE.Shape();
  createRoundedRectPath(shape, -hw, 0, hw * 2, h, r);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: FOLDER_PLATE_DEPTH * 0.9,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -(FOLDER_PLATE_DEPTH * 0.9) / 2);
  geo.computeVertexNormals();
  return geo;
}

function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.28, 'rgba(255,255,255,0.40)');
  grad.addColorStop(0.62, 'rgba(255,255,255,0.10)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface SharedHologramAssets {
  folderBackGeo: THREE.BufferGeometry;
  folderBackEdgesGeo: THREE.EdgesGeometry;
  folderFrontGeo: THREE.BufferGeometry;
  folderFrontEdgesGeo: THREE.EdgesGeometry;
  folderTabBarGeo: THREE.BoxGeometry;
  folderTabPlaneGeo: THREE.PlaneGeometry;
  folderFrontPlaneGeo: THREE.PlaneGeometry;
  folderHitboxGeo: THREE.BoxGeometry;
  folderBottomRailGeo: THREE.BoxGeometry;
  innerCardGeo: THREE.BoxGeometry;
  innerCardEdgesGeo: THREE.EdgesGeometry;
  innerCardBarGeo: THREE.BoxGeometry;
  innerCardLabelPlaneGeo: THREE.PlaneGeometry;
  innerModelGeo: THREE.BoxGeometry;
  innerModelEdgesGeo: THREE.EdgesGeometry;
  innerModelBarGeo: THREE.BoxGeometry;
  leafCardGeo: THREE.BoxGeometry;
  leafCardEdgesGeo: THREE.EdgesGeometry;
  leafCardBarGeo: THREE.BoxGeometry;
  leafCardPlaneGeo: THREE.PlaneGeometry;
  modelBlockGeo: THREE.BoxGeometry;
  modelBlockEdgesGeo: THREE.EdgesGeometry;
  modelBlockBarGeo: THREE.BoxGeometry;
  modelCoreGeo: THREE.BoxGeometry;
  modelPlaneGeo: THREE.PlaneGeometry;
  glowTexture: THREE.CanvasTexture;
  hitboxMaterial: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createSharedHologramAssets(): SharedHologramAssets {
  const folderBackGeo = buildFolderBackGeometry();
  const folderBackEdgesGeo = new THREE.EdgesGeometry(folderBackGeo, 20);

  const folderFrontGeo = buildFolderFrontGeometry();
  const folderFrontEdgesGeo = new THREE.EdgesGeometry(folderFrontGeo, 20);

  const folderTabBarGeo = new THREE.BoxGeometry(FOLDER_TAB_W - 0.16, 0.055, 0.04);
  const folderTabPlaneGeo = new THREE.PlaneGeometry(FOLDER_TAB_W - 0.18, 0.30);
  const folderFrontPlaneGeo = new THREE.PlaneGeometry(FOLDER_W * 0.86, FOLDER_FRONT_H * 0.62);
  const folderHitboxGeo = new THREE.BoxGeometry(FOLDER_W + 0.35, FOLDER_H + FOLDER_TAB_H + 0.35, 1.35);
  const folderBottomRailGeo = new THREE.BoxGeometry(FOLDER_W * 0.96, 0.06, 0.42);

  const innerCardGeo = new THREE.BoxGeometry(FOLDER_W * 0.80, FOLDER_H * 0.66, 0.04);
  const innerCardEdgesGeo = new THREE.EdgesGeometry(innerCardGeo, 15);
  const innerCardBarGeo = new THREE.BoxGeometry(FOLDER_W * 0.72, 0.06, 0.055);
  const innerCardLabelPlaneGeo = new THREE.PlaneGeometry(FOLDER_W * 0.72, 0.32);

  const innerModelGeo = new THREE.BoxGeometry(FOLDER_W * 0.76, FOLDER_H * 0.64, 0.16);
  const innerModelEdgesGeo = new THREE.EdgesGeometry(innerModelGeo, 15);
  const innerModelBarGeo = new THREE.BoxGeometry(FOLDER_W * 0.70, 0.08, 0.18);

  const leafCardGeo = new THREE.BoxGeometry(CARD_W, CARD_H, CARD_THIN_D);
  const leafCardEdgesGeo = new THREE.EdgesGeometry(leafCardGeo, 15);
  const leafCardBarGeo = new THREE.BoxGeometry(CARD_W * 0.90, 0.065, CARD_THIN_D + 0.025);
  const leafCardPlaneGeo = new THREE.PlaneGeometry(CARD_W * 0.88, CARD_H * 0.74);

  const modelBlockGeo = new THREE.BoxGeometry(CARD_W * 1.18, CARD_H * 1.16, CARD_MODEL_D);
  const modelBlockEdgesGeo = new THREE.EdgesGeometry(modelBlockGeo, 15);
  const modelBlockBarGeo = new THREE.BoxGeometry(CARD_W * 1.10, 0.09, CARD_MODEL_D + 0.03);
  const modelCoreGeo = new THREE.BoxGeometry(CARD_W * 0.96, CARD_H * 0.92, CARD_MODEL_D * 0.52);
  const modelPlaneGeo = new THREE.PlaneGeometry(CARD_W * 1.04, CARD_H * 0.82);

  const glowTexture = createGlowTexture();
  const hitboxMaterial = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
  });

  const dispose = () => {
    folderBackGeo.dispose();
    folderBackEdgesGeo.dispose();
    folderFrontGeo.dispose();
    folderFrontEdgesGeo.dispose();
    folderTabBarGeo.dispose();
    folderTabPlaneGeo.dispose();
    folderFrontPlaneGeo.dispose();
    folderHitboxGeo.dispose();
    folderBottomRailGeo.dispose();
    innerCardGeo.dispose();
    innerCardEdgesGeo.dispose();
    innerCardBarGeo.dispose();
    innerCardLabelPlaneGeo.dispose();
    innerModelGeo.dispose();
    innerModelEdgesGeo.dispose();
    innerModelBarGeo.dispose();
    leafCardGeo.dispose();
    leafCardEdgesGeo.dispose();
    leafCardBarGeo.dispose();
    leafCardPlaneGeo.dispose();
    modelBlockGeo.dispose();
    modelBlockEdgesGeo.dispose();
    modelBlockBarGeo.dispose();
    modelCoreGeo.dispose();
    modelPlaneGeo.dispose();
    glowTexture.dispose();
    hitboxMaterial.dispose();
  };

  return {
    folderBackGeo,
    folderBackEdgesGeo,
    folderFrontGeo,
    folderFrontEdgesGeo,
    folderTabBarGeo,
    folderTabPlaneGeo,
    folderFrontPlaneGeo,
    folderHitboxGeo,
    folderBottomRailGeo,
    innerCardGeo,
    innerCardEdgesGeo,
    innerCardBarGeo,
    innerCardLabelPlaneGeo,
    innerModelGeo,
    innerModelEdgesGeo,
    innerModelBarGeo,
    leafCardGeo,
    leafCardEdgesGeo,
    leafCardBarGeo,
    leafCardPlaneGeo,
    modelBlockGeo,
    modelBlockEdgesGeo,
    modelBlockBarGeo,
    modelCoreGeo,
    modelPlaneGeo,
    glowTexture,
    hitboxMaterial,
    dispose,
  };
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let len = text.length;
  while (len > 2 && ctx.measureText(text.slice(0, len) + '…').width > maxWidth) {
    len -= 1;
  }
  return text.slice(0, Math.max(1, len)) + '…';
}

export function createFolderTabTexture(
  name: string,
  childCount: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 76;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle dark tab backing for contrast against neon outlines
  ctx.fillStyle = 'rgba(4, 7, 13, 0.52)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.font = '700 32px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillStyle = '#ffffff';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const countReserve = childCount > 0 ? 58 : 12;
  const label = truncateText(ctx, name.toUpperCase(), canvas.width - 28 - countReserve);
  ctx.fillText(label, 14, canvas.height / 2 + 1);

  if (childCount > 0) {
    ctx.font = '600 22px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.textAlign = 'right';
    ctx.fillText(String(childCount), canvas.width - 14, canvas.height / 2 + 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function createFolderFrontTexture(
  node: SecondBrainNode,
  childCount: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 176;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle holographic horizontal scanlines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  for (let y = 10; y < canvas.height; y += 16) {
    ctx.fillRect(16, y, canvas.width - 32, 2);
  }

  // Corner brackets
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 34); ctx.lineTo(14, 14); ctx.lineTo(34, 14);
  ctx.moveTo(canvas.width - 34, 14); ctx.lineTo(canvas.width - 14, 14); ctx.lineTo(canvas.width - 14, 34);
  ctx.moveTo(14, canvas.height - 34); ctx.lineTo(14, canvas.height - 14); ctx.lineTo(34, canvas.height - 14);
  ctx.moveTo(canvas.width - 34, canvas.height - 14); ctx.lineTo(canvas.width - 14, canvas.height - 14); ctx.lineTo(canvas.width - 14, canvas.height - 34);
  ctx.stroke();

  // Directory title
  ctx.font = '700 36px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const title = truncateText(ctx, node.name, canvas.width - 52);
  ctx.fillText(title, 26, 74);

  // Sub-line: directory metadata
  ctx.font = '600 21px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.72)';
  const tag = node.depth === 0 ? 'ROOT CLUSTER' : `${childCount} ${childCount === 1 ? 'FILE' : 'FILES'} · ${node.degree} LINKS`;
  ctx.fillText(tag, 26, 124);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function createFileCardTexture(
  node: SecondBrainNode,
  isHeavy: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = isHeavy ? 320 : 256;
  canvas.height = isHeavy ? 192 : 160;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Delicate holographic card data lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.fillRect(10, isHeavy ? 140 : 114, canvas.width - 20, 2);

  const ext = (node.extension || '').replace(/^\./, '').toUpperCase() || 'FILE';
  // Extension badge
  ctx.fillStyle = isHeavy ? 'rgba(255, 255, 255, 0.20)' : 'rgba(255, 255, 255, 0.12)';
  const badgeText = isHeavy ? `MODEL · ${ext}` : ext;
  ctx.font = isHeavy
    ? '700 18px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '700 16px ui-monospace, SFMono-Regular, Menlo, monospace';
  const badgeW = Math.min(canvas.width - 24, Math.ceil(ctx.measureText(badgeText).width) + 18);
  ctx.fillRect(12, 12, badgeW, isHeavy ? 28 : 24);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, 21, isHeavy ? 27 : 25);

  // Filename (up to 2 lines)
  const nameFont = isHeavy
    ? '700 28px ui-sans-serif, system-ui, -apple-system, sans-serif'
    : '600 24px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.font = nameFont;
  ctx.fillStyle = '#f8fafc';
  const maxW = canvas.width - 24;
  const cleanName = node.name;
  if (ctx.measureText(cleanName).width <= maxW) {
    ctx.fillText(cleanName, 12, isHeavy ? 88 : 74);
  } else {
    let split = Math.floor(cleanName.length * 0.56);
    while (split > 4 && ctx.measureText(cleanName.slice(0, split)).width > maxW) {
      split -= 1;
    }
    ctx.fillText(cleanName.slice(0, split), 12, isHeavy ? 72 : 60);
    ctx.fillText(truncateText(ctx, cleanName.slice(split), maxW), 12, isHeavy ? 105 : 88);
  }

  // Size footer
  ctx.font = isHeavy
    ? '600 18px ui-monospace, SFMono-Regular, Menlo, monospace'
    : '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.fillText(formatCardBytes(node.sizeBytes), 12, isHeavy ? 166 : 136);

  if (isHeavy) {
    // Visual density bars for heavy model weights
    const barCount = 5;
    for (let i = 0; i < barCount; i += 1) {
      ctx.fillStyle = i < 4 ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.28)';
      ctx.fillRect(canvas.width - 68 + i * 11, 156, 7, 18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function createInnerCardLabelTexture(
  fileNode: SecondBrainNode,
  isHeavy: boolean,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(4, 7, 13, 0.62)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const ext = (fileNode.extension || '').replace(/^\./, '').toUpperCase() || 'FILE';
  ctx.font = '700 22px ui-sans-serif, system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const label = truncateText(ctx, fileNode.name, canvas.width - 78);
  ctx.fillText(label, 10, 26);

  ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
  ctx.fillText(`${isHeavy ? 'MODEL · ' : ''}${ext} · ${formatCardBytes(fileNode.sizeBytes)}`, 10, 52);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

export function isRecentlyModified(modifiedAt: string, windowMs = 24 * 60 * 60 * 1000): boolean {
  const ts = Date.parse(modifiedAt);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= windowMs;
}

export interface InnerAccordionCard {
  group: THREE.Group;
  glassMat: THREE.MeshPhysicalMaterial;
  edgeMat: THREE.LineBasicMaterial;
  barMat: THREE.MeshBasicMaterial;
  labelTex: THREE.CanvasTexture | null;
  labelMat: THREE.MeshBasicMaterial | null;
  fileNodeId: string | null;
  hitbox: THREE.Mesh | null;
  isHeavy: boolean;
  index: number;
  count: number;
}

export interface FolderNodeVisual {
  kind: 'folder';
  nodeId: string;
  group: THREE.Group;
  frontPivot: THREE.Group;
  hitbox: THREE.Mesh;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  backGlassMat: THREE.MeshPhysicalMaterial;
  frontGlassMat: THREE.MeshPhysicalMaterial;
  backEdgeMat: THREE.LineBasicMaterial;
  frontEdgeMat: THREE.LineBasicMaterial;
  tabBarMat: THREE.MeshBasicMaterial;
  railMat: THREE.MeshBasicMaterial;
  tabTex: THREE.CanvasTexture;
  tabLabelMat: THREE.MeshBasicMaterial;
  frontTex: THREE.CanvasTexture;
  frontLabelMat: THREE.MeshBasicMaterial;
  innerCards: InnerAccordionCard[];
  baseScale: number;
  currentScale: number;
  currentTilt: number;
  currentFrontZ: number;
  currentFan: number;
  currentEdgeBoost: number;
  isHub: boolean;
  dispose: () => void;
}

export interface FileNodeVisual {
  kind: 'file';
  nodeId: string;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  halo: THREE.Sprite;
  haloMat: THREE.SpriteMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  edgeMat: THREE.LineBasicMaterial;
  barMat: THREE.MeshBasicMaterial;
  coreMat: THREE.MeshStandardMaterial | null;
  labelTex: THREE.CanvasTexture;
  labelMat: THREE.MeshBasicMaterial;
  isHeavy: boolean;
  baseScale: number;
  currentScale: number;
  currentFloatPhase: number;
  dispose: () => void;
}

export type BrainNodeVisual = FolderNodeVisual | FileNodeVisual;

const DARK_GLASS_BASE = new THREE.Color('#090d16');

export function buildFolderNodeVisual(
  node: SecondBrainNode,
  childFiles: SecondBrainNode[],
  assets: SharedHologramAssets,
  theme: BrainThemeConfig,
  maxAnisotropy: number,
  isHub: boolean,
): FolderNodeVisual {
  const group = new THREE.Group();
  const baseScale = node.depth === 0
    ? 1.55
    : Math.max(0.86, Math.min(1.36, 0.84 + Math.log2(node.degree + 1) * 0.14));

  const folderEdgeColor = new THREE.Color(theme.folderNeonEdge);
  const fileAccentColor = new THREE.Color(theme.fileCardAccent);

  const backGlassMat = new THREE.MeshPhysicalMaterial({
    color: DARK_GLASS_BASE,
    emissive: folderEdgeColor,
    emissiveIntensity: 0.08 * theme.neonGlowIntensity,
    roughness: 0.22,
    metalness: 0.12,
    clearcoat: 0.85,
    clearcoatRoughness: 0.18,
    transparent: true,
    opacity: theme.glassOpacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const frontGlassMat = new THREE.MeshPhysicalMaterial({
    color: DARK_GLASS_BASE,
    emissive: folderEdgeColor,
    emissiveIntensity: 0.12 * theme.neonGlowIntensity,
    roughness: 0.16,
    metalness: 0.14,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
    transparent: true,
    opacity: Math.min(0.95, theme.glassOpacity + 0.04),
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const backEdgeMat = new THREE.LineBasicMaterial({
    color: folderEdgeColor,
    transparent: true,
    opacity: Math.min(1, 0.72 * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const frontEdgeMat = new THREE.LineBasicMaterial({
    color: folderEdgeColor,
    transparent: true,
    opacity: Math.min(1, 0.88 * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const tabBarMat = new THREE.MeshBasicMaterial({
    color: folderEdgeColor,
    transparent: true,
    opacity: Math.min(1, 0.9 * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const railMat = new THREE.MeshBasicMaterial({
    color: folderEdgeColor,
    transparent: true,
    opacity: Math.min(0.85, 0.35 * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Back plate with top-left folder tab
  const backMesh = new THREE.Mesh(assets.folderBackGeo, backGlassMat);
  backMesh.position.z = FOLDER_BACK_Z;
  backMesh.renderOrder = 2;
  group.add(backMesh);

  const backEdges = new THREE.LineSegments(assets.folderBackEdgesGeo, backEdgeMat);
  backEdges.position.z = FOLDER_BACK_Z;
  backEdges.renderOrder = 4;
  group.add(backEdges);

  // Subtle glowing bottom spine/rail joining back plate and front cover
  const bottomRail = new THREE.Mesh(assets.folderBottomRailGeo, railMat);
  bottomRail.position.set(0, -FOLDER_H / 2 + 0.02, (FOLDER_BACK_Z + FOLDER_FRONT_REST_Z) / 2);
  bottomRail.renderOrder = 3;
  group.add(bottomRail);

  // Neon bar along top-left tab
  const tabBar = new THREE.Mesh(assets.folderTabBarGeo, tabBarMat);
  tabBar.position.set(-FOLDER_W / 2 + FOLDER_TAB_W / 2 - 0.04, FOLDER_H / 2 + FOLDER_TAB_H - 0.02, FOLDER_BACK_Z + 0.06);
  tabBar.renderOrder = 5;
  group.add(tabBar);

  // High-DPI CanvasTexture for top-left tab label
  const tabTex = createFolderTabTexture(node.name, childFiles.length, maxAnisotropy);
  const tabLabelMat = new THREE.MeshBasicMaterial({
    map: tabTex,
    transparent: true,
    opacity: 0.96,
    depthWrite: false,
  });
  const tabLabel = new THREE.Mesh(assets.folderTabPlaneGeo, tabLabelMat);
  tabLabel.position.set(-FOLDER_W / 2 + FOLDER_TAB_W / 2 - 0.05, FOLDER_H / 2 + FOLDER_TAB_H * 0.48, FOLDER_BACK_Z + 0.08);
  tabLabel.renderOrder = 6;
  group.add(tabLabel);

  // Tucked-in miniature glass file cards inside the folder pocket (fan out on click!)
  const maxInner = Math.max(childFiles.length > 0 ? Math.min(childFiles.length, 7) : 2, 2);
  const innerCards: InnerAccordionCard[] = [];
  for (let i = 0; i < maxInner; i += 1) {
    const fileRef = childFiles[i];
    const isHeavy = fileRef ? isHeavyModelFile(fileRef) : false;
    const cardGroup = new THREE.Group();

    const glassMat = new THREE.MeshPhysicalMaterial({
      color: DARK_GLASS_BASE,
      emissive: fileAccentColor,
      emissiveIntensity: (isHeavy ? 0.34 : 0.16) * theme.neonGlowIntensity,
      roughness: 0.2,
      metalness: 0.1,
      transparent: true,
      opacity: Math.min(0.85, theme.glassOpacity + (isHeavy ? 0.2 : 0.08)),
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: fileAccentColor,
      transparent: true,
      opacity: Math.min(1, (isHeavy ? 0.95 : 0.72) * theme.neonGlowIntensity),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const barMat = new THREE.MeshBasicMaterial({
      color: fileAccentColor,
      transparent: true,
      opacity: Math.min(1, (isHeavy ? 1.0 : 0.85) * theme.neonGlowIntensity),
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const body = new THREE.Mesh(isHeavy ? assets.innerModelGeo : assets.innerCardGeo, glassMat);
    const edges = new THREE.LineSegments(isHeavy ? assets.innerModelEdgesGeo : assets.innerCardEdgesGeo, edgeMat);
    const bar = new THREE.Mesh(isHeavy ? assets.innerModelBarGeo : assets.innerCardBarGeo, barMat);
    const cardH = FOLDER_H * (isHeavy ? 0.64 : 0.66);
    bar.position.y = cardH / 2 - 0.08;
    body.renderOrder = 3;
    edges.renderOrder = 4;
    bar.renderOrder = 5;
    cardGroup.add(body, edges, bar);

    let labelTex: THREE.CanvasTexture | null = null;
    let labelMat: THREE.MeshBasicMaterial | null = null;
    let cardHitbox: THREE.Mesh | null = null;
    if (fileRef) {
      labelTex = createInnerCardLabelTexture(fileRef, isHeavy, maxAnisotropy);
      labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const labelMesh = new THREE.Mesh(assets.innerCardLabelPlaneGeo, labelMat);
      labelMesh.position.set(0, cardH / 2 - 0.28, (isHeavy ? 0.095 : 0.032));
      labelMesh.renderOrder = 6;
      cardGroup.add(labelMesh);

      // Direct hitbox so users can pick a specific file straight out of an open accordion drawer
      cardHitbox = new THREE.Mesh(isHeavy ? assets.innerModelGeo : assets.innerCardGeo, assets.hitboxMaterial);
      cardHitbox.userData = {
        nodeId: fileRef.id,
        isInnerCard: true,
        parentFolderId: node.id,
      };
      cardGroup.add(cardHitbox);
    }

    // Rest neatly tucked inside the folder pocket
    const frac = maxInner > 1 ? i / (maxInner - 1) : 0.5;
    cardGroup.position.set(
      (frac - 0.5) * 0.16,
      -0.18 + i * 0.035,
      FOLDER_BACK_Z + 0.12 + frac * 0.22,
    );
    group.add(cardGroup);
    innerCards.push({
      group: cardGroup,
      glassMat,
      edgeMat,
      barMat,
      labelTex,
      labelMat,
      fileNodeId: fileRef?.id ?? null,
      hitbox: cardHitbox,
      isHeavy,
      index: i,
      count: maxInner,
    });
  }

  // Front cover plate pivoted along its bottom edge so rotation.x opens forward naturally.
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, -FOLDER_H / 2, FOLDER_FRONT_REST_Z);
  const frontMesh = new THREE.Mesh(assets.folderFrontGeo, frontGlassMat);
  frontMesh.renderOrder = 6;
  frontPivot.add(frontMesh);

  const frontEdges = new THREE.LineSegments(assets.folderFrontEdgesGeo, frontEdgeMat);
  frontEdges.renderOrder = 7;
  frontPivot.add(frontEdges);

  // High-DPI front cover title plate
  const frontTex = createFolderFrontTexture(node, childFiles.length, maxAnisotropy);
  const frontLabelMat = new THREE.MeshBasicMaterial({
    map: frontTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const frontLabel = new THREE.Mesh(assets.folderFrontPlaneGeo, frontLabelMat);
  frontLabel.position.set(0, FOLDER_FRONT_H * 0.52, FOLDER_PLATE_DEPTH * 0.58);
  frontLabel.renderOrder = 8;
  frontPivot.add(frontLabel);
  group.add(frontPivot);

  // Soft additive glow halo behind the folder
  const haloMat = new THREE.SpriteMaterial({
    map: assets.glowTexture,
    color: folderEdgeColor,
    transparent: true,
    opacity: Math.min(0.65, (isHub ? 0.34 : 0.20) * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(FOLDER_W * 2.2, FOLDER_H * 2.1, 1);
  halo.position.z = -0.35;
  halo.renderOrder = 1;
  group.add(halo);

  // Clean raycast hitbox carrying userData.nodeId
  const hitbox = new THREE.Mesh(assets.folderHitboxGeo, assets.hitboxMaterial);
  hitbox.position.y = FOLDER_TAB_H * 0.35;
  hitbox.userData = { nodeId: node.id };
  group.add(hitbox);

  group.scale.setScalar(baseScale);

  const dispose = () => {
    backGlassMat.dispose();
    frontGlassMat.dispose();
    backEdgeMat.dispose();
    frontEdgeMat.dispose();
    tabBarMat.dispose();
    railMat.dispose();
    tabTex.dispose();
    tabLabelMat.dispose();
    frontTex.dispose();
    frontLabelMat.dispose();
    haloMat.dispose();
    for (const card of innerCards) {
      card.glassMat.dispose();
      card.edgeMat.dispose();
      card.barMat.dispose();
      card.labelTex?.dispose();
      card.labelMat?.dispose();
    }
  };

  return {
    kind: 'folder',
    nodeId: node.id,
    group,
    frontPivot,
    hitbox,
    halo,
    haloMat,
    backGlassMat,
    frontGlassMat,
    backEdgeMat,
    frontEdgeMat,
    tabBarMat,
    railMat,
    tabTex,
    tabLabelMat,
    frontTex,
    frontLabelMat,
    innerCards,
    baseScale,
    currentScale: baseScale,
    currentTilt: 0,
    currentFrontZ: FOLDER_FRONT_REST_Z,
    currentFan: 0,
    currentEdgeBoost: 0,
    isHub,
    dispose,
  };
}

export function buildFileNodeVisual(
  node: SecondBrainNode,
  assets: SharedHologramAssets,
  theme: BrainThemeConfig,
  maxAnisotropy: number,
): FileNodeVisual {
  const isHeavy = isHeavyModelFile(node);
  const group = new THREE.Group();
  const baseScale = isHeavy
    ? Math.max(1.08, Math.min(1.45, 1.0 + Math.log2(node.degree + 1) * 0.12))
    : Math.max(0.76, Math.min(1.12, 0.72 + Math.log2(node.degree + 1) * 0.08));

  const accentColor = new THREE.Color(theme.fileCardAccent);

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: DARK_GLASS_BASE,
    emissive: accentColor,
    emissiveIntensity: (isHeavy ? 0.34 : 0.14) * theme.neonGlowIntensity,
    roughness: isHeavy ? 0.18 : 0.22,
    metalness: isHeavy ? 0.26 : 0.12,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    transparent: true,
    opacity: Math.min(0.92, theme.glassOpacity + (isHeavy ? 0.22 : 0.08)),
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const edgeMat = new THREE.LineBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: Math.min(1, (isHeavy ? 0.96 : 0.80) * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const barMat = new THREE.MeshBasicMaterial({
    color: accentColor,
    transparent: true,
    opacity: Math.min(1, 0.95 * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const body = new THREE.Mesh(isHeavy ? assets.modelBlockGeo : assets.leafCardGeo, glassMat);
  body.renderOrder = 4;
  group.add(body);

  const edges = new THREE.LineSegments(
    isHeavy ? assets.modelBlockEdgesGeo : assets.leafCardEdgesGeo,
    edgeMat,
  );
  edges.renderOrder = 5;
  group.add(edges);

  const bar = new THREE.Mesh(isHeavy ? assets.modelBlockBarGeo : assets.leafCardBarGeo, barMat);
  bar.position.y = isHeavy ? (CARD_H * 1.16) / 2 - 0.08 : CARD_H / 2 - 0.065;
  bar.renderOrder = 6;
  group.add(bar);

  let coreMat: THREE.MeshStandardMaterial | null = null;
  if (isHeavy) {
    coreMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.55 * theme.neonGlowIntensity,
      roughness: 0.25,
      metalness: 0.35,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const core = new THREE.Mesh(assets.modelCoreGeo, coreMat);
    core.renderOrder = 3;
    group.add(core);
  }

  const labelTex = createFileCardTexture(node, isHeavy, maxAnisotropy);
  const labelMat = new THREE.MeshBasicMaterial({
    map: labelTex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
  });
  const frontLabel = new THREE.Mesh(isHeavy ? assets.modelPlaneGeo : assets.leafCardPlaneGeo, labelMat);
  frontLabel.position.z = isHeavy ? CARD_MODEL_D / 2 + 0.025 : CARD_THIN_D / 2 + 0.02;
  frontLabel.renderOrder = 7;
  group.add(frontLabel);

  const haloMat = new THREE.SpriteMaterial({
    map: assets.glowTexture,
    color: accentColor,
    transparent: true,
    opacity: Math.min(0.68, (isHeavy ? 0.38 : 0.16) * theme.neonGlowIntensity),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(isHeavy ? 3.9 : 2.5, isHeavy ? 3.0 : 1.9, 1);
  halo.position.z = -0.2;
  halo.renderOrder = 1;
  group.add(halo);

  // Invisible hitbox sized to match the card/block nicely for effortless clicks
  const hitbox = new THREE.Mesh(isHeavy ? assets.modelBlockGeo : assets.leafCardGeo, assets.hitboxMaterial);
  hitbox.scale.set(1.18, 1.2, isHeavy ? 1.25 : 4.2);
  hitbox.userData = { nodeId: node.id };
  group.add(hitbox);

  group.scale.setScalar(baseScale);

  const dispose = () => {
    glassMat.dispose();
    edgeMat.dispose();
    barMat.dispose();
    coreMat?.dispose();
    labelTex.dispose();
    labelMat.dispose();
    haloMat.dispose();
  };

  return {
    kind: 'file',
    nodeId: node.id,
    group,
    hitbox,
    halo,
    haloMat,
    glassMat,
    edgeMat,
    barMat,
    coreMat,
    labelTex,
    labelMat,
    isHeavy,
    baseScale,
    currentScale: baseScale,
    currentFloatPhase: Math.random() * Math.PI * 2,
    dispose,
  };
}
