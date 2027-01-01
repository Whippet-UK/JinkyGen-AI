export interface JinkyHardwareFitSnapshot {
  ramTotalBytes: number;
  ramFreeBytes: number;
  gpuName: string | null;
  vramTotalMb: number | null;
  vramFreeMb: number | null;
  gpuSource: 'unavailable' | 'nvidia-smi';
}

export type JinkyModelFitTier = 'fits-vram' | 'partial-offload' | 'exceeds-ram' | 'unavailable';

export interface JinkyModelFitAssessment {
  tier: JinkyModelFitTier;
  shortLabel: string;
  quantTag: string | null;
  quantSummary: string;
  detail: string;
  fitsFreeVramNow: boolean | null;
}

/** Conservative fixed KV-cache/runtime headroom added when checking file size vs VRAM (1.5 GiB). */
export const JINKY_MODEL_RUNTIME_HEADROOM_BYTES = Math.round(1.5 * 1024 * 1024 * 1024);

const QUANT_PATTERN = /(?:^|[-_. ])((?:IQ[1-4]_[A-Z0-9]+)|(?:Q[2-8]_[0-9](?:_[A-Z0-9]+)?)|(?:Q[2-8]_K_[A-Z0-9]+)|(?:Q[2-8]_K)|(?:Q4_0|Q4_1|Q5_0|Q5_1|Q8_0|Q8_1)|(?:BF16|F16|FP16|F32|FP32))(?:[-_. ]|\.gguf$|$)/i;

/** Extracts a recognised GGUF quantisation tag from a model filename, if present. */
export function parseGgufQuantTag(fileName: string | null | undefined): string | null {
  if (typeof fileName !== 'string' || !fileName.trim()) return null;
  const match = QUANT_PATTERN.exec(fileName.trim());
  return match ? match[1].toUpperCase() : null;
}

/** Returns a concise plain-English speed/VRAM vs quality explanation for a GGUF quant tag. */
export function describeGgufQuantTradeoff(quantTag: string | null): string {
  if (!quantTag) return 'Quantisation tag not listed in filename.';
  const tag = quantTag.toUpperCase();
  if (tag.startsWith('IQ2') || tag.startsWith('Q2_')) {
    return `${tag}: smallest memory footprint, fastest fit on tight VRAM, noticeable quality loss.`;
  }
  if (tag.startsWith('IQ3') || tag.startsWith('Q3_')) {
    return `${tag}: compact size for tight VRAM with moderate quality trade-off.`;
  }
  if (tag.startsWith('IQ4') || tag.startsWith('Q4_')) {
    return `${tag}: balanced speed, memory use, and quality — usually the best default on consumer GPUs.`;
  }
  if (tag.startsWith('Q5_')) {
    return `${tag}: higher accuracy than Q4 with a modest VRAM increase.`;
  }
  if (tag.startsWith('Q6_')) {
    return `${tag}: near-lossless quality; needs noticeably more VRAM than Q4.`;
  }
  if (tag.startsWith('Q8_')) {
    return `${tag}: very high fidelity; roughly twice the memory of Q4.`;
  }
  if (tag === 'F16' || tag === 'FP16' || tag === 'BF16' || tag === 'F32' || tag === 'FP32') {
    return `${tag}: unquantised weights; maximum fidelity and very large VRAM/RAM requirement.`;
  }
  return `${tag}: quantisation detected from filename.`;
}

