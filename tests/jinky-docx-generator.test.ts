import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INVOICE_TAX_PRESETS,
  createEditableDocx,
  createInvoiceDocx,
  formatSequentialInvoiceNumber,
} from '../src/utils/jinkyDocxGenerator.ts';

function readStoredZip(bytes: Uint8Array): Map<string, string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder();
  const entries = new Map<string, string>();
  let offset = 0;
  while (offset + 4 <= bytes.byteLength && view.getUint32(offset, true) === 0x04034b50) {
    const method = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const extraLength = view.getUint16(offset + 28, true);
    assert.equal(method, 0, 'generator uses ZIP stored entries');
    const nameStart = offset + 30;
    const name = decoder.decode(bytes.subarray(nameStart, nameStart + nameLength));
    const dataStart = nameStart + nameLength + extraLength;
    entries.set(name, decoder.decode(bytes.subarray(dataStart, dataStart + compressedSize)));
    offset = dataStart + compressedSize;
  }
  assert.ok(offset < bytes.byteLength, 'central directory and end record follow local entries');
  assert.equal(view.getUint32(offset, true), 0x02014b50);
  return entries;
}

test('editable document generator produces a complete Office Open XML package', () => {
  const entries = readStoredZip(createEditableDocx('Project plan', 'Overview\nMilestones & delivery'));
  assert.ok(entries.has('[Content_Types].xml'));
  assert.ok(entries.has('_rels/.rels'));
  assert.ok(entries.has('word/document.xml'));
  assert.ok(entries.has('word/styles.xml'));
  assert.ok(entries.has('word/_rels/document.xml.rels'));
  assert.match(entries.get('word/document.xml')!, /Project plan/);
  assert.match(entries.get('word/document.xml')!, /Milestones &amp; delivery/);
  assert.match(entries.get('word/document.xml')!, /w:pStyle w:val="Title"/);
  const controlSafe = readStoredZip(createEditableDocx('Safe title', 'A\u0000B')).get('word/document.xml')!;
  assert.match(controlSafe, /AB/);
  assert.doesNotMatch(controlSafe, /\u0000/);
});

test('invoice generator creates editable invoice fields and calculates line totals', () => {
  const entries = readStoredZip(createInvoiceDocx({
    invoiceNumber: 'INV-42', issueDate: '2026-12-31', dueDate: '2027-01-14',
    seller: 'Example Studio', customer: 'Acme Ltd', description: 'Design work',
    quantity: 3, unitPrice: 125, currency: 'GBP', notes: 'Payment due within 14 days',
  }));
  const xml = entries.get('word/document.xml')!;
  assert.match(xml, /INVOICE/);
  assert.match(xml, /INV-42/);
  assert.match(xml, /2027-01-14/);
  assert.match(xml, /Example Studio/);
  assert.match(xml, /Acme Ltd/);
  assert.match(xml, /Design work/);
  assert.match(xml, /£125\.00/);
  assert.match(xml, /£375\.00/);
  assert.match(xml, /Payment due within 14 days/);
});

test('DOCX generators reject incomplete content, invalid quantities and overflow', () => {
  assert.throws(() => createEditableDocx(' ', 'body'), /title/);
  assert.throws(() => createEditableDocx('Title', ' '), /body/);
  assert.throws(() => createInvoiceDocx({
    invoiceNumber: 'INV', issueDate: '2026-12-31', seller: 'Seller', customer: 'Buyer',
    description: 'Work', quantity: 0, unitPrice: 10,
  }), /quantities/);
  assert.throws(() => createInvoiceDocx({
    invoiceNumber: 'INV', issueDate: '2026-12-31', seller: 'Seller', customer: 'Buyer',
    description: 'Work', quantity: Number.MAX_VALUE, unitPrice: Number.MAX_VALUE,
  }), /numeric range/);
});


test('document XML strips control characters that are invalid in XML 1.0', () => {
  const entries = readStoredZip(createEditableDocx('Safe title', 'A\u0000B'));
  const xml = entries.get('word/document.xml')!;
  assert.match(xml, /AB/);
  assert.doesNotMatch(xml, /\u0000/);
});

test('invoice generator supports multiple lines, rounded tax and payment details', () => {
  const xml = readStoredZip(createInvoiceDocx({
    invoiceNumber: 'INV-MULTI', issueDate: '2026-12-31', seller: 'Studio', customer: 'Client',
    lineItems: [
      { description: 'Design', quantity: 2, unitPrice: 50 },
      { description: 'Hosting', quantity: 1, unitPrice: 20 },
    ],
    taxRatePercent: 20, paymentDetails: 'Bank transfer · Account 123',
    currency: 'GBP',
  })).get('word/document.xml')!;
  assert.match(xml, /Design/);
  assert.match(xml, /Hosting/);
  assert.match(xml, /Subtotal: £120\.00/);
  assert.match(xml, /Tax \(20%\): £24\.00/);
  assert.match(xml, /Total due: £144\.00/);
  assert.match(xml, /Payment details: Bank transfer/);
});

