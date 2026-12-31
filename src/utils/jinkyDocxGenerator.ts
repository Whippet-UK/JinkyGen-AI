export interface DocxInvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
}

export type InvoiceTemplateId = 'classic' | 'modern' | 'minimal';

export interface InvoiceTaxPreset {
  id: string;
  label: string;
  jurisdiction: string;
  taxLabel: string;
  ratePercent: number;
  defaultCurrency?: string;
  reverseCharge?: boolean;
  legalNote?: string;
}

export const INVOICE_TAX_PRESETS: ReadonlyArray<InvoiceTaxPreset> = [
  { id: 'custom', label: 'Custom rate (manual)', jurisdiction: '', taxLabel: 'Tax', ratePercent: 0 },
  { id: 'uk-vat-20', label: 'UK VAT Standard (20%)', jurisdiction: 'United Kingdom', taxLabel: 'VAT', ratePercent: 20, defaultCurrency: 'GBP' },
  { id: 'uk-vat-5', label: 'UK VAT Reduced (5%)', jurisdiction: 'United Kingdom', taxLabel: 'VAT', ratePercent: 5, defaultCurrency: 'GBP' },
  { id: 'uk-vat-0', label: 'UK VAT Zero-rated (0%)', jurisdiction: 'United Kingdom', taxLabel: 'VAT', ratePercent: 0, defaultCurrency: 'GBP' },
  { id: 'eu-vat-21', label: 'EU VAT Standard (21%)', jurisdiction: 'European Union', taxLabel: 'VAT', ratePercent: 21, defaultCurrency: 'EUR' },
  { id: 'eu-vat-19', label: 'Germany VAT (19%)', jurisdiction: 'Germany', taxLabel: 'VAT', ratePercent: 19, defaultCurrency: 'EUR' },
  {
    id: 'eu-reverse-charge',
    label: 'Reverse Charge B2B (0%)',
    jurisdiction: 'Cross-border B2B',
    taxLabel: 'VAT',
    ratePercent: 0,
    reverseCharge: true,
    legalNote: 'Reverse charge applies — customer is liable to account for VAT under applicable cross-border rules.',
  },
  { id: 'us-exempt', label: 'US Sales Tax Exempt (0%)', jurisdiction: 'United States', taxLabel: 'Sales Tax', ratePercent: 0, defaultCurrency: 'USD' },
  { id: 'ca-gst-5', label: 'Canada GST (5%)', jurisdiction: 'Canada', taxLabel: 'GST', ratePercent: 5, defaultCurrency: 'CAD' },
  { id: 'ca-hst-13', label: 'Canada HST Ontario (13%)', jurisdiction: 'Canada (Ontario)', taxLabel: 'HST', ratePercent: 13, defaultCurrency: 'CAD' },
  { id: 'au-gst-10', label: 'Australia GST (10%)', jurisdiction: 'Australia', taxLabel: 'GST', ratePercent: 10, defaultCurrency: 'AUD' },
];

export const INVOICE_NUMBER_STORAGE_KEY = 'panelforge.jinky.invoiceCounter.v1';

export interface InvoiceNumberState {
  prefix: string;
  nextSequence: number;
  includeYear: boolean;
}

export const DEFAULT_INVOICE_NUMBER_STATE: InvoiceNumberState = {
  prefix: 'INV',
  nextSequence: 1,
  includeYear: true,
};

export function formatSequentialInvoiceNumber(
  prefix: string,
  sequence: number,
  options: { includeYear?: boolean; year?: number } = {},
): string {
  const cleanPrefix = prefix.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || 'INV';
  const safeSeq = Math.max(1, Math.min(999_999, Math.floor(Number.isFinite(sequence) ? sequence : 1)));
  const padded = String(safeSeq).padStart(4, '0');
  if (options.includeYear === false) return `${cleanPrefix}-${padded}`;
  const year = options.year ?? new Date().getFullYear();
  return `${cleanPrefix}-${year}-${padded}`;
}

