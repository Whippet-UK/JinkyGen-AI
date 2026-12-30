import test from 'node:test';
import assert from 'node:assert/strict';
import { getJinkyHardwareProfile, parseNvidiaSmiQuery, probeJinkyNvidiaGpu } from '../server/services/jinky-hardware-profile.ts';

test('hardware profile reports measured host CPU and memory without inventing GPU values', () => {
  const profile = getJinkyHardwareProfile();
  assert.ok(profile.cpu.logicalCores > 0);
  assert.ok(profile.memory.totalBytes > 0);
  assert.ok(profile.memory.freeBytes >= 0);
  assert.equal(profile.gpu.name, null);
  assert.equal(profile.gpu.vramTotalMb, null);
  assert.equal(profile.gpu.source, 'unavailable');
  assert.equal(profile.display, null);
});

test('client display dimensions are accepted only within safe bounds', () => {
  assert.deepEqual(getJinkyHardwareProfile({ width: 1920, height: 1080, devicePixelRatio: 1.5 }).display,
    { width: 1920, height: 1080, devicePixelRatio: 1.5 });
  assert.equal(getJinkyHardwareProfile({ width: 99999, height: 1080, devicePixelRatio: 1 }).display, null);
  assert.equal(getJinkyHardwareProfile({ width: 1920, height: 1080, devicePixelRatio: 0 }).display, null);
});


test('NVIDIA GPU probe parses measured model and VRAM without trusting malformed output', () => {
  assert.deepEqual(parseNvidiaSmiQuery('NVIDIA GeForce RTX 3070 Ti, 8192, 6144\n'), {
    available: true,
    name: 'NVIDIA GeForce RTX 3070 Ti',
    vramTotalMb: 8192,
    vramFreeMb: 6144,
    source: 'nvidia-smi',
  });
  assert.equal(parseNvidiaSmiQuery('GPU, not-a-number, 200'), null);
  assert.equal(parseNvidiaSmiQuery('GPU, 8192, 9000'), null);
  assert.equal(parseNvidiaSmiQuery(''), null);
});

test('NVIDIA GPU probe is local-only, bounded and fails closed when the utility is absent', async () => {
  const invocations: Array<{ file: string; args: string[]; options: unknown }> = [];
  const measured = await probeJinkyNvidiaGpu(async (file, args, options) => {
    invocations.push({ file, args, options });
    return { stdout: 'Test GPU, 12288, 4096' };
  });
  assert.equal(measured.available, true);
  assert.equal(measured.vramTotalMb, 12288);
  assert.equal(measured.vramFreeMb, 4096);
  assert.equal(measured.source, 'nvidia-smi');
  assert.equal(invocations[0]?.file, 'nvidia-smi');
  assert.deepEqual(invocations[0]?.args, [
    '--query-gpu=name,memory.total,memory.free',
    '--format=csv,noheader,nounits',
  ]);
  assert.deepEqual(invocations[0]?.options, { timeout: 1500, windowsHide: true, maxBuffer: 4096 });

  const unavailable = await probeJinkyNvidiaGpu(async () => { throw new Error('not installed'); });
  assert.equal(unavailable.available, false);
  assert.equal(unavailable.name, null);
  assert.equal(unavailable.vramTotalMb, null);
  assert.equal(unavailable.source, 'unavailable');
});
