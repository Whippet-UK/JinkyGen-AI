import test from 'node:test';
import assert from 'node:assert/strict';
import { extractOfficeText, formatSpreadsheetCellValue, isOfficeTextPart, isSupportedOfficeFileName, MAX_OFFICE_ARCHIVE_BYTES, sortOfficeSheetNames } from '../src/utils/jinkyOfficeExtraction.ts';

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
  } as unknown as File;
  await assert.rejects(() => extractOfficeText(file, 200 * 1024), /Unsupported Office format/);
});

test('Office extraction rejects oversized archives before reading file bytes', async () => {
  const file = {
    name: 'large.docx',
    size: MAX_OFFICE_ARCHIVE_BYTES + 1,
    arrayBuffer: async () => { throw new Error('must not read oversized file'); },
  } as unknown as File;
  await assert.rejects(() => extractOfficeText(file, 200 * 1024), /20 MB source-file limit/);
});

test('Office extraction rejects multi-disk ZIP archives before parsing entries', async () => {
  const bytes = new Uint8Array(22);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x06054b50, true);
  view.setUint16(4, 1, true);
  const file = {
    name: 'split.docx',
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer,
  } as unknown as File;
  await assert.rejects(() => extractOfficeText(file, 200 * 1024), /Multi-disk Office archives/);
});

test('Office extraction rejects malformed ZIP end records and trailing data', async () => {
  const bytes = new Uint8Array(23);
  new DataView(bytes.buffer).setUint32(0, 0x06054b50, true);
  const file = {
    name: 'malformed.docx',
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer,
  } as unknown as File;
  await assert.rejects(() => extractOfficeText(file, 200 * 1024), /ZIP directory not found/);
});


test('spreadsheet sheet ordering is numeric rather than lexicographic', () => {
  const entries = [
    ['xl/worksheets/sheet10.xml', 'ten'],
    ['xl/worksheets/sheet2.xml', 'two'],
    ['xl/worksheets/sheet1.xml', 'one'],
  ] as const;
  assert.deepEqual(sortOfficeSheetNames([...entries]).map(([name]) => name), [
    'xl/worksheets/sheet1.xml',
    'xl/worksheets/sheet2.xml',
    'xl/worksheets/sheet10.xml',
  ]);
});

test('Office extraction selects Word headers, footers, footnotes and endnotes', () => {
  for (const name of ['word/document.xml', 'word/header1.xml', 'word/footer2.xml', 'word/footnotes.xml', 'word/endnotes.xml', 'word/comments.xml']) {
    assert.equal(isOfficeTextPart(name, 'docx'), true, name);
  }
  assert.equal(isOfficeTextPart('word/styles.xml', 'docx'), false);
});

test('PowerPoint extraction selects slide text and speaker notes without slide masters', () => {
  assert.equal(isOfficeTextPart('ppt/slides/slide12.xml', 'pptx'), true);
  assert.equal(isOfficeTextPart('ppt/notesSlides/notesSlide12.xml', 'pptx'), true);
  assert.equal(isOfficeTextPart('ppt/slideMasters/slideMaster1.xml', 'pptx'), false);
  assert.equal(isOfficeTextPart('ppt/notesMasters/notesMaster1.xml', 'pptx'), false);
});

function spreadsheetCell(type: string | null, value: string | null, formula: string | null, inlineText = '') {
  return {
    getAttribute: (name: string) => name === 't' ? type : null,
    getElementsByTagNameNS: (_namespace: string, name: string) => {
      if (name === 'v') return value === null ? [] : [{ textContent: value }];
      if (name === 'f') return formula === null ? [] : [{ textContent: formula }];
      if (name === 't') return inlineText ? [{ textContent: inlineText }] : [];
      return [];
    },
  };
}

test('spreadsheet extraction preserves formulas and cached results', () => {
  assert.equal(formatSpreadsheetCellValue(spreadsheetCell(null, '42', 'SUM(A1:A3)')), '=SUM(A1:A3) [cached: 42]');
});

test('spreadsheet extraction retains formulas when no cached result exists', () => {
  assert.equal(formatSpreadsheetCellValue(spreadsheetCell(null, null, 'Sheet2!B4*2')), '=Sheet2!B4*2');
});

test('spreadsheet extraction resolves shared and inline strings without altering plain values', () => {
  assert.equal(formatSpreadsheetCellValue(spreadsheetCell('s', '1', null), ['zero', 'one']), 'one');
  assert.equal(formatSpreadsheetCellValue(spreadsheetCell('inlineStr', null, null, 'hello')), 'hello');
  assert.equal(formatSpreadsheetCellValue(spreadsheetCell(null, '12.5', null)), '12.5');
});
