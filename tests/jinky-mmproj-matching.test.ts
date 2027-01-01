import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findMatchingMmprojForModel } from '../server/services/jinky-mmproj-matching.ts';

const candidate = (fileName: string) => ({ fileName, path: `C:/models/${fileName}` });

test('matches Qwen 3.5 and Gemma vision projectors by family despite quantisation suffixes', () => {
  assert.equal(
    findMatchingMmprojForModel('qwen3.5-9b-uncensored-hauhaucs-aggressive-q4_k_m.gguf', [
      candidate('mmproj-qwen3.5-f16.gguf'),
      candidate('mmproj-gemma-4-f16.gguf'),
    ]),
    'C:/models/mmproj-qwen3.5-f16.gguf',
  );
  assert.equal(
    findMatchingMmprojForModel('gemma-4-e4b-uncensored-q4_k_m.gguf', [
      candidate('mmproj-gemma4-f16.gguf'),
    ]),
    'C:/models/mmproj-gemma4-f16.gguf',
  );
});

test('uses one unlabelled projector for a supported vision model when it is the only candidate', () => {
  assert.equal(
    findMatchingMmprojForModel('qwen3.5-9b-instruct.gguf', [candidate('mmproj-model-f16.gguf')]),
    'C:/models/mmproj-model-f16.gguf',
  );
});

test('does not attach a projector explicitly labelled for another family', () => {
  assert.equal(
    findMatchingMmprojForModel('qwen3.5-9b-instruct.gguf', [candidate('mmproj-gemma3-f16.gguf')]),
    null,
  );
});

test('does not guess for text-only models or when generic projector choice is ambiguous', () => {
  assert.equal(
    findMatchingMmprojForModel('qwen2.5-coder-7b-instruct.gguf', [candidate('mmproj-model-f16.gguf')]),
    null,
  );
  assert.equal(
    findMatchingMmprojForModel('gemma-4-e4b-it.gguf', [
      candidate('mmproj-a-f16.gguf'),
      candidate('mmproj-b-f16.gguf'),
    ]),
    null,
  );
});

test('matches identically named model and mmproj stems such as OmniCoder', () => {
  assert.equal(
    findMatchingMmprojForModel('Huihui-OmniCoder-9B-abliterated.Q4_K_M.gguf', [
      candidate('mmproj-Gemma-4-E4B-Uncensored-HauhauCS-Aggressive-f16.gguf'),
      candidate('Huihui-OmniCoder-9B-abliterated.mmproj-f16.gguf'),
      candidate('mmproj-F16.gguf'),
    ]),
    'C:/models/Huihui-OmniCoder-9B-abliterated.mmproj-f16.gguf',
  );
  // Must not match a different model when multiple generic projectors exist.
  assert.equal(
    findMatchingMmprojForModel('Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf', [
      candidate('Huihui-OmniCoder-9B-abliterated.mmproj-f16.gguf'),
      candidate('mmproj-F16.gguf'),
      candidate('mmproj-BF16.gguf'),
    ]),
    null,
  );
});

