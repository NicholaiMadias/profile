import assert from 'node:assert/strict';
import test from 'node:test';
import { renderPdfPage } from '../nexus-public/extension/pdf-reader.js';

function fixture({ fail = false } = {}) {
  const calls = [];
  const canvas = { getContext: () => 'context' };
  const pdfjs = { getDocument: ({ data }) => {
    calls.push(['bytes', data]);
    return { promise: Promise.resolve({ numPages: 3, getPage: async number => {
      calls.push(['page', number]);
      return { getViewport: ({ scale }) => ({ width: 1000 * scale, height: 2000 * scale }),
        render: ({ canvas: actual, viewport }) => {
          assert.equal(actual, canvas);
          calls.push(['render', viewport]);
          return { promise: fail ? Promise.reject(new Error('render failed')) : Promise.resolve() };
        } };
    } }), destroy: async () => calls.push(['destroy']) };
  } };
  return { calls, canvas, pdfjs };
}

test('render preview selects requested page, bounds canvas and releases document', async () => {
  const { calls, canvas, pdfjs } = fixture();
  const bytes = new Uint8Array([1, 2, 3]);
  const result = await renderPdfPage(pdfjs, bytes, 2, canvas);
  assert.deepEqual(result, { width: 700, height: 1400, pageCount: 3 });
  assert.equal(canvas.width, 700);
  assert.equal(canvas.height, 1400);
  assert.notEqual(calls[0][1], bytes);
  assert.deepEqual(calls[1], ['page', 2]);
  assert.deepEqual(calls.at(-1), ['destroy']);
});
test('render preview rejects invalid page and releases document on rendering failure', async () => {
  const { calls, canvas, pdfjs } = fixture({ fail: true });
  await assert.rejects(renderPdfPage(pdfjs, new Uint8Array(), 4, canvas), /page in this document/);
  assert.deepEqual(calls.at(-1), ['destroy']);
  await assert.rejects(renderPdfPage(pdfjs, new Uint8Array(), 1, canvas), /render failed/);
  assert.deepEqual(calls.at(-1), ['destroy']);
});
