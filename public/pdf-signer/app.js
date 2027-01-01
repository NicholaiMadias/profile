import { SIGNER_CONFIG } from './config.js';
import { createGoogleClient, googleConfigured, drivePickerConfigured } from './google.js';
import { createMicrosoftClient, microsoftConfigured } from './microsoft.js';
import { renderPdf, pointToPercent } from './pdf-view.js';
import { createPad, typedPng } from './signature-pad.js';
import { signingDate } from './layout.js';

const $ = (id) => document.getElementById(id);
const google = createGoogleClient();
const microsoft = createMicrosoftClient();
const apiBase = SIGNER_CONFIG.apiBase || '';

const state = {
  file: null,
  bytes: null,
  pages: [],
  signers: [{ id: 's1', email: '' }],
  fields: [],
  tool: 'signature',
  activeSigner: 's1',
  created: null,
};

function bytesToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function notice(message, tone = 'info') {
  const el = $('notice');
  el.hidden = !message;
  el.textContent = message || '';
  el.dataset.tone = tone;
}

function api(path, options = {}) {
  return fetch(`${apiBase}/api/pdf-signer${path}`, options);
}

function drawFields() {
  for (const page of state.pages) {
    page.wrap.querySelectorAll('.field').forEach((node) => node.remove());
    for (const field of state.fields.filter((item) => item.page === page.pageIndex)) {
      const mark = document.createElement('div');
      mark.className = 'field';
      mark.dataset.signer = String(state.signers.findIndex((signer) => signer.id === field.signerId));
      mark.style.left = `${field.left}%`;
      mark.style.bottom = `${field.bottom}%`;
      mark.style.width = `${field.width}%`;
      mark.textContent = `${field.type} · ${state.signers.find((s) => s.id === field.signerId)?.email || 'signer'}`;
      page.wrap.appendChild(mark);
    }
  }
}

function renderSigners() {
  const list = $('signers');
  list.replaceChildren();
  state.signers.forEach((signer, index) => {
    const card = document.createElement('div');
    card.className = 'signer-card';
    const label = document.createElement('label');
    label.textContent = `Signer ${index + 1} email `;
    const input = document.createElement('input');
    input.type = 'email';
    input.value = signer.email;
    input.dataset.id = signer.id;
    label.appendChild(input);
    card.appendChild(label);
    input.addEventListener('input', () => {
      signer.email = input.value.trim();
      drawFields();
    });
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.textContent = state.activeSigner === signer.id ? 'Placing fields for this signer' : 'Place fields for this signer';
    choose.addEventListener('click', () => {
      state.activeSigner = signer.id;
      renderSigners();
    });
    card.appendChild(choose);
    list.appendChild(card);
  });
}

async function loadBytes(bytes, name) {
  if (bytes.byteLength > 3 * 1024 * 1024) throw new Error('PDFs for a signing request must be 3 MB or smaller.');
  state.bytes = bytes;
  state.file = { name };
  state.fields = [];
  const rendered = await renderPdf(new Uint8Array(bytes), $('pages'));
  state.pages = rendered.pages;
  for (const page of state.pages) {
    page.wrap.addEventListener('click', (event) => {
      if (event.target.classList.contains('field')) return;
      const point = pointToPercent(page.wrap, event);
      const width = state.tool === 'initials' ? 12 : state.tool === 'signature' ? 28 : 22;
      state.fields.push({
        id: `f${state.fields.length + 1}`,
        type: state.tool,
        page: page.pageIndex,
        left: point.left,
        bottom: point.bottom,
        width,
        signerId: state.activeSigner,
        required: true,
      });
      drawFields();
    });
  }
  $('workspace').hidden = false;
  $('file-name').textContent = name;
  notice(`Loaded ${rendered.pdf.numPages} page(s). Click the page to place a field.`, 'ok');
}

