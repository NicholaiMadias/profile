import * as pdfjs from './vendor/pdf.min.mjs';

pdfjs.GlobalWorkerOptions.workerSrc = '/pdf-signer/vendor/pdf.worker.min.mjs';

export async function renderPdf(bytes, container, { scale = 1.15 } = {}) {
  container.replaceChildren();
  const pdf = await pdfjs.getDocument({ data: bytes.slice(0) }).promise;
  const pages = [];
  for (let number = 1; number <= pdf.numPages; number += 1) {
    const page = await pdf.getPage(number);
    const viewport = page.getViewport({ scale });
    const wrap = document.createElement('div');
    wrap.className = 'page-wrap';
    wrap.dataset.page = String(number - 1);
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    wrap.appendChild(canvas);
    container.appendChild(wrap);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    pages.push({ wrap, canvas, viewport, pageIndex: number - 1 });
  }
  return { pdf, pages };
}

export function pointToPercent(wrap, event) {
  const box = wrap.getBoundingClientRect();
  const left = ((event.clientX - box.left) / box.width) * 100;
  const top = ((event.clientY - box.top) / box.height) * 100;
  return {
    left: Math.max(0, Math.min(70, left)),
    bottom: Math.max(0, Math.min(90, 100 - top - 8)),
  };
}
