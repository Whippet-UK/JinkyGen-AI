import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface ClientDisplayProfile {
  width: number;
  height: number;
  devicePixelRatio: number;
}

export interface JinkyHardwareProfile {
  measuredAt: string;
  platform: string;
  architecture: string;
  cpu: { model: string | null; logicalCores: number; availableParallelism: number };
  memory: { totalBytes: number; freeBytes: number; usedBytes: number };
  gpu: { name: string | null; vramTotalMb: number | null; vramFreeMb: number | null; source: 'unavailable' | 'comfyui' };
  display: ClientDisplayProfile | null;
}

/** Returns only measurements exposed by the current Node host and validated client display data. */
export function getJinkyHardwareProfile(display?: unknown): JinkyHardwareProfile {
  const cpus = os.cpus();
  const totalBytes = os.totalmem();
  const freeBytes = os.freemem();
  let safeDisplay: ClientDisplayProfile | null = null;
  if (display && typeof display === 'object' && !Array.isArray(display)) {
    const candidate = display as Record<string, unknown>;
    const width = Number(candidate.width);
    const height = Number(candidate.height);
    const devicePixelRatio = Number(candidate.devicePixelRatio);
    if (Number.isInteger(width) && width >= 320 && width <= 16384 &&
        Number.isInteger(height) && height >= 240 && height <= 16384 &&
        Number.isFinite(devicePixelRatio) && devicePixelRatio >= 0.5 && devicePixelRatio <= 8) {
      safeDisplay = { width, height, devicePixelRatio };
    }
  }
  return {
    measuredAt: new Date().toISOString(),
    platform: os.platform(),
    architecture: os.arch(),
    cpu: {
      model: cpus[0]?.model?.trim() || null,
      logicalCores: cpus.length,
      availableParallelism: typeof os.availableParallelism === 'function' ? os.availableParallelism() : cpus.length,
    },
    memory: { totalBytes, freeBytes, usedBytes: Math.max(0, totalBytes - freeBytes) },
    // GPU/VRAM is deliberately unavailable until a live, authoritative provider is connected.
    gpu: { name: null, vramTotalMb: null, vramFreeMb: null, source: 'unavailable' },
    display: safeDisplay,
  };
}


export interface JinkyGpuProbeResult {
  available: boolean;
  name: string | null;
  vramTotalMb: number | null;
  vramFreeMb: number | null;
  source: 'unavailable' | 'nvidia-smi';
  note: string;
}

/** Parse the stable CSV output requested from NVIDIA's local management utility. */
export function parseNvidiaSmiQuery(output: string): Omit<JinkyGpuProbeResult, 'note'> | null {
  const firstLine = output.split(/\r?\n/).map(line => line.trim()).find(Boolean);
  if (!firstLine) return null;
  const fields = firstLine.split(',').map(field => field.trim());
  if (fields.length < 3) return null;
  const name = fields[0].replace(/^"|"$/g, '').trim();
  const total = Number(fields[1]);
  const free = Number(fields[2]);
  if (!name || !Number.isFinite(total) || !Number.isFinite(free) ||
      total <= 0 || free < 0 || free > total || total > 2_000_000) return null;
  return {
    available: true,
    name: name.slice(0, 160),
    vramTotalMb: Math.round(total),
    vramFreeMb: Math.round(free),
    source: 'nvidia-smi',
  };
}

/**
 * Read-only, bounded local GPU probe. No driver installation, shell evaluation,
 * model loading, or cloud fallback is performed.
 */
export async function probeJinkyNvidiaGpu(
  run: (file: string, args: string[], options: { timeout: number; windowsHide: boolean; maxBuffer: number }) => Promise<{ stdout: string }> =
    (file, args, options) => execFileAsync(file, args, options),
): Promise<JinkyGpuProbeResult> {
  try {
    const result = await run('nvidia-smi', [
      '--query-gpu=name,memory.total,memory.free',
      '--format=csv,noheader,nounits',
    ], { timeout: 1500, windowsHide: true, maxBuffer: 4096 });
    const parsed = parseNvidiaSmiQuery(result.stdout);
    if (parsed) return { ...parsed, note: 'Live VRAM reported by the local NVIDIA driver utility.' };
    return {
      available: false, name: null, vramTotalMb: null, vramFreeMb: null,
      source: 'unavailable', note: 'NVIDIA utility returned unrecognised or out-of-range data.',
    };
  } catch {
    return {
      available: false, name: null, vramTotalMb: null, vramFreeMb: null,
      source: 'unavailable', note: 'nvidia-smi is unavailable or did not respond within 1.5 seconds.',
    };
  }
}