async function createRequest() {
  if (!state.bytes) throw new Error('Choose a PDF first.');
  if (!state.fields.length) throw new Error('Place at least one field.');
  const signers = state.signers.map((signer) => ({ id: signer.id, email: signer.email }));
  if (signers.some((signer) => !signer.email)) throw new Error('Enter an email for each signer.');
  const pdfBase64 = bytesToBase64(state.bytes);
  const response = await api('/envelopes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      filename: state.file.name,
      pdfBase64,
      senderEmail: $('sender-email').value.trim() || google.email || microsoft.email || undefined,
      signers,
      fields: state.fields,
    }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not create the signing request.');
  state.created = data;
  const box = $('links');
  box.hidden = false;
  box.replaceChildren();
  for (const signer of data.signers) {
    const url = `${location.origin}/pdf-signer/sign?e=${data.envelope.id}&t=${encodeURIComponent(signer.token)}`;
    const row = document.createElement('div');
    row.className = 'link-box';
    const title = document.createElement('strong');
    title.textContent = signer.email;
    const link = document.createElement('div');
    link.textContent = url;
    row.append(title, link);
    const copy = document.createElement('button');
    copy.type = 'button';
    copy.textContent = 'Copy signing link';
    copy.addEventListener('click', async () => {
      await navigator.clipboard.writeText(url);
      notice(`Copied the signing link for ${signer.email}.`, 'ok');
    });
    if (googleConfigured()) {
      const send = document.createElement('button');
      send.type = 'button';
      send.textContent = 'Send with Gmail';
      send.addEventListener('click', async () => {
        const subject = `Please sign ${state.file.name}`;
        const body = `Please review and sign this document:\n\n${url}\n\nThis link is unique to you.`;
        if (!confirm(`Send this request from your Gmail to ${signer.email}?\n\n${body}`)) return;
        await google.sendGmail({ to: signer.email, subject, body });
        notice(`Sent the request to ${signer.email} from your Gmail.`, 'ok');
      });
      row.appendChild(send);
    }
    if (microsoftConfigured()) {
      const send = document.createElement('button');
      send.type = 'button';
      send.textContent = 'Send with Outlook';
      send.addEventListener('click', async () => {
        if (!microsoft.signedIn) await microsoft.startSignIn();
        const subject = `Please sign ${state.file.name}`;
        const body = `Please review and sign this document:\n\n${url}\n\nThis link is unique to you.`;
        if (!confirm(`Send this request from your Outlook account to ${signer.email}?\n\n${body}`)) return;
        await microsoft.sendMail({ to: signer.email, subject, body });
        notice(`Sent the request to ${signer.email} from Outlook.`, 'ok');
      });
      row.appendChild(send);
    }
    row.appendChild(copy);
    box.appendChild(row);
  }
  sessionStorage.setItem('pdfSigner.sender', JSON.stringify({
    id: data.envelope.id,
    token: data.senderToken,
    filename: state.file.name,
  }));
  $('status-panel').hidden = false;
  $('status-text').textContent = 'Waiting for signers.';
  notice('Signing request created. Copy a link or send it from your own email.', 'ok');
}

async function refreshStatus() {
  const saved = JSON.parse(sessionStorage.getItem('pdfSigner.sender') || 'null');
  if (!saved) return;
  const response = await api(`/envelopes/${saved.id}`, { headers: { Authorization: `Bearer ${saved.token}` } });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Could not read the request.');
  $('status-text').textContent = data.status === 'complete'
    ? 'Everyone has signed. You can download the completed PDF.'
    : `Waiting for ${data.signers.filter((s) => s.status !== 'signed').map((s) => s.email).join(', ')}.`;
  $('download-complete').hidden = data.status !== 'complete';
  $('save-drive').hidden = data.status !== 'complete' || !drivePickerConfigured();
}

async function downloadCompleted() {
  const saved = JSON.parse(sessionStorage.getItem('pdfSigner.sender') || 'null');
  const response = await api(`/envelopes/${saved.id}/completed`, { headers: { Authorization: `Bearer ${saved.token}` } });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'The signed copy is not ready.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = saved.filename.replace(/\.pdf$/i, '') + '-signed.pdf';
  link.click();
  URL.revokeObjectURL(url);
  notice('Downloaded the signed PDF.', 'ok');
  return blob;
}

