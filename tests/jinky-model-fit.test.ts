import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JINKY_MODEL_RUNTIME_HEADROOM_BYTES,
  assessLocalModelFit,
  describeGgufQuantTradeoff,
  parseGgufQuantTag,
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
