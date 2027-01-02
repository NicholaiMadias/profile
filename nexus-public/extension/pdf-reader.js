import {
  extractPdfDocument, looksLikePdfUrl, matchFieldsToForm,
} from './pdf-extract.js';

const PDF_WORKER = 'vendor/pdf.worker.min.mjs';
const PDF_LIB = './vendor/pdf.min.mjs';

export async function loadPdfJs() {
  const pdfjs = await import(PDF_LIB);
  if (globalThis.chrome?.runtime?.getURL) {
    pdfjs.GlobalWorkerOptions.workerSrc = chrome.runtime.getURL(PDF_WORKER);
  }
  return pdfjs;
}

// Render one bounded page using the same local PDF.js engine as extraction.
export async function renderPdfPage(pdfjs, bytes, pageNumber, canvas) {
  if (!Number.isInteger(pageNumber) || pageNumber < 1) throw new Error('Choose a valid preview page.');
  const task = pdfjs.getDocument({ data: new Uint8Array(bytes).slice() });
  try {
    const pdf = await task.promise;
    if (pageNumber > pdf.numPages) throw new Error('Choose a page in this document.');
    const page = await pdf.getPage(pageNumber);
    const base = page.getViewport({ scale: 1 });
    if (![base.width, base.height].every(value => Number.isFinite(value) && value > 0)) {
      throw new Error('This PDF page has an invalid size.');
    }
    const scale = Math.min(2, 1400 / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale });
    canvas.width = Math.max(1, Math.ceil(viewport.width));
    canvas.height = Math.max(1, Math.ceil(viewport.height));
    await page.render({ canvas, canvasContext: canvas.getContext('2d'), viewport }).promise;
    return { width: viewport.width, height: viewport.height, pageCount: pdf.numPages };
  } finally {
    await task.destroy();
  }
}

export async function extractPdfBytes(bytes) {
  const pdfjs = await loadPdfJs();
  return extractPdfDocument(pdfjs, bytes);
}

async function ensureOriginAccess(url) {
  const parsed = new URL(url);
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only HTTP and HTTPS PDFs can be read from a tab. Choose a file instead.');
  }
  const origin = `${parsed.protocol}//${parsed.host}/*`;
  if (!chrome.permissions?.contains) return;
  const allowed = await chrome.permissions.contains({ origins: [origin] });
  if (allowed) return;
  if (chrome.permissions.request) {
    try { await chrome.permissions.request({ origins: [origin] }); }
    catch { /* Store builds may omit optional host permissions; activeTab can still allow the current tab. */ }
  }
}

export async function fetchPdfBytes(url) {
  await ensureOriginAccess(url);
  let response;
  try {
    response = await fetch(url, { credentials: 'include', redirect: 'follow' });
  } catch {
    throw new Error('Could not download this PDF. Save it and choose the file instead.');
  }
  if (!response.ok) throw new Error('Could not download this PDF. Save it and choose the file instead.');
  const type = response.headers.get('content-type') || '';
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!type.includes('pdf') && !looksLikePdfUrl(url) && !(bytes[0] === 0x25 && bytes[1] === 0x50)) {
    throw new Error('The current tab is not a PDF.');
  }
  return bytes;
}

export async function readPdfFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url) throw new Error('Open a PDF tab first.');
  if (tab.url.startsWith('file:')) {
    throw new Error('Chrome blocks file URLs unless you allow file access for this extension. Choose the PDF file instead.');
  }
  if (!/^https?:\/\//.test(tab.url) && !looksLikePdfUrl(tab.url)) {
    throw new Error('Open an HTTP PDF, or choose a PDF file.');
  }
  const bytes = await fetchPdfBytes(tab.url);
  const extraction = await extractPdfBytes(bytes);
  return {
    title: tab.title || 'PDF',
    url: tab.url,
    extraction,
  };
}

export async function listPdfLinksOnActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:\/\//.test(tab.url ?? '')) return [];
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => [...document.querySelectorAll('a[href]')]
        .map(anchor => ({ href: anchor.href, text: (anchor.innerText || anchor.getAttribute('aria-label') || '').trim().slice(0, 120) }))
        .filter(link => /\.pdf($|[?#])/i.test(link.href))
        .slice(0, 12),
    });
    return result?.result || [];
  } catch {
    return [];
  }
}

// These two functions are injected into the page, so they must stay self-contained.
export function inspectFillableFields() {
  const protectedField = element => {
    const description = [element.type, element.name, element.id, element.autocomplete, element.labels?.[0]?.innerText,
      element.getAttribute('aria-label'), element.placeholder].join(' ');
    return /password|passcode|secret|token|credit|card|cvv|cvc|security.?code|one.?time|otp|\bcc-/i.test(description)
      || ['password', 'hidden', 'file', 'submit', 'button', 'image', 'reset'].includes((element.type || '').toLowerCase());
  };
  const labelFor = element => (element.getAttribute('aria-label') || element.labels?.[0]?.innerText
    || element.placeholder || element.name || element.id || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  return [...document.querySelectorAll('input, textarea, select')]
    .filter(element => {
      const style = getComputedStyle(element);
      return element.getClientRects().length && style.visibility !== 'hidden' && style.display !== 'none'
        && !element.disabled && !element.readOnly && !protectedField(element);
    })
    .map((element, index) => ({
      index,
      tag: element.tagName.toLowerCase(),
      type: element.type || '',
      name: element.name || '',
      id: element.id || '',
      autocomplete: element.autocomplete || '',
      label: labelFor(element),
    }));
}

export function fillApprovedFields(proposals) {
  const protectedField = element => {
    const description = [element.type, element.name, element.id, element.autocomplete, element.labels?.[0]?.innerText,
      element.getAttribute('aria-label'), element.placeholder].join(' ');
    return /password|passcode|secret|token|credit|card|cvv|cvc|security.?code|one.?time|otp|\bcc-/i.test(description)
      || ['password', 'hidden', 'file', 'submit', 'button', 'image', 'reset'].includes((element.type || '').toLowerCase());
  };
  const fields = [...document.querySelectorAll('input, textarea, select')]
    .filter(element => {
      const style = getComputedStyle(element);
      return element.getClientRects().length && style.visibility !== 'hidden' && style.display !== 'none'
        && !element.disabled && !element.readOnly && !protectedField(element);
    });
  const filled = [];
  for (const proposal of proposals) {
    const element = fields[proposal.index];
    if (!element || protectedField(element)) continue;
    if (element.tagName === 'SELECT') {
      const option = [...element.options].find(item => item.value === proposal.value || item.text === proposal.value);
      if (!option) continue;
      element.value = option.value;
    } else {
      const prototype = element.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, proposal.value);
    }
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    filled.push(proposal.label);
  }
  return { filled, submitted: false };
}

export async function inspectActiveForm() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:\/\//.test(tab.url ?? '')) throw new Error('Open the web form in the active tab first.');
  const [result] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: inspectFillableFields,
  });
  return { tabId: tab.id, url: tab.url, fields: result.result || [] };
}

export async function applyApprovedFill(tabId, proposals) {
  if (!proposals.length) throw new Error('Approve at least one field before filling.');
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    func: fillApprovedFields,
    args: [proposals],
  });
  return result.result;
}

export function proposeFormFill(extraction, formFields) {
  return matchFieldsToForm(extraction.fields || [], formFields);
}
