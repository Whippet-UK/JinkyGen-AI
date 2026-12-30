import test from 'node:test';
import assert from 'node:assert/strict';
import { isSupportedOfficeFileName } from '../src/utils/jinkyOfficeExtraction.ts';

test('Office extraction recognises only supported Open XML formats', () => {
  assert.equal(isSupportedOfficeFileName('brief.docx'), true);
  assert.equal(isSupportedOfficeFileName('deck.PPTX'), true);
  assert.equal(isSupportedOfficeFileName('budget.xlsx'), true);
  assert.equal(isSupportedOfficeFileName('scan.pdf'), false);
  assert.equal(isSupportedOfficeFileName('legacy.doc'), false);
  assert.equal(isSupportedOfficeFileName('archive.zip'), false);
});
