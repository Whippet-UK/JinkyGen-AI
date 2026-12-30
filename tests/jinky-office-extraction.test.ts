import test from 'node:test';
import assert from 'node:assert/strict';
import { extractOfficeText, isSupportedOfficeFileName, MAX_OFFICE_ARCHIVE_BYTES } from '../src/utils/jinkyOfficeExtraction.ts';

test('Office extraction recognises only supported Open XML formats', () => {
  assert.equal(isSupportedOfficeFileName('brief.docx'), true);
  assert.equal(isSupportedOfficeFileName('deck.PPTX'), true);
  assert.equal(isSupportedOfficeFileName('budget.xlsx'), true);
  assert.equal(isSupportedOfficeFileName('scan.pdf'), false);
  assert.equal(isSupportedOfficeFileName('legacy.doc'), false);
  assert.equal(isSupportedOfficeFileName('archive.zip'), false);
});

test('Office extraction rejects unsupported formats before reading file bytes', async () => {
  const file = {
    name: 'legacy.doc',
    size: 12,
    arrayBuffer: async () => { throw new Error('must not read unsupported file'); },
  } as File;
  await assert.rejects(() => extractOfficeText(file, 200 * 1024), /Unsupported Office format/);
});

test('Office extraction rejects oversized archives before reading file bytes', async () => {
  const file = {
    name: 'large.docx',
    size: MAX_OFFICE_ARCHIVE_BYTES + 1,
    arrayBuffer: async () => { throw new Error('must not read oversized file'); },
  } as File;
  await assert.rejects(() => extractOfficeText(file, 200 * 1024), /20 MB source-file limit/);
});