export function loadInvoiceNumberState(): InvoiceNumberState {
  if (typeof window === 'undefined' || !window.localStorage) return { ...DEFAULT_INVOICE_NUMBER_STATE };
  try {
    const raw = window.localStorage.getItem(INVOICE_NUMBER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INVOICE_NUMBER_STATE };
    const parsed = JSON.parse(raw) as Partial<InvoiceNumberState>;
    const prefix = typeof parsed.prefix === 'string' && parsed.prefix.trim()
      ? parsed.prefix.trim().replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24) || 'INV'
      : 'INV';
    const nextSequence = typeof parsed.nextSequence === 'number' && Number.isFinite(parsed.nextSequence) && parsed.nextSequence >= 1
      ? Math.min(999_999, Math.floor(parsed.nextSequence))
      : 1;
    return {
      prefix,
      nextSequence,
      includeYear: parsed.includeYear !== false,
    };
  } catch {
    return { ...DEFAULT_INVOICE_NUMBER_STATE };
  }
}

export function saveInvoiceNumberState(state: InvoiceNumberState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(INVOICE_NUMBER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export interface DocxInvoiceInput {
  invoiceNumber: string;
  issueDate: string;
  dueDate?: string;
  seller: string;
  customer: string;
  sellerAddress?: string;
  sellerTaxId?: string;
  sellerRegistration?: string;
  customerAddress?: string;
  customerTaxId?: string;
  purchaseOrder?: string;
  description?: string;
  quantity?: number;
  unitPrice?: number;
  lineItems?: DocxInvoiceLineItem[];
  taxRatePercent?: number;
  taxLabel?: string;
  taxJurisdiction?: string;
  reverseCharge?: boolean;
  template?: InvoiceTemplateId;
  paymentDetails?: string;
  currency?: string;
  notes?: string;
}

const enc = new TextEncoder();
const XML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .replace(/[&<>"']/g, character => XML_ENTITIES[character]);

function crc32(a: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of a) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function zip(files: Array<[string, string]>): Uint8Array {
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const [filename, text] of files) {
    const n = enc.encode(filename);
    const d = enc.encode(text);
    const crc = crc32(d);
    const h = new Uint8Array(30 + n.length);
    const v = new DataView(h.buffer);
    v.setUint32(0, 0x04034b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 0x800, true);
    v.setUint32(14, crc, true);
    v.setUint32(18, d.length, true);
    v.setUint32(22, d.length, true);
    v.setUint16(26, n.length, true);
    h.set(n, 30);
    locals.push(h, d);

    const z = new Uint8Array(46 + n.length);
    const q = new DataView(z.buffer);
    q.setUint32(0, 0x02014b50, true);
    q.setUint16(4, 20, true);
    q.setUint16(6, 20, true);
    q.setUint16(8, 0x800, true);
    q.setUint32(16, crc, true);
    q.setUint32(20, d.length, true);
    q.setUint32(24, d.length, true);
    q.setUint16(28, n.length, true);
    q.setUint32(42, offset, true);
    z.set(n, 46);
    centrals.push(z);
    offset += h.length + d.length;
  }
  const size = centrals.reduce((s, a) => s + a.length, 0);
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, files.length, true);
  v.setUint16(10, files.length, true);
  v.setUint32(12, size, true);
  v.setUint32(16, offset, true);
  const parts = [...locals, ...centrals, end];
  const out = new Uint8Array(parts.reduce((s, a) => s + a.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

const p = (text: string, style?: string) =>
  '<w:p>' +
  (style ? '<w:pPr><w:pStyle w:val="' + style + '"/></w:pPr>' : '') +
  '<w:r><w:t xml:space="preserve">' +
  esc(text) +
  '</w:t></w:r></w:p>';

const pBold = (text: string, colorHex?: string) =>
  '<w:p><w:r><w:rPr><w:b/>' +
  (colorHex ? '<w:color w:val="' + colorHex + '"/>' : '') +
  '</w:rPr><w:t xml:space="preserve">' +
  esc(text) +
  '</w:t></w:r></w:p>';

const pMultiline = (text: string, style?: string) =>
  text
    .split(/\r?\n/)
    .map(line => p(line, style))
    .join('');

function makeDocx(body: string, stylesOverride?: string): Uint8Array {
  const doc =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
    body +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440"/></w:sectPr>' +
    '</w:body></w:document>';
  const styles =
    stylesOverride ??
    '<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Aptos" w:hAnsi="Aptos"/><w:sz w:val="22"/></w:rPr></w:rPrDefault>' +
      '<w:pPrDefault><w:pPr><w:spacing w:after="100"/></w:pPr></w:pPrDefault></w:docDefaults>' +
      '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="36"/><w:color w:val="1F2937"/></w:rPr><w:pPr><w:spacing w:after="180"/></w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="26"/><w:color w:val="111827"/></w:rPr><w:pPr><w:spacing w:before="120" w:after="140"/></w:pPr></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Muted"><w:name w:val="Muted"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="18"/><w:color w:val="4B5563"/></w:rPr></w:style>' +
      '</w:styles>';
  return zip([
    [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>',
    ],
    [
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    ],
    [
      'word/_rels/document.xml.rels',
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    ],
    ['word/styles.xml', styles],
    ['word/document.xml', doc],
  ]);
}

function buildStylesForTemplate(template: InvoiceTemplateId): string {
  const accent = template === 'modern' ? '1D4ED8' : template === 'minimal' ? '18181B' : '1F2937';
  const font = template === 'classic' ? 'Georgia' : template === 'minimal' ? 'Calibri' : 'Aptos';
  return (
    '<?xml version="1.0" encoding="UTF-8"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    `<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}"/><w:sz w:val="20"/></w:rPr></w:rPrDefault>` +
    '<w:pPrDefault><w:pPr><w:spacing w:after="90"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>' +
    `<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="38"/><w:color w:val="${accent}"/></w:rPr><w:pPr><w:spacing w:after="160"/></w:pPr></w:style>` +
    `<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:basedOn w:val="Normal"/><w:rPr><w:b/><w:sz w:val="26"/><w:color w:val="${accent}"/></w:rPr><w:pPr><w:spacing w:before="120" w:after="120"/></w:pPr></w:style>` +
    '<w:style w:type="paragraph" w:styleId="Muted"><w:name w:val="Muted"/><w:basedOn w:val="Normal"/><w:rPr><w:sz w:val="18"/><w:color w:val="4B5563"/></w:rPr></w:style>' +
    '</w:styles>'
  );
}

export function createEditableDocx(title: string, body: string): Uint8Array {
  if (!title.trim() || title.length > 180) throw new Error('Document title must be between 1 and 180 characters.');
  if (!body.trim() || body.length > 100000) throw new Error('Document body must be between 1 and 100,000 characters.');
  return makeDocx(p(title, 'Title') + body.split(/\r?\n/).map(line => p(line)).join(''));
}

function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function createInvoiceDocx(input: DocxInvoiceInput): Uint8Array {
  if (!input.invoiceNumber.trim() || !input.issueDate.trim() || !input.seller.trim() || !input.customer.trim()) {
    throw new Error('Invoice number, date, seller and customer are required.');
  }
  if (input.invoiceNumber.length > 80 || input.seller.length > 180 || input.customer.length > 180) {
    throw new Error('Invoice number must be at most 80 characters and seller/customer names at most 180 characters.');
  }
  if (!isValidIsoDate(input.issueDate)) {
    throw new Error('Invoice issue date must be a real date in YYYY-MM-DD format.');
  }
  if (input.dueDate !== undefined && input.dueDate !== '' && (!isValidIsoDate(input.dueDate) || input.dueDate < input.issueDate)) {
    throw new Error('Invoice due date must be a real date on or after the issue date.');
  }
  if ((input.paymentDetails?.length ?? 0) > 1000 || (input.notes?.length ?? 0) > 2000) {
    throw new Error('Payment details are limited to 1,000 characters and notes to 2,000 characters.');
  }
  if ((input.sellerAddress?.length ?? 0) > 400 || (input.customerAddress?.length ?? 0) > 400) {
    throw new Error('Seller and customer addresses must be at most 400 characters.');
  }
  if ((input.sellerTaxId?.length ?? 0) > 80 || (input.customerTaxId?.length ?? 0) > 80 || (input.sellerRegistration?.length ?? 0) > 80 || (input.purchaseOrder?.length ?? 0) > 80) {
    throw new Error('Tax ID, company registration and PO reference fields must be at most 80 characters.');
  }
  const template: InvoiceTemplateId = input.template ?? 'classic';
  if (!['classic', 'modern', 'minimal'].includes(template)) {
    throw new Error('Invoice template must be one of classic, modern or minimal.');
  }
  const items = input.lineItems ?? (input.description?.trim() ? [{ description: input.description, quantity: input.quantity ?? 1, unitPrice: input.unitPrice ?? 0 }] : []);
  if (!items.length || items.length > 40) throw new Error('Add between 1 and 40 invoice line items.');
  for (const item of items) {
    if (!item.description.trim() || item.description.length > 300) {
      throw new Error('Each line item needs a description of at most 300 characters.');
    }
    if (!Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.unitPrice) || item.unitPrice < 0) {
      throw new Error('Invoice quantities must be positive and unit prices cannot be negative.');
    }
  }
  const taxRate = input.taxRatePercent ?? 0;
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
    throw new Error('Tax rate must be between 0 and 100 percent.');
  }
  const taxLabel = (input.taxLabel?.trim() || 'Tax').slice(0, 32);
  const currency = input.currency || 'GBP';
  if (!['GBP', 'USD', 'EUR', 'AUD', 'CAD'].includes(currency)) {
    throw new Error('Currency must be one of GBP, USD, EUR, AUD or CAD.');
  }
  const money = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency }).format(n);
  const round = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
  const amounts = items.map(item => round(item.quantity * item.unitPrice));
  const subtotal = round(amounts.reduce((sum, n) => sum + n, 0));
  const tax = round((subtotal * taxRate) / 100);
  const total = round(subtotal + tax);
  if (![...amounts, subtotal, tax, total].every(Number.isFinite)) {
    throw new Error('Invoice total is outside the supported numeric range.');
  }

  const headerBg = template === 'modern' ? '1E3A8A' : template === 'classic' ? '1F2937' : 'F4F4F5';
  const headerText = template === 'minimal' ? '18181B' : 'FFFFFF';
  const borderColor = template === 'modern' ? 'CBD5E1' : template === 'minimal' ? 'E4E4E7' : 'B8C2CC';
  const tableBorders =
    template === 'minimal'
      ? '<w:tblBorders><w:top w:val="none"/><w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/><w:bottom w:val="single" w:sz="6" w:color="18181B"/><w:insideH w:val="single" w:sz="4" w:color="' +
        borderColor +
        '"/></w:tblBorders>'
      : '<w:tblBorders>' +
        ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
          .map(e => `<w:${e} w:val="single" w:sz="4" w:color="${borderColor}"/>`)
          .join('') +
        '</w:tblBorders>';

  const cell = (s: string, w: number, opts?: { shade?: string; color?: string; bold?: boolean }) =>
    `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>` +
    (opts?.shade ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.shade}"/>` : '') +
    '</w:tcPr>' +
    (opts?.bold ? pBold(s, opts.color) : p(s)) +
    '</w:tc>';

  const tr = (cells: string[], header?: boolean) =>
    '<w:tr>' +
    cells
      .map((s, i) =>
        cell(
          s,
          [4400, 1100, 1700, 1826][i],
          header ? { shade: headerBg, color: headerText, bold: true } : undefined,
        ),
      )
      .join('') +
    '</w:tr>';

  const table =
    `<w:tbl><w:tblPr>${tableBorders}</w:tblPr>` +
    tr(['Description', 'Qty', 'Unit price', 'Amount'], true) +
    items.map((item, i) => tr([item.description, String(item.quantity), money(item.unitPrice), money(amounts[i])])).join('') +
    '</w:tbl>';

  const sellerLines = [
    pBold('From: ' + input.seller),
    ...(input.sellerAddress?.trim() ? [pMultiline(input.sellerAddress.trim(), 'Muted')] : []),
    ...(input.sellerRegistration?.trim() ? [p('Company Reg No: ' + input.sellerRegistration.trim(), 'Muted')] : []),
    ...(input.sellerTaxId?.trim() ? [p(`${taxLabel} / Tax ID: ${input.sellerTaxId.trim()}`, 'Muted')] : []),
  ];
  const customerLines = [
    pBold('Bill to: ' + input.customer),
    ...(input.customerAddress?.trim() ? [pMultiline(input.customerAddress.trim(), 'Muted')] : []),
    ...(input.customerTaxId?.trim() ? [p(`Customer ${taxLabel} / Tax ID: ${input.customerTaxId.trim()}`, 'Muted')] : []),
  ];
  const partyTable =
    '<w:tbl><w:tblPr><w:tblBorders>' +
    ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(e => `<w:${e} w:val="none"/>`).join('') +
    '</w:tblBorders></w:tblPr><w:tr>' +
    `<w:tc><w:tcPr><w:tcW w:w="4513" w:type="dxa"/></w:tcPr>${sellerLines.join('')}</w:tc>` +
    `<w:tc><w:tcPr><w:tcW w:w="4513" w:type="dxa"/></w:tcPr>${customerLines.join('')}</w:tc>` +
    '</w:tr></w:tbl>';

  const titleBanner =
    template === 'modern'
      ? `<w:tbl><w:tblPr><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(e => `<w:${e} w:val="none"/>`).join('')}</w:tblBorders></w:tblPr><w:tr><w:tc><w:tcPr><w:tcW w:w="9026" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="1E3A8A"/></w:tcPr>${pBold('INVOICE — ' + input.invoiceNumber, 'FFFFFF')}</w:tc></w:tr></w:tbl>`
      : p(input.taxJurisdiction?.trim() ? `TAX INVOICE` : 'INVOICE', 'Title');

  const metaLines = [
    p('Invoice number: ' + input.invoiceNumber),
    p('Issue date: ' + input.issueDate),
    ...(input.dueDate ? [p('Due date: ' + input.dueDate)] : []),
    ...(input.purchaseOrder?.trim() ? [p('PO / Reference: ' + input.purchaseOrder.trim())] : []),
    ...(input.taxJurisdiction?.trim() ? [p('Tax jurisdiction: ' + input.taxJurisdiction.trim(), 'Muted')] : []),
  ];

  const body = [
    titleBanner,
    ...metaLines,
    p(''),
    partyTable,
    p(''),
    table,
    p(''),
    p('Subtotal: ' + money(subtotal)),
    ...(taxRate > 0 || input.reverseCharge
      ? [p(`${taxLabel} (${taxRate}%): ${money(tax)}`)]
      : []),
    p('Total due: ' + money(total), 'Subtitle'),
    ...(input.reverseCharge
      ? [p('Reverse charge: Customer is liable to account for applicable VAT/tax under cross-border B2B rules.', 'Muted')]
      : []),
    ...(input.paymentDetails?.trim() ? [p('Payment details: ' + input.paymentDetails.trim())] : []),
    ...(input.notes?.trim() ? [p('Notes: ' + input.notes.trim())] : []),
  ].join('');

  return makeDocx(body, buildStylesForTemplate(template));
}
