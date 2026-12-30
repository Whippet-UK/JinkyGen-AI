/**
 * Bounded, browser-local text extraction for common Office Open XML files.
 * Uses the platform ZIP decompressor; no upload, server call or third-party package.
 */
export const MAX_OFFICE_ARCHIVE_BYTES = 20 * 1024 * 1024;
const MAX_ENTRY_BYTES = 8 * 1024 * 1024;
const MAX_TOTAL_XML_BYTES = 16 * 1024 * 1024;
const MAX_XML_ENTRIES = 128;

export function isSupportedOfficeFileName(name: string): boolean {
  return /\.(docx|pptx|xlsx)$/i.test(name.trim());
}

async function inflateRawBounded(compressed: Uint8Array, maxBytes: number): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser cannot decompress this Office document.');
  }
  const stream = new Blob([compressed]).stream().pipeThrough(
    new DecompressionStream('deflate-raw' as CompressionFormat),
  );
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        throw new Error('Office document expands beyond the extraction safety limit.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
}

function findEndOfCentralDirectory(view: DataView): number {
  if (view.byteLength < 22) throw new Error('Invalid Office archive (ZIP directory not found).');
  const min = Math.max(0, view.byteLength - 22 - 0xffff);
  for (let offset = view.byteLength - 22; offset >= min; offset -= 1) {
    if (view.getUint32(offset, true) !== 0x06054b50) continue;
    const commentLength = view.getUint16(offset + 20, true);
    if (offset + 22 + commentLength === view.byteLength) return offset;
  }
  throw new Error('Invalid Office archive (ZIP directory not found).');
}

async function readZipEntries(buffer: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const view = new DataView(buffer);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const eocd = findEndOfCentralDirectory(view);
  const disk = view.getUint16(eocd + 4, true);
  const directoryDisk = view.getUint16(eocd + 6, true);
  const diskCount = view.getUint16(eocd + 8, true);
  const count = view.getUint16(eocd + 10, true);
  const directorySize = view.getUint32(eocd + 12, true);
  const directoryOffset = view.getUint32(eocd + 16, true);
  if (disk !== 0 || directoryDisk !== 0 || diskCount !== count) {
    throw new Error('Multi-disk Office archives are not supported.');
  }
  if (count === 0xffff || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
    throw new Error('ZIP64 Office archives are not supported.');
  }
  const directoryEnd = directoryOffset + directorySize;
  if (directoryEnd !== eocd || directoryEnd > view.byteLength) {
    throw new Error('Invalid Office archive directory bounds.');
  }
  let cursor = directoryOffset;
  const output = new Map<string, string>();
  let totalExpandedBytes = 0;
  let selectedEntries = 0;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > directoryEnd || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error('Invalid Office archive directory entry.');
    }
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > directoryEnd) throw new Error('Truncated Office archive directory entry.');
    const name = decoder.decode(new Uint8Array(buffer, cursor + 46, nameLength));
    cursor = recordEnd;
    if (!wanted(name)) continue;
    selectedEntries += 1;
    if (selectedEntries > MAX_XML_ENTRIES) throw new Error('Office document contains too many XML parts.');
    if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0) {
      throw new Error('Encrypted Office documents cannot be indexed.');
    }
    if (uncompressedSize === 0xffffffff || compressedSize === 0xffffffff || localOffset === 0xffffffff) {
      throw new Error('ZIP64 Office entries are not supported.');
    }
    if (uncompressedSize > MAX_ENTRY_BYTES || compressedSize > MAX_ENTRY_BYTES || totalExpandedBytes + uncompressedSize > MAX_TOTAL_XML_BYTES) {
      throw new Error('An Office document part exceeds the extraction safety limit.');
    }
    if (output.has(name)) throw new Error('Office archive contains duplicate selected file names.');
    if (localOffset + 30 > directoryOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error('Invalid Office archive file entry.');
    }
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    if (localFlags !== flags || localMethod !== method ||
        start > directoryOffset || start + compressedSize > directoryOffset) {
      throw new Error('Office archive local and central directory entries do not match.');
    }
    const localName = decoder.decode(new Uint8Array(buffer, localOffset + 30, localNameLength));
    if (localName !== name) throw new Error('Office archive file names do not match.');
    const compressed = new Uint8Array(buffer, start, compressedSize);
    let bytes: Uint8Array;
    if (method === 0) bytes = compressed.slice();
    else if (method === 8) {
      bytes = await inflateRawBounded(compressed, Math.min(
        MAX_ENTRY_BYTES,
        MAX_TOTAL_XML_BYTES - totalExpandedBytes,
        uncompressedSize || MAX_ENTRY_BYTES,
      ));
    } else {
      throw new Error('Office document uses an unsupported ZIP compression method.');
    }
    if (bytes.byteLength > MAX_ENTRY_BYTES || bytes.byteLength !== uncompressedSize) {
      throw new Error('Office archive entry size is invalid.');
    }
    totalExpandedBytes += bytes.byteLength;
    if (totalExpandedBytes > MAX_TOTAL_XML_BYTES) throw new Error('Office document expands beyond the extraction safety limit.');
    output.set(name, decoder.decode(bytes));
  }
  if (cursor !== directoryEnd) throw new Error('Office archive directory size is inconsistent.');
  return output;
}

function xmlDocument(source: string): Document {
  const parsed = new DOMParser().parseFromString(source, 'application/xml');
  if (parsed.querySelector('parsererror')) throw new Error('Office document contains invalid XML.');
  return parsed;
}

function textFromXml(source: string): string {
  const xml = xmlDocument(source);
  return Array.from(xml.getElementsByTagNameNS('*', 't')).map(node => node.textContent ?? '').join('');
}