test('invoice generator rejects invalid tax rates and excessive line counts', () => {
  const base = { invoiceNumber: 'INV', issueDate: '2026-12-31', seller: 'Seller', customer: 'Buyer', lineItems: [{ description: 'Work', quantity: 1, unitPrice: 10 }] };
  assert.throws(() => createInvoiceDocx({ ...base, taxRatePercent: 101 }), /Tax rate/);
  assert.throws(() => createInvoiceDocx({ ...base, lineItems: Array.from({ length: 41 }, () => ({ description: 'Work', quantity: 1, unitPrice: 1 })) }), /40/);
  assert.throws(() => createInvoiceDocx({ ...base, lineItems: [{ description: 'Work', quantity: 1, unitPrice: Number.MAX_VALUE }] }), /numeric range/);
});


test('invoice generator validates real ISO dates and due-date ordering', () => {
  const base = { invoiceNumber: 'INV-DATE', issueDate: '2026-12-31', seller: 'Seller', customer: 'Buyer', description: 'Work', quantity: 1, unitPrice: 10 };
  assert.doesNotThrow(() => createInvoiceDocx({ ...base, dueDate: '2027-01-01' }));
  assert.throws(() => createInvoiceDocx({ ...base, issueDate: '2026-02-30' }), /real date/);
  assert.throws(() => createInvoiceDocx({ ...base, issueDate: '31/12/2026' }), /YYYY-MM-DD/);
  assert.throws(() => createInvoiceDocx({ ...base, dueDate: '2026-12-30' }), /on or after/);
  assert.throws(() => createInvoiceDocx({ ...base, dueDate: '2027-02-30' }), /real date/);
});

test('invoice generator enforces bounded metadata and notes fields', () => {
  const base = { invoiceNumber: 'INV', issueDate: '2026-12-31', seller: 'Seller', customer: 'Buyer', description: 'Work', quantity: 1, unitPrice: 10 };
  assert.throws(() => createInvoiceDocx({ ...base, invoiceNumber: 'I'.repeat(81) }), /80 characters/);
  assert.throws(() => createInvoiceDocx({ ...base, seller: 'S'.repeat(181) }), /180 characters/);
  assert.throws(() => createInvoiceDocx({ ...base, notes: 'N'.repeat(2001) }), /2,000 characters/);
  assert.throws(() => createInvoiceDocx({ ...base, paymentDetails: 'P'.repeat(1001) }), /1,000 characters/);
});


test('invoice generator accepts real ISO dates and rejects unsupported currencies', () => {
  const base = { invoiceNumber: 'INV-VALID', issueDate: '2026-12-31', seller: 'Seller', customer: 'Buyer', description: 'Work', quantity: 1, unitPrice: 10 };
  assert.doesNotThrow(() => createInvoiceDocx(base));
  assert.doesNotThrow(() => createInvoiceDocx({ ...base, currency: 'EUR' }));
  assert.throws(() => createInvoiceDocx({ ...base, currency: 'XXX' }), /Currency must be one of/);
});

test('invoice generator supports legal details, tax labels, reverse charge and templates', () => {
  const xml = readStoredZip(createInvoiceDocx({
    invoiceNumber: formatSequentialInvoiceNumber('PF', 7, { year: 2026 }),
    issueDate: '2026-12-31',
    seller: 'PanelForge Ltd',
    sellerAddress: '10 High Street\nLondon EC1A 1AA',
    sellerRegistration: '12345678',
    sellerTaxId: 'GB123456789',
    customer: 'Euro Client GmbH',
    customerAddress: 'Unter den Linden 1\nBerlin',
    customerTaxId: 'DE987654321',
    purchaseOrder: 'PO-2026-99',
    lineItems: [{ description: 'Consulting', quantity: 1, unitPrice: 500 }],
    taxRatePercent: 0,
    taxLabel: 'VAT',
    taxJurisdiction: 'Cross-border B2B',
    reverseCharge: true,
    template: 'modern',
    currency: 'EUR',
  })).get('word/document.xml')!;
  assert.match(xml, /PF-2026-0007/);
  assert.match(xml, /TAX INVOICE|INVOICE — PF-2026-0007/);
  assert.match(xml, /Company Reg No: 12345678/);
  assert.match(xml, /VAT \/ Tax ID: GB123456789/);
  assert.match(xml, /DE987654321/);
  assert.match(xml, /PO-2026-99/);
  assert.match(xml, /Reverse charge/);
  assert.ok(INVOICE_TAX_PRESETS.some(p => p.id === 'uk-vat-20' && p.ratePercent === 20));
  assert.equal(formatSequentialInvoiceNumber('INV', 42, { includeYear: false }), 'INV-0042');
  for (const template of ['classic', 'modern', 'minimal'] as const) {
    const pkg = readStoredZip(createInvoiceDocx({
      invoiceNumber: 'INV-TPL', issueDate: '2026-12-31', seller: 'S', customer: 'C',
      description: 'Item', quantity: 1, unitPrice: 10, template,
    }));
    assert.ok(pkg.has('word/styles.xml'));
    assert.ok(pkg.has('word/document.xml'));
  }
});