async function selfSign() {
  if (!state.bytes) throw new Error('Choose a PDF first.');
  const pad = createPad($('self-draw'));
  if (!$('self-name').value.trim() && !pad.dirty) throw new Error('Draw or type a signature first.');
  const png = pad.dirty ? pad.toPng() : typedPng($('self-name').value.trim());
  const pdf = await PDFLib.PDFDocument.load(state.bytes);
  const image = await pdf.embedPng(png);
  const page = pdf.getPage(0);
  page.drawImage(image, { x: 48, y: 48, width: 180, height: 48 });
  if ($('self-date').checked) {
    const font = await pdf.embedFont(PDFLib.StandardFonts.Helvetica);
    page.drawText(signingDate(), { x: 48, y: 32, size: 10, font });
  }
  const bytes = await pdf.save();
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = state.file.name.replace(/\.pdf$/i, '') + '-signed.pdf';
  link.click();
  URL.revokeObjectURL(url);
  notice('Downloaded a signed copy. The original file was not changed.', 'ok');
}

function bind() {
  $('google-signin').hidden = !googleConfigured();
  $('microsoft-signin').hidden = !microsoftConfigured();
  $('pick-drive').hidden = !drivePickerConfigured();
  $('file').addEventListener('change', async () => {
    const file = $('file').files[0];
    if (!file) return;
    try { await loadBytes(await file.arrayBuffer(), file.name); }
    catch (error) { notice(error.message, 'error'); }
  });
  $('add-signer').addEventListener('click', () => {
    const id = `s${state.signers.length + 1}`;
    state.signers.push({ id, email: '' });
    renderSigners();
  });
  for (const button of document.querySelectorAll('[data-tool]')) {
    button.addEventListener('click', () => {
      state.tool = button.dataset.tool;
      for (const other of document.querySelectorAll('[data-tool]')) {
        other.setAttribute('aria-pressed', other === button ? 'true' : 'false');
      }
    });
  }
  $('create').addEventListener('click', () => createRequest().catch((error) => notice(error.message, 'error')));
  $('refresh').addEventListener('click', () => refreshStatus().catch((error) => notice(error.message, 'error')));
  $('download-complete').addEventListener('click', () => downloadCompleted().catch((error) => notice(error.message, 'error')));
  $('delete-envelope').addEventListener('click', async () => {
    const saved = JSON.parse(sessionStorage.getItem('pdfSigner.sender') || 'null');
    if (!saved) return;
    const response = await api(`/envelopes/${saved.id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${saved.token}` } });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      notice(data.error || 'Could not delete the request.', 'error');
      return;
    }
    sessionStorage.removeItem('pdfSigner.sender');
    notice('The signing request was deleted from the server.', 'ok');
  });
  $('self-sign').addEventListener('click', () => selfSign().catch((error) => notice(error.message, 'error')));
  $('google-signin').addEventListener('click', () => google.signIn().then((info) => {
    $('account').hidden = false;
    $('account').textContent = `Google: ${info.email}`;
  }).catch((error) => notice(error.message, 'error')));
  $('microsoft-signin').addEventListener('click', () => microsoft.startSignIn().catch((error) => notice(error.message, 'error')));
  $('pick-drive').addEventListener('click', async () => {
    try {
      const doc = await google.pickPdf();
      if (!doc) return;
      const blob = await google.downloadDriveFile(doc.id);
      await loadBytes(await blob.arrayBuffer(), doc.name || 'drive.pdf');
    } catch (error) { notice(error.message, 'error'); }
  });
  $('save-drive').addEventListener('click', async () => {
    try {
      const blob = await downloadCompleted();
      const saved = await google.savePdfToDrive((state.file?.name || 'document').replace(/\.pdf$/i, '') + '-signed.pdf', blob);
      notice(`Saved to Google Drive as ${saved.name}.`, 'ok');
    } catch (error) { notice(error.message, 'error'); }
  });
}

renderSigners();
bind();
microsoft.finishRedirect().then((info) => {
  if (info?.email) {
    $('account').hidden = false;
    $('account').textContent = `Microsoft: ${info.email}`;
  }
}).catch((error) => notice(error.message, 'error'));
refreshStatus().catch(() => {});