function docxText(source: string): string {
  const xml = xmlDocument(source);
  return Array.from(xml.getElementsByTagNameNS('*', 'p')).map(paragraph =>
    Array.from(paragraph.getElementsByTagNameNS('*', 't')).map(node => node.textContent ?? '').join(''),
  ).filter(Boolean).join('\n');
}

export function isOfficeTextPart(name: string, extension: string): boolean {
  const ext = extension.replace(/^\./, '').toLowerCase();
  if (ext === 'docx') {
    return name === 'word/document.xml' ||
      /^word\/(?:header|footer)\d+\.xml$/i.test(name) ||
      /^word\/(?:footnotes|endnotes|comments)\.xml$/i.test(name);
  }
  if (ext === 'pptx') {
    return /^ppt\/(?:slides\/slide|notesSlides\/notesSlide)\d+\.xml$/i.test(name);
  }
  if (ext === 'xlsx') {
    return name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/i.test(name);
  }
  return false;
}

function orderedNumberedEntries(entries: Map<string, string>, pattern: RegExp): Array<[string, string]> {
  return [...entries.entries()].filter(([name]) => pattern.test(name))
    .sort(([a], [b]) => Number(a.match(/(\d+)\.xml$/i)?.[1] ?? 0) - Number(b.match(/(\d+)\.xml$/i)?.[1] ?? 0));
}

function pptxText(entries: Map<string, string>): string {
  const slides = orderedNumberedEntries(entries, /^ppt\/slides\/slide\d+\.xml$/i);
  const notes = orderedNumberedEntries(entries, /^ppt\/notesSlides\/notesSlide\d+\.xml$/i);
  const slideText = slides.map(([name, xml]) => {
    const number = name.match(/slide(\d+)/i)?.[1] ?? '?';
    return `Slide ${number}\n${textFromXml(xml)}`;
  });
  const notesText = notes.map(([name, xml]) => {
    const number = name.match(/notesSlide(\d+)/i)?.[1] ?? '?';
    return `Speaker notes ${number}\n${textFromXml(xml)}`;
  });
  return [...slideText, ...notesText].join('\n\n');
}

export function sortOfficeSheetNames<T extends { 0: string }>(entries: T[]): T[] {
  return [...entries].sort((a, b) => {
    const aNumber = Number(a[0].match(/sheet(\d+)/i)?.[1] ?? 0);
    const bNumber = Number(b[0].match(/sheet(\d+)/i)?.[1] ?? 0);
    return aNumber - bNumber || a[0].localeCompare(b[0]);
  });
}

export function formatSpreadsheetCellValue(cell: Element, sharedStrings: string[] = []): string {
  const value = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
  const type = cell.getAttribute('t');
  const resolved = type === 's'
    ? sharedStrings[Number(value)] ?? ''
    : type === 'inlineStr'
      ? Array.from(cell.getElementsByTagNameNS('*', 't')).map(t => t.textContent ?? '').join('')
      : value;
  const formula = cell.getElementsByTagNameNS('*', 'f')[0]?.textContent?.trim();
  if (!formula) return resolved;
  return resolved ? `=${formula} [cached: ${resolved}]` : `=${formula}`;
}

function xlsxText(entries: Map<string, string>): string {
  const sharedXml = entries.get('xl/sharedStrings.xml');
  const shared = sharedXml ? Array.from(xmlDocument(sharedXml).getElementsByTagNameNS('*', 'si')).map(si =>
    Array.from(si.getElementsByTagNameNS('*', 't')).map(t => t.textContent ?? '').join(''),
  ) : [];
  const sheets = sortOfficeSheetNames([...entries.entries()].filter(([name]) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name)));
  return sheets.map(([name, source]) => {
    const xml = xmlDocument(source);
    const rows = Array.from(xml.getElementsByTagNameNS('*', 'row')).map(row =>
      Array.from(row.getElementsByTagNameNS('*', 'c')).map(cell => {
        const value = cell.getElementsByTagNameNS('*', 'v')[0]?.textContent ?? '';
        if (cell.getAttribute('t') === 's') return shared[Number(value)] ?? '';
        if (cell.getAttribute('t') === 'inlineStr') return Array.from(cell.getElementsByTagNameNS('*', 't')).map(t => t.textContent ?? '').join('');
        return value;
      }).join(' | '),
    ).filter(Boolean);
    return `${name}\n${rows.join('\n')}`;
  }).join('\n\n');
}

export async function extractOfficeText(file: File, maxOutputBytes: number): Promise<string> {
  if (!isSupportedOfficeFileName(file.name)) throw new Error('Unsupported Office format.');
  if (file.size > MAX_OFFICE_ARCHIVE_BYTES) throw new Error('Office file exceeds the 20 MB source-file limit.');
  const buffer = await file.arrayBuffer();
  const ext = file.name.split('.').pop()?.toLowerCase();
  const wanted = (name: string) => isOfficeTextPart(name, ext ?? '');
  const entries = await readZipEntries(buffer, wanted);
  let text = ext === 'docx'
    ? (entries.has('word/document.xml') ? docxText(entries.get('word/document.xml')!) : '')
    : ext === 'pptx' ? pptxText(entries) : xlsxText(entries);
  if (!text.trim()) throw new Error('No extractable text was found in this Office document.');
  const encoder = new TextEncoder();
  if (encoder.encode(text).byteLength > maxOutputBytes) {
    let low = 0; let high = text.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      if (encoder.encode(text.slice(0, mid)).byteLength <= maxOutputBytes) low = mid;
      else high = mid - 1;
    }
    text = text.slice(0, low);
  }
  return text;
}
