import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JINKY_MODEL_RUNTIME_HEADROOM_BYTES,
  assessLocalModelFit,
  describeGgufQuantTradeoff,
  parseGgufQuantTag,
  pickBestFitLocalModel,
  type JinkyHardwareFitSnapshot,
} from '../src/utils/jinkyModelFit.ts';

const GIB = 1024 * 1024 * 1024;

test('parseGgufQuantTag extracts common GGUF quantisation identifiers', () => {
  assert.equal(parseGgufQuantTag('Qwen3.5-8B-Q4_K_M.gguf'), 'Q4_K_M');
  assert.equal(parseGgufQuantTag('gemma-4-12b-iq4_xs.gguf'), 'IQ4_XS');
  assert.equal(parseGgufQuantTag('Llama-3.1-8B.Q8_0.gguf'), 'Q8_0');
  assert.equal(parseGgufQuantTag('model-bf16.gguf'), 'BF16');
  assert.equal(parseGgufQuantTag('custom-weights.gguf'), null);
});

test('describeGgufQuantTradeoff returns honest plain-English summaries', () => {
  assert.match(describeGgufQuantTradeoff('Q4_K_M'), /balanced/i);
  assert.match(describeGgufQuantTradeoff('Q8_0'), /high fidelity/i);
  assert.match(describeGgufQuantTradeoff('F16'), /unquantised/i);
  assert.match(describeGgufQuantTradeoff(null), /not listed/i);
});

test('assessLocalModelFit classifies VRAM fit, busy VRAM, partial offload, exceeds RAM, and unavailable', () => {
  const rtx3070Ti: JinkyHardwareFitSnapshot = {
    ramTotalBytes: 32 * GIB,
    ramFreeBytes: 20 * GIB,
    gpuName: 'NVIDIA GeForce RTX 3070 Ti',
    vramTotalMb: 8192,
    vramFreeMb: 7200,
    gpuSource: 'nvidia-smi',
  };

  const fits = assessLocalModelFit('Qwen3.5-8B-Q4_K_M.gguf', 4.9 * GIB, rtx3070Ti);
  assert.equal(fits.tier, 'fits-vram');
  assert.equal(fits.shortLabel, 'Fits VRAM');
  assert.equal(fits.fitsFreeVramNow, true);

  const busyVram = assessLocalModelFit('Qwen3.5-8B-Q4_K_M.gguf', 4.9 * GIB, { ...rtx3070Ti, vramFreeMb: 3000 });
  assert.equal(busyVram.tier, 'fits-vram');
  assert.equal(busyVram.shortLabel, 'Fits VRAM (busy)');
  assert.equal(busyVram.fitsFreeVramNow, false);

  const partial = assessLocalModelFit('Gemma-4-12B-Q6_K.gguf', 9.5 * GIB, rtx3070Ti);
  assert.equal(partial.tier, 'partial-offload');
  assert.equal(partial.shortLabel, 'Partial offload');
  assert.equal(partial.fitsFreeVramNow, false);

  const tooBig = assessLocalModelFit('Huge-70B-Q4_K_M.gguf', 38 * GIB, rtx3070Ti);
  assert.equal(tooBig.tier, 'exceeds-ram');
  assert.equal(tooBig.shortLabel, 'Exceeds RAM');

  const noGpu = assessLocalModelFit('Qwen3.5-8B-Q4_K_M.gguf', 4.9 * GIB, {
    ramTotalBytes: 16 * GIB,
    ramFreeBytes: 8 * GIB,
    gpuName: null,
    vramTotalMb: null,
    vramFreeMb: null,
    gpuSource: 'unavailable',
  });
  assert.equal(noGpu.tier, 'partial-offload');
  assert.equal(noGpu.shortLabel, 'Fits RAM (no GPU info)');
  assert.equal(noGpu.fitsFreeVramNow, null);
  assert.match(noGpu.detail, /VRAM unavailable/i);

  const missingSize = assessLocalModelFit('Qwen3.5-8B-Q4_K_M.gguf', null, rtx3070Ti);
  assert.equal(missingSize.tier, 'unavailable');
  assert.equal(missingSize.shortLabel, 'Size unknown');

  const edgeExceeds = assessLocalModelFit('Exact-Boundary-Q4_K_M.gguf', 8 * GIB - JINKY_MODEL_RUNTIME_HEADROOM_BYTES + 1024, rtx3070Ti);
  assert.equal(edgeExceeds.tier, 'partial-offload');
});

test('pickBestFitLocalModel selects strongest fitting VRAM model and handles fallback safely', () => {
  const gpu8: JinkyHardwareFitSnapshot = {
    ramTotalBytes: 32 * GIB,
    ramFreeBytes: 24 * GIB,
    gpuName: 'NVIDIA GeForce RTX 3070 Ti',
    vramTotalMb: 8192,
    vramFreeMb: 7400,
    gpuSource: 'nvidia-smi',
  };

  const models = [
    { path: 'C:/models/tiny-q2.gguf', fileName: 'Tiny-3B-Q2_K.gguf', sizeBytes: 1.5 * GIB },
    { path: 'C:/models/qwen-q4km.gguf', fileName: 'Qwen3.5-8B-Q4_K_M.gguf', sizeBytes: 4.9 * GIB },
    { path: 'C:/models/gemma-q6k.gguf', fileName: 'Gemma-4-12B-Q6_K.gguf', sizeBytes: 9.5 * GIB },
    { path: 'C:/models/huge-70b.gguf', fileName: 'Llama-70B-Q4_K_M.gguf', sizeBytes: 38 * GIB },
  ];

  const best = pickBestFitLocalModel(models, gpu8);
  assert.ok(best);
  assert.equal(best.model.fileName, 'Qwen3.5-8B-Q4_K_M.gguf');
  assert.equal(best.assessment.tier, 'fits-vram');

  // When free VRAM drops low, prefer the model that still fits free VRAM right now.
  const tightFree = pickBestFitLocalModel(models, { ...gpu8, vramFreeMb: 3800 });
  assert.ok(tightFree);
  assert.equal(tightFree.model.fileName, 'Tiny-3B-Q2_K.gguf');

  // When no model fits VRAM, fall back to the smallest fitting partial-offload model.
  const partialOnly = pickBestFitLocalModel(
    [
      { path: 'C:/models/mid.gguf', fileName: 'Mid-12B-Q4_K_M.gguf', sizeBytes: 8.5 * GIB },
      { path: 'C:/models/big.gguf', fileName: 'Big-24B-Q4_K_M.gguf', sizeBytes: 16 * GIB },
    ],
    gpu8,
  );
  assert.ok(partialOnly);
  assert.equal(partialOnly.model.fileName, 'Mid-12B-Q4_K_M.gguf');

  assert.equal(pickBestFitLocalModel([], gpu8), null);
  assert.equal(pickBestFitLocalModel(models, null), null);
});
