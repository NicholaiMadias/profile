import { loadPdfJs, renderPdfPage } from './pdf-reader.js';
import { placementOnPage, parsePageList, signingDate } from './signature-layout.js';

const $ = id => document.getElementById(id);
const drawing = $('drawing');
const preview = $('signature-preview');
const drawContext = drawing.getContext('2d');
const previewContext = preview.getContext('2d');
const SAVED_KEY = 'nexusSignature.saved';
const SIGNATURE_HEIGHT = 160;
const LINE_HEIGHT = 40;
let hasDrawing = false;
let drawingActive = false;
let pdf = null;
let loadedFile = null;
let savedImage = null;
let previewGeneration = 0;
let previewSize = null;

const storage = globalThis.chrome?.storage?.local;

function extraLines() {
  const lines = [];
  if ($('add-name').checked && $('printed-name').value.trim()) lines.push($('printed-name').value.trim());
  if ($('add-date').checked) lines.push(`Date: ${signingDate()}`);
  return lines;
}

function hasSignature() {
  const style = $('style').value;
  if (style === 'draw') return hasDrawing;
  if (style === 'saved') return Boolean(savedImage);
  return Boolean($('typed-name').value.trim());
}

function updatePreview() {
  const lines = extraLines();
  preview.height = SIGNATURE_HEIGHT + lines.length * LINE_HEIGHT;
  previewContext.clearRect(0, 0, preview.width, preview.height);
  const style = $('style').value;
  if (style === 'draw') {
    previewContext.drawImage(drawing, 0, 0);
  } else if (style === 'saved') {
    if (savedImage) previewContext.drawImage(savedImage, 0, 0, preview.width, SIGNATURE_HEIGHT);
  } else {
    const fonts = { script: '"Brush Script MT", cursive', handwritten: '"Comic Sans MS", cursive', serif: 'Georgia, serif' };
    previewContext.fillStyle = '#141414';
    previewContext.font = `64px ${fonts[style]}`;
    previewContext.textBaseline = 'middle';
    previewContext.fillText($('typed-name').value.trim(), 15, 80, 570);
  }
  previewContext.fillStyle = '#141414';
  previewContext.font = '26px Helvetica, Arial, sans-serif';
  previewContext.textBaseline = 'middle';
  lines.forEach((line, index) => previewContext.fillText(line, 15, SIGNATURE_HEIGHT + LINE_HEIGHT * index + LINE_HEIGHT / 2, 570));
  updateGuide();
}