function formatGiB(bytes: number): string {
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GiB`;
}

/**
 * Truthfully compares a model's real on-disk byte size against measured system RAM
 * and (when available) measured NVIDIA VRAM. Never invents unavailable readings.
 */
export function assessLocalModelFit(
  fileName: string | null | undefined,
  modelSizeBytes: number | null | undefined,
  hardware: JinkyHardwareFitSnapshot | null | undefined,
): JinkyModelFitAssessment {
  const quantTag = parseGgufQuantTag(fileName);
  const quantSummary = describeGgufQuantTradeoff(quantTag);

  if (typeof modelSizeBytes !== 'number' || !Number.isFinite(modelSizeBytes) || modelSizeBytes <= 0) {
    return {
      tier: 'unavailable',
      shortLabel: 'Size unknown',
      quantTag,
      quantSummary,
      detail: 'File size is unavailable; cannot compare against RAM/VRAM.',
      fitsFreeVramNow: null,
    };
  }

  if (!hardware || !Number.isFinite(hardware.ramTotalBytes) || hardware.ramTotalBytes <= 0) {
    return {
      tier: 'unavailable',
      shortLabel: 'Hardware unavailable',
      quantTag,
      quantSummary,
      detail: 'Live RAM/VRAM readings are unavailable from this host.',
      fitsFreeVramNow: null,
    };
  }

  const requiredWithHeadroom = modelSizeBytes + JINKY_MODEL_RUNTIME_HEADROOM_BYTES;
  const hasVram = typeof hardware.vramTotalMb === 'number' && Number.isFinite(hardware.vramTotalMb) && hardware.vramTotalMb > 0;
  const vramTotalBytes = hasVram ? hardware.vramTotalMb! * 1024 * 1024 : 0;
  const hasFreeVram = hasVram && typeof hardware.vramFreeMb === 'number' && Number.isFinite(hardware.vramFreeMb) && hardware.vramFreeMb >= 0;
  const vramFreeBytes = hasFreeVram ? hardware.vramFreeMb! * 1024 * 1024 : 0;

  if (hasVram && requiredWithHeadroom <= vramTotalBytes) {
    const fitsFreeVramNow = hasFreeVram ? requiredWithHeadroom <= vramFreeBytes : null;
    const gpuLabel = hardware.gpuName ? `${hardware.gpuName} (${formatGiB(vramTotalBytes)})` : formatGiB(vramTotalBytes);
    const detail = fitsFreeVramNow === false
      ? `Fits total VRAM on ${gpuLabel}, but only ${formatGiB(vramFreeBytes)} is free right now — close other GPU apps for full offload.`
      : `Model file (${formatGiB(modelSizeBytes)}) + 1.5 GiB runtime headroom fits in ${gpuLabel}${hasFreeVram ? ` (${formatGiB(vramFreeBytes)} free)` : ''}.`;
    return {
      tier: 'fits-vram',
      shortLabel: fitsFreeVramNow === false ? 'Fits VRAM (busy)' : 'Fits VRAM',
      quantTag,
      quantSummary,
      detail,
      fitsFreeVramNow,
    };
  }

  if (requiredWithHeadroom <= hardware.ramTotalBytes) {
    const detail = hasVram
      ? `Model file (${formatGiB(modelSizeBytes)}) + headroom exceeds ${formatGiB(vramTotalBytes)} VRAM, so layers will spill into system RAM (${formatGiB(hardware.ramTotalBytes)} total) and run slower.`
      : `GPU VRAM unavailable; model file (${formatGiB(modelSizeBytes)}) + headroom fits within measured system RAM (${formatGiB(hardware.ramTotalBytes)} total).`;
    return {
      tier: 'partial-offload',
      shortLabel: hasVram ? 'Partial offload' : 'Fits RAM (no GPU info)',
      quantTag,
      quantSummary,
      detail,
      fitsFreeVramNow: hasVram ? false : null,
    };
  }

  return {
    tier: 'exceeds-ram',
    shortLabel: 'Exceeds RAM',
    quantTag,
    quantSummary,
    detail: `Model file (${formatGiB(modelSizeBytes)}) + headroom exceeds measured system RAM (${formatGiB(hardware.ramTotalBytes)} total). Use a smaller quantisation or model.`,
    fitsFreeVramNow: hasVram ? false : null,
  };
}

export interface LocalModelCandidate {
  path: string;
  fileName: string;
  sizeBytes: number;
}

export interface BestFitModelPick<T extends LocalModelCandidate = LocalModelCandidate> {
  model: T;
  assessment: JinkyModelFitAssessment;
  reason: string;
}

function quantPreferenceBonus(quantTag: string | null): number {
  if (!quantTag) return 0;
  if (quantTag.startsWith('Q4_K_M') || quantTag === 'IQ4_XS' || quantTag.startsWith('Q4_')) return 4;
  if (quantTag.startsWith('Q5_')) return 3;
  if (quantTag.startsWith('Q6_')) return 2;
  if (quantTag.startsWith('Q3_') || quantTag.startsWith('IQ3')) return 1;
  return 0;
}

/**
 * Picks the strongest already-installed local GGUF model that best fits the current
 * measured VRAM/RAM. Returns null if hardware readings or valid model sizes are absent.
 */
export function pickBestFitLocalModel<T extends LocalModelCandidate>(
  models: ReadonlyArray<T> | null | undefined,
  hardware: JinkyHardwareFitSnapshot | null | undefined,
): BestFitModelPick<T> | null {
  if (!models?.length || !hardware || !Number.isFinite(hardware.ramTotalBytes) || hardware.ramTotalBytes <= 0) {
    return null;
  }
  const scored: Array<{ model: T; assessment: JinkyModelFitAssessment; score: number }> = [];
  for (const model of models) {
    if (!model || !model.path || !Number.isFinite(model.sizeBytes) || model.sizeBytes <= 0) continue;
    const assessment = assessLocalModelFit(model.fileName, model.sizeBytes, hardware);
    if (assessment.tier === 'unavailable' || assessment.tier === 'exceeds-ram') continue;
    const qBonus = quantPreferenceBonus(assessment.quantTag);
    const sizeGb = model.sizeBytes / (1024 * 1024 * 1024);
    let score = 0;
    if (assessment.tier === 'fits-vram' && assessment.fitsFreeVramNow !== false) {
      score = 1000 + qBonus * 10 + Math.min(sizeGb, 30);
    } else if (assessment.tier === 'fits-vram') {
      score = 600 + qBonus * 10 + Math.min(sizeGb, 30);
    } else {
      // Partial offload or RAM-only: prefer smaller footprint so it stays responsive.
      score = 200 + qBonus * 5 - Math.min(sizeGb, 50);
    }
    scored.push({ model, assessment, score });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const reason = best.assessment.tier === 'fits-vram'
    ? (best.assessment.fitsFreeVramNow === false
      ? 'Fits total VRAM (free memory is busy right now).'
      : 'Best balance of quality and free VRAM right now.')
    : (hardware.vramTotalMb
      ? 'Smallest fitting model for partial GPU/RAM offload.'
      : 'Smallest fitting model within measured system RAM.');
  return { model: best.model, assessment: best.assessment, reason };
}
