import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import * as PDFLib from 'pdf-lib';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  extractPdfDocument, matchFieldsToForm, isSubmitLike, SCANNED_PDF_MESSAGE, looksLikePdfUrl,
} from '../nexus-public/extension/pdf-extract.js';
import { buildSamplePdf } from '../nexus-public/extension/pdf-samples.js';
import { fillApprovedFields } from '../nexus-public/extension/pdf-reader.js';

async function extractKind(kind) {
  const bytes = await buildSamplePdf(PDFLib, kind);
  return extractPdfDocument(pdfjs, bytes);
}

test('extracts names, addresses and income from a sample form PDF', async () => {
  const result = await extractKind('form');
  assert.equal(result.scanned, false);
  assert.match(result.markdown, /Jordan Hale/);
  assert.match(result.markdown, /418 Palm Avenue/);
  const fields = Object.fromEntries(result.fields.map(field => [field.key, field.value]));
  assert.equal(fields['Full Name'], 'Jordan Hale');
  assert.match(fields.Address, /Clearwater/);
});

test('extracts invoice number, amount and a line-item table', async () => {
  const result = await extractKind('invoice');
  assert.equal(result.scanned, false);
  const fields = Object.fromEntries(result.fields.map(field => [field.key, field.value]));
  assert.equal(fields['Invoice Number'], 'INV-1042');
  assert.equal(fields['Amount Due'], '$1,250.00');
  assert.ok(result.tables.length >= 1, 'invoice line items should form a table');
  const tableText = JSON.stringify(result.tables);
  assert.match(tableText, /Lobby cleaning/);
  assert.match(tableText, /Filter replacement/);
});

test('extracts lease parties, rent and term', async () => {
  const result = await extractKind('lease');
  assert.equal(result.scanned, false);
  const fields = Object.fromEntries(result.fields.map(field => [field.key, field.value]));
  assert.equal(fields['Tenant Name'], 'Priya Shah');
  assert.equal(fields['Lease Term'], '12 months');
  assert.equal(fields['Monthly Rent'], '$1,675.00');
  assert.match(result.markdown, /22 Grove Court/);
});

test('says text could not be extracted from a scanned image-only PDF', async () => {
  const result = await extractKind('scanned');
  assert.equal(result.scanned, true);
  assert.equal(result.markdown, SCANNED_PDF_MESSAGE);
  assert.deepEqual(result.fields, []);
});

test('matches extracted PDF fields onto a web form without proposing a submit control', () => {
  const proposals = matchFieldsToForm(
    [
      { key: 'Full Name', value: 'Jordan Hale' },
      { key: 'Address', value: '418 Palm Avenue' },
      { key: 'Invoice Number', value: 'INV-1042' },
    ],
    [
      { index: 0, label: 'Full name', type: 'text', tag: 'input' },
      { index: 1, label: 'Street address', type: 'text', tag: 'input' },
      { index: 2, label: 'Submit application', type: 'submit', tag: 'button' },
      { index: 3, label: 'Password', type: 'password', tag: 'input' },
    ],
  );
  assert.deepEqual(proposals.map(item => item.value), ['Jordan Hale', '418 Palm Avenue']);
  assert.equal(isSubmitLike({ type: 'submit', tag: 'button', label: 'Submit' }), true);
});

test('approved fill writes values and never reports a submit', () => {
  const filled = [];
  const input = {
    tagName: 'INPUT', type: 'text', name: 'fullName', id: 'fullName', autocomplete: '',
    labels: [{ innerText: 'Full name' }], placeholder: '', value: '',
    disabled: false, readOnly: false,
    getClientRects: () => [1],
    getAttribute: () => null,
    dispatchEvent() { filled.push(this.value); },
  };
  const submit = {
    tagName: 'INPUT', type: 'submit', name: '', id: '', autocomplete: '',
    labels: [], placeholder: '', value: 'Submit',
    disabled: false, readOnly: false,
    getClientRects: () => [1],
    getAttribute: () => null,
    dispatchEvent() { throw new Error('submit must not be clicked'); },
  };
  globalThis.document = {
    querySelectorAll: () => [input, submit],
  };
  globalThis.getComputedStyle = () => ({ visibility: 'visible', display: 'block' });
  globalThis.HTMLInputElement = { prototype: {} };
  Object.defineProperty(globalThis.HTMLInputElement.prototype, 'value', {
    configurable: true,
    set(value) { input.value = value; },
    get() { return input.value; },
  });
  const result = fillApprovedFields([{ index: 0, label: 'Full name', value: 'Jordan Hale' }]);
  assert.deepEqual(result, { filled: ['Full name'], submitted: false });
  assert.equal(input.value, 'Jordan Hale');
});

test('PDF URLs are recognised and the panel never offers automatic submit', () => {
  assert.equal(looksLikePdfUrl('https://example.test/lease.pdf'), true);
  assert.equal(looksLikePdfUrl('https://example.test/form'), false);
  const panel = readFileSync(new URL('../nexus-public/extension/panel.html', import.meta.url), 'utf8');
  assert.match(panel, /Fill approved fields/);
  assert.match(panel, /never submitted automatically/);
  const manifest = JSON.parse(readFileSync(new URL('../nexus-public/extension/manifest.json', import.meta.url), 'utf8'));
  assert.equal(manifest.version, '1.3.0');
  assert.match(manifest.description, /PDF reading/);
});

test('sample PDFs are real PDF documents', async () => {
  const bytes = await buildSamplePdf(PDFLib, 'invoice');
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 1);
});