function pointerPosition(event) {
  const box = drawing.getBoundingClientRect();
  return { x: (event.clientX - box.left) * drawing.width / box.width, y: (event.clientY - box.top) * drawing.height / box.height };
}
drawing.addEventListener('pointerdown', event => {
  drawingActive = true;
  drawing.setPointerCapture(event.pointerId);
  const point = pointerPosition(event);
  drawContext.beginPath();
  drawContext.moveTo(point.x, point.y);
  drawContext.lineTo(point.x + 0.1, point.y);
  drawContext.lineWidth = 3;
  drawContext.lineCap = 'round';
  drawContext.strokeStyle = '#141414';
  drawContext.stroke();
  hasDrawing = true;
  updatePreview();
});
drawing.addEventListener('pointermove', event => {
  if (!drawingActive) return;
  const point = pointerPosition(event);
  drawContext.lineTo(point.x, point.y);
  drawContext.stroke();
  updatePreview();
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) drawing.addEventListener(name, () => { drawingActive = false; });
$('clear-drawing').addEventListener('click', () => { drawContext.clearRect(0, 0, drawing.width, drawing.height); hasDrawing = false; updatePreview(); });
$('style').addEventListener('change', () => {
  const style = $('style').value;
  $('draw-controls').hidden = style !== 'draw';
  $('typed-controls').hidden = style === 'draw' || style === 'saved';
  updatePreview();
});
$('typed-name').addEventListener('input', updatePreview);
$('add-name').addEventListener('change', () => { $('printed-name-field').hidden = !$('add-name').checked; updatePreview(); });
$('printed-name').addEventListener('input', updatePreview);
$('add-date').addEventListener('change', updatePreview);

// ---- Saved signature (this device only, opt-in) --------------------------

function signatureOnlyDataUrl() {
  const canvas = document.createElement('canvas');
  canvas.width = preview.width;
  canvas.height = SIGNATURE_HEIGHT;
  canvas.getContext('2d').drawImage(preview, 0, 0, preview.width, SIGNATURE_HEIGHT, 0, 0, preview.width, SIGNATURE_HEIGHT);
  return canvas.toDataURL('image/png');
}

async function loadSaved() {
  if (!storage) return;
  const dataUrl = (await storage.get(SAVED_KEY))[SAVED_KEY];
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return;
  const image = new Image();
  image.src = dataUrl;
  await image.decode();
  savedImage = image;
  $('style').querySelector('option[value="saved"]').hidden = false;
  $('style').value = 'saved';
  $('style').dispatchEvent(new Event('change'));
  $('forget').hidden = false;
}

$('forget').addEventListener('click', async () => {
  await storage?.remove(SAVED_KEY);
  savedImage = null;
  $('style').querySelector('option[value="saved"]').hidden = true;
  if ($('style').value === 'saved') { $('style').value = 'draw'; $('style').dispatchEvent(new Event('change')); }
  $('forget').hidden = true;
  $('remember').checked = false;
  $('status').textContent = 'Saved signature removed from this device.';
});

// ---- PDF and placement --------------------------------------------------

$('pdf').addEventListener('change', async () => {
  pdf = null;
  loadedFile = null;
  ++previewGeneration;
  previewSize = null;
  $('document-preview').hidden = true;
  $('document-canvas').replaceChildren();
  $('preview-page').disabled = true;
  $('render-page').disabled = true;
  $('preview-status').textContent = 'Choose a PDF to enable page preview.';
  const file = $('pdf').files[0];
  if (!file) return;
  if (file.size > 25 * 1024 * 1024) { $('file-info').textContent = 'File exceeds the 25 MB limit.'; return; }
  try {
    const bytes = await file.arrayBuffer();
    const loaded = await PDFLib.PDFDocument.load(bytes);
    if ($('pdf').files[0] !== file) return;
    pdf = loaded;
    loadedFile = file;
    $('preview-page').max = pdf.getPageCount();
    $('preview-page').value = '1';
    $('preview-page').disabled = false;
    $('render-page').disabled = false;
    $('preview-status').textContent = 'Preview any page before signing.';
    $('file-info').textContent = `${pdf.getPageCount()} page(s) loaded locally.`;
  } catch {
    $('file-info').textContent = 'Unable to open this PDF. It may be invalid or encrypted.';
  }
});

// Render to a detached canvas so stale responses cannot replace a newer file.
$('render-page').addEventListener('click', async () => {
  const file = loadedFile;
  const generation = ++previewGeneration;
  const pageNumber = Number($('preview-page').value);
  if (!file) return;
  $('render-page').disabled = true;
  $('preview-page').disabled = true;
  $('document-preview').hidden = true;
  previewSize = null;
  $('preview-status').textContent = 'Rendering locally…';
  try {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-label', 'PDF page preview');
    const size = await renderPdfPage(await loadPdfJs(), await file.arrayBuffer(), pageNumber, canvas);
    if (generation !== previewGeneration || file !== loadedFile) return;
    $('document-canvas').replaceChildren(canvas);
    previewSize = size;
    $('document-preview').hidden = false;
    $('preview-status').textContent = 'Page ' + pageNumber + ' of ' + size.pageCount + '. Dashed box shows the proposed signature area.';
    updateGuide();
  } catch (error) {
    if (generation === previewGeneration) $('preview-status').textContent = error.message || 'Could not preview this PDF.';
  } finally {
    if (generation === previewGeneration && file === loadedFile) {
      $('render-page').disabled = false;
      $('preview-page').disabled = false;
    }
  }
});

function updateGuide() {
  const left = Number($('left').value), bottom = Number($('bottom').value), width = Number($('width').value);
  const guide = $('position-guide');
  guide.style.left = `${left}%`;
  guide.style.bottom = `${bottom}%`;
  guide.style.width = `${width}%`;
  guide.style.height = `${width * preview.height / preview.width * 8.5 / 11}%`;
  if (previewSize) {
    const marker = $('document-mark');
    const height = width * preview.height / preview.width * previewSize.width / previewSize.height;
    const fits = [left, bottom, width, height].every(Number.isFinite) && left >= 0 && bottom >= 0 && width > 0 && left + width <= 100 && bottom + height <= 100;
    marker.hidden = !fits;
    marker.style.left = left + '%';
    marker.style.bottom = bottom + '%';
    marker.style.width = width + '%';
    marker.style.height = height + '%';
  }
}
for (const id of ['left', 'bottom', 'width']) $(id).addEventListener('input', updateGuide);

$('signature-form').addEventListener('submit', async event => {
  event.preventDefault();
  $('save').disabled = true;
  $('pdf').disabled = true;
  try {
    if (!pdf || !loadedFile) throw new Error('Choose a valid PDF first.');
    if (!hasSignature()) throw new Error('Create a signature first.');
    updatePreview();
    const pageIndexes = parsePageList($('pages').value, pdf.getPageCount());
    const copy = await PDFLib.PDFDocument.load(await loadedFile.arrayBuffer());
    const image = await copy.embedPng(preview.toDataURL('image/png'));
    const options = { left: Number($('left').value), bottom: Number($('bottom').value), width: Number($('width').value),
      imageWidth: image.width, imageHeight: image.height };
    // Work out every placement before drawing, so a page that cannot fit leaves the file untouched.
    const placements = pageIndexes.map(index => {
      const page = copy.getPage(index);
      try {
        const placement = placementOnPage({ box: page.getCropBox(), rotation: page.getRotation().angle, ...options });
        return [page, placement];
      } catch (error) { throw new Error(`Page ${index + 1}: ${error.message}`); }
    });
    for (const [page, placement] of placements) {
      page.drawImage(image, { ...placement, rotate: PDFLib.degrees(placement.rotate) });
    }
    const bytes = await copy.save();
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${loadedFile.name.replace(/\.pdf$/i, '')}-signed.pdf`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    if ($('remember').checked && storage && $('style').value !== 'saved') {
      await storage.set({ [SAVED_KEY]: signatureOnlyDataUrl() });
      $('forget').hidden = false;
    }
    const count = placements.length;
    $('status').textContent = `Download requested with ${count} signed page${count === 1 ? '' : 's'}. Open the signed copy and verify the placement.`;
  } catch (error) {
    $('status').textContent = error.message || 'Could not create the signed PDF.';
  } finally {
    $('save').disabled = false;
    $('pdf').disabled = false;
  }
});

updatePreview();
loadSaved().catch(() => {});
