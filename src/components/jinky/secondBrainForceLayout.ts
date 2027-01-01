import type { SecondBrainEdge, SecondBrainNode } from '../../types/secondBrain';

export interface BrainLayoutVec3 {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

/**
 * Seed initial 3D coordinates clustered by top-level folder so the graph looks
 * like organized constellations right on load.
 */
export function buildInitialBrainLayout(
  nodes: SecondBrainNode[],
  _edges: SecondBrainEdge[],
): Map<string, BrainLayoutVec3> {
  const positions = new Map<string, BrainLayoutVec3>();
  const topClusters = nodes.filter((node) => node.depth === 1);
  const clusterIndex = new Map<string, number>();
  topClusters.forEach((node, idx) => clusterIndex.set(node.id, idx));

  const clusterCenters = new Map<string, { x: number; y: number; z: number }>();
  const totalClusters = Math.max(1, topClusters.length);
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  topClusters.forEach((node, i) => {
    const y = 1 - (i / Math.max(1, totalClusters - 1)) * 2;
    const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const dist = 34 + (hashSeed(node.id + 'r') * 12);
    clusterCenters.set(node.id, {
      x: Math.cos(theta) * radiusAtY * dist,
      y: y * dist * 0.72,
      z: Math.sin(theta) * radiusAtY * dist,
    });
  });

  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const findTopAncestor = (node: SecondBrainNode): string => {
    let curr: SecondBrainNode | undefined = node;
    while (curr && curr.depth > 1 && curr.parentId) {
      curr = nodeMap.get(curr.parentId);
    }
    return curr?.id ?? node.id;
  };

  for (const node of nodes) {
    if (node.depth === 0) {
      positions.set(node.id, { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
      continue;
    }
    const topId = findTopAncestor(node);
    const center = clusterCenters.get(topId) ?? { x: 0, y: 0, z: 0 };
    const r1 = hashSeed(node.id + 'a') * Math.PI * 2;
    const r2 = (hashSeed(node.id + 'b') * 2) - 1;
    const sinPhi = Math.sqrt(Math.max(0, 1 - r2 * r2));
    const spread = node.depth === 1 ? 0 : 8 + (node.depth * 6) + (hashSeed(node.id + 'c') * 10);
    positions.set(node.id, {
      x: center.x + Math.cos(r1) * sinPhi * spread,
      y: center.y + r2 * spread * 0.8,
      z: center.z + Math.sin(r1) * sinPhi * spread,
      vx: 0,
      vy: 0,
      vz: 0,
    });
  }

  return positions;
}

/**
 * Run a fast bounded 3D force-directed simulation (repulsion + edge springs + center pull).
 */
export function runBrainForceIterations(
  nodes: SecondBrainNode[],
  edges: SecondBrainEdge[],
  positions: Map<string, BrainLayoutVec3>,
  options: { repel: number; linkLength: number; iterations: number },
): void {
  const count = nodes.length;
  if (count === 0) return;

  const list = nodes.map((node) => positions.get(node.id)!);
  const idToIndex = new Map(nodes.map((node, idx) => [node.id, idx]));
  const indexedEdges: Array<[number, number, number]> = [];
  for (const edge of edges) {
    const a = idToIndex.get(edge.source);
    const b = idToIndex.get(edge.target);
    if (a !== undefined && b !== undefined && a !== b) {
      const weight = edge.kind === 'contains' ? 1.0 : edge.kind === 'wikilink' ? 0.85 : 0.45;
      indexedEdges.push([a, b, weight]);
    }
  }

  const repelStrength = Math.max(25, Math.min(450, options.repel));
  const restLen = Math.max(8, Math.min(55, options.linkLength));
  const damping = 0.82;
  const dt = 0.085;

  for (let step = 0; step < options.iterations; step += 1) {
    // Repulsion between node pairs (keeps clusters crisp and readable).
    for (let i = 0; i < count; i += 1) {
      const a = list[i];
      for (let j = i + 1; j < count; j += 1) {
        const b = list[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dz = b.z - a.z;
        let distSq = dx * dx + dy * dy + dz * dz + 1.5;
        if (distSq > 9500) continue;
        const invDist = 1 / Math.sqrt(distSq);
        const force = (repelStrength / distSq) * dt;
        dx *= invDist * force;
        dy *= invDist * force;
        dz *= invDist * force;
        a.vx -= dx;
        a.vy -= dy;
        a.vz -= dz;
        b.vx += dx;
        b.vy += dy;
        b.vz += dz;
      }
    }

    // Spring attraction along edges.
    for (let e = 0; e < indexedEdges.length; e += 1) {
      const [ai, bi, weight] = indexedEdges[e];
      const a = list[ai];
      const b = list[bi];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001;
      const targetLen = restLen * (weight >= 1 ? 0.95 : 1.35);
      const force = (dist - targetLen) * 0.06 * weight * dt;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      const fz = (dz / dist) * force;
      a.vx += fx;
      a.vy += fy;
      a.vz += fz;
      b.vx -= fx;
      b.vy -= fy;
      b.vz -= fz;
    }

    // Gentle gravity toward center; keep root near origin.
    for (let i = 0; i < count; i += 1) {
      const p = list[i];
      if (nodes[i].depth === 0) {
        p.x *= 0.85;
        p.y *= 0.85;
        p.z *= 0.85;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
        continue;
      }
      p.vx -= p.x * 0.008 * dt;
      p.vy -= p.y * 0.008 * dt;
      p.vz -= p.z * 0.008 * dt;
      p.vx *= damping;
      p.vy *= damping;
      p.vz *= damping;
      const maxSpeed = 3.2;
      const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
      if (speed > maxSpeed) {
        const scale = maxSpeed / speed;
        p.vx *= scale;
        p.vy *= scale;
        p.vz *= scale;
      }
      p.x += p.vx;
      p.y += p.vy;
      p.z += p.vz;
    }
  }
}

/**
 * Find the shortest undirected path between two nodes (for Shift+Click path tracing).
 */
export function findShortestBrainPath(
  edges: SecondBrainEdge[],
  startId: string,
  endId: string,
): string[] {
  if (startId === endId) return [startId];
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    let a = adj.get(edge.source);
    if (!a) { a = []; adj.set(edge.source, a); }
    a.push(edge.target);
    let b = adj.get(edge.target);
    if (!b) { b = []; adj.set(edge.target, b); }
    b.push(edge.source);
  }
  const visited = new Set<string>([startId]);
  const prev = new Map<string, string>();
  const queue: string[] = [startId];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const neighbors = adj.get(curr) ?? [];
    for (const next of neighbors) {
      if (visited.has(next)) continue;
      visited.add(next);
      prev.set(next, curr);
      if (next === endId) {
        const path: string[] = [endId];
        let step: string | undefined = curr;
        while (step) {
          path.push(step);
          if (step === startId) break;
          step = prev.get(step);
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}

/**
 * Compute recursive disk usage (bytes) for every node by rolling up descendant
 * file sizes into all ancestor folders.
 */
export function computeFolderRecursiveSizes(nodes: SecondBrainNode[]): Map<string, number> {
  const byId = new Map<string, SecondBrainNode>();
  const totals = new Map<string, number>();
  for (const node of nodes) {
    byId.set(node.id, node);
    totals.set(node.id, node.isFile ? Math.max(0, node.sizeBytes || 0) : 0);
  }
  for (const node of nodes) {
    if (!node.isFile) continue;
    const size = Math.max(0, node.sizeBytes || 0);
    if (size <= 0) continue;
    let parentId = node.parentId;
    const seen = new Set<string>([node.id]);
    while (parentId && !seen.has(parentId)) {
      seen.add(parentId);
      totals.set(parentId, (totals.get(parentId) ?? 0) + size);
      parentId = byId.get(parentId)?.parentId ?? null;
    }
  }
  return totals;
}

/**
 * Arrange nodes on crisp horizontal radial shelves ordered by directory depth,
 * grouped under their parent angle so hierarchies read like a 3D archive rack.
 */
export function buildHierarchicalBrainLayout(
  nodes: SecondBrainNode[],
): Map<string, BrainLayoutVec3> {
  const positions = new Map<string, BrainLayoutVec3>();
  if (nodes.length === 0) return positions;

  const childrenByParent = new Map<string, SecondBrainNode[]>();
  const roots: SecondBrainNode[] = [];
  for (const node of nodes) {
    if (!node.parentId) {
      roots.push(node);
    } else {
      const list = childrenByParent.get(node.parentId);
      if (list) list.push(node);
      else childrenByParent.set(node.parentId, [node]);
    }
  }

  for (const list of childrenByParent.values()) {
    list.sort((a, b) => {
      if (a.isFile !== b.isFile) return a.isFile ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
  }

  const maxDepth = Math.max(1, ...nodes.map((node) => node.depth));
  const shelfSpacingY = Math.max(16, Math.min(26, 108 / Math.max(2, maxDepth)));
  const topY = (maxDepth * shelfSpacingY) * 0.42;

  const weightCache = new Map<string, number>();
  const measureWeight = (id: string, guard = new Set<string>()): number => {
    if (weightCache.has(id)) return weightCache.get(id)!;
    if (guard.has(id)) return 1;
    guard.add(id);
    const kids = childrenByParent.get(id) ?? [];
    const total = kids.length === 0 ? 1 : kids.reduce((sum, kid) => sum + measureWeight(kid.id, guard), 0);
    weightCache.set(id, total);
    return total;
  };

  const placeChildren = (parentId: string, startAngle: number, endAngle: number, depth: number) => {
    const kids = childrenByParent.get(parentId) ?? [];
    if (kids.length === 0) return;
    const totalWeight = kids.reduce((sum, kid) => sum + measureWeight(kid.id), 0);
    const baseRadius = 22 + depth * 21;
    const span = Math.max(0.05, endAngle - startAngle);
    let cursor = startAngle;

    for (let i = 0; i < kids.length; i += 1) {
      const kid = kids[i];
      const share = (measureWeight(kid.id) / Math.max(1, totalWeight)) * span;
      const mid = cursor + share * 0.5;
      const stagger = kids.length > 6 ? ((i % 3) - 1) * 5.2 : 0;
      const r = baseRadius + stagger + (kid.isFile ? 6.5 : 0);
      const y = topY - depth * shelfSpacingY + (kid.isFile ? -2.2 : 0);
      positions.set(kid.id, {
        x: Math.cos(mid) * r,
        y,
        z: Math.sin(mid) * r,
        vx: 0,
        vy: 0,
        vz: 0,
      });
      placeChildren(kid.id, cursor, cursor + share, depth + 1);
      cursor += share;
    }
  };

  roots.forEach((root, idx) => {
    const offset = roots.length > 1 ? (idx - (roots.length - 1) / 2) * 32 : 0;
    positions.set(root.id, { x: offset, y: topY, z: 0, vx: 0, vy: 0, vz: 0 });
    const sector = (Math.PI * 2) / roots.length;
    placeChildren(root.id, idx * sector, (idx + 1) * sector, 1);
  });

  // Fallback for any orphaned node not reachable from roots
  let orphanIdx = 0;
  for (const node of nodes) {
    if (positions.has(node.id)) continue;
    const angle = orphanIdx * 0.618 * Math.PI * 2;
    positions.set(node.id, {
      x: Math.cos(angle) * (40 + orphanIdx * 2),
      y: topY - node.depth * shelfSpacingY,
      z: Math.sin(angle) * (40 + orphanIdx * 2),
      vx: 0,
      vy: 0,
      vz: 0,
    });
    orphanIdx += 1;
  }

  return positions;
}

