export interface MmprojCandidate {
  path: string;
  fileName: string;
}

type VisionFamily = 'qwen25vl' | 'qwen35' | 'gemma4' | 'gemma3' | 'omnicoder';

function compactModelName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeModelStem(fileName: string): string {
  return fileName
    .toLowerCase()
    .replace(/\.gguf$/i, '')
    .replace(/(?:^|[-_.])mmproj(?:[-_.](?:model|f16|bf16|f32|q8_0|q4_k_m))?/gi, '')
    .replace(/(?:[-_.](?:i1[-_.])?(?:q[2-8](?:_[0-9a-z]+)?|f16|bf16|f32|fp16))+$/gi, '')
    .replace(/[^a-z0-9]/g, '');
}

function getVisionFamily(value: string): VisionFamily | null {
  const name = compactModelName(value);
  if (name.includes('qwen25vl') || name.includes('qwen2vl')) return 'qwen25vl';
  if (name.includes('qwen35')) return 'qwen35';
  if (name.includes('gemma4')) return 'gemma4';
  if (name.includes('gemma3')) return 'gemma3';
  if (name.includes('omnicoder')) return 'omnicoder';
  return null;
}

/**
 * Match a model to a projector by exact base stem first (so any model paired with
 * a identically named `.mmproj-*.gguf` matches automatically), then by family.
 * If the model is a supported vision family and the only available projector has
 * no family identifier in its filename, use that sole generic candidate. Never
 * attach a projector whose filename explicitly identifies a different family.
 */
export function findMatchingMmprojForModel(
  modelFileName: string,
  availableMmproj: MmprojCandidate[],
): string | null {
  const modelStem = normalizeModelStem(modelFileName);
  if (modelStem.length >= 6) {
    const stemMatch = availableMmproj.find((candidate) => normalizeModelStem(candidate.fileName) === modelStem);
    if (stemMatch) return stemMatch.path;
  }

  const modelFamily = getVisionFamily(modelFileName);
  if (!modelFamily) return null;

  const familyMatch = availableMmproj.find((candidate) => getVisionFamily(candidate.fileName) === modelFamily);
  if (familyMatch) return familyMatch.path;

  const explicitlyFamilyTagged = availableMmproj.filter((candidate) => getVisionFamily(candidate.fileName) !== null);
  if (explicitlyFamilyTagged.length > 0) return null;

  const genericCandidates = availableMmproj.filter((candidate) => /mmproj/i.test(candidate.fileName));
  return genericCandidates.length === 1 ? genericCandidates[0].path : null;
}
