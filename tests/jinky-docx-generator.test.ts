import test from 'node:test';
import assert from 'node:assert/strict';
import { createEditableDocx, createInvoiceDocx } from '../src/utils/jinkyDocxGenerator.ts';
import { extractOfficeText } from '../src/utils/jinkyOfficeExtraction.ts';

function asDocx(bytes: Uint8Array): File {
  return {
    name: 'generated.docx',
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.slice().buffer as ArrayBuffer,
  } as unknown as File;
}

test('editable document generator produces a readable DOCX package', async () => {
  const bytes = createEditableDocx('Project plan', 'Overview\nMilestones & delivery');
  assert.equal(new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0, true), 0x04034b50);
  const extracted = await extractOfficeText(asDocx(bytes), 10000);
  assert.match(extracted, /Project plan/);
  assert.match(extracted, /Milestones & delivery/);
});

test('invoice generator creates editable invoice fields and calculates line totals', async () => {
  const bytes = createInvoiceDocx({
    invoiceNumber: 'INV-42', issueDate: '2026-12-31', seller: 'Example Studio',
    customer: 'Acme Ltd', description: 'Design work', quantity: 3, unitPrice: 125,
    currency: 'GBP', notes: 'Payment due within 14 days',
  });
  const extracted = await extractOfficeText(asDocx(bytes), 10000);
  assert.match(extracted, /INVOICE/);
  assert.match(extracted, /INV-42/);
  assert.match(extracted, /Example Studio/);
  assert.match(extracted, /Acme Ltd/);
  assert.match(extracted, /Design work/);
  assert.match(extracted, /£125\.00/);
  assert.match(extracted, /£375\.00/);
  assert.match(extracted, /Payment due within 14 days/);
});

test('DOCX generators reject incomplete content and invalid invoice quantities', () => {
  assert.throws(() => createEditableDocx(' ', 'body'), /title/);
  assert.throws(() => createEditableDocx('Title', ' '), /body/);
  assert.throws(() => createInvoiceDocx({
    invoiceNumber: 'INV', issueDate: 'today', seller: 'Seller', customer: 'Buyer',
    description: 'Work', quantity: 0, unitPrice: 10,
  }), /quantity/);
  assert.throws(() => createInvoiceDocx({
    invoiceNumber: 'INV', issueDate: 'today', seller: 'Seller', customer: 'Buyer',
    description: 'Work', quantity: Number.MAX_VALUE, unitPrice: Number.MAX_VALUE,
  }), /numeric range/);
});
