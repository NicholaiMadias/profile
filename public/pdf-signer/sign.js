import { SIGNER_CONFIG } from './config.js';
import { renderPdf } from './pdf-view.js';
import { createPad, typedPng } from './signature-pad.js';
import { signingDate } from './layout.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const envelopeId = params.get('e') || '';
const token = params.get('t') || '';
const apiBase = SIGNER_CONFIG.apiBase || '';

function notice(message, tone = 'info') {
  $('notice').hidden = !message;
  $('notice').textContent = message || '';
  $('notice').dataset.tone = tone;
}

function b64ToBytes(b64) {
  const raw = atob(b64);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

const pad = createPad($('drawing'));

async function load() {
  if (!/^[a-f0-9]{32}$/.test(envelopeId) || !token) throw new Error('This signing link is incomplete.');
  const response = await fetch(`${apiBase}/api/pdf-signer/envelopes/${envelopeId}/signer`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'This signing link is not valid.');
  $('who').textContent = `Signing as ${data.signer.email}`;
  if (data.signer.status === 'signed') {
    notice('You already signed this document.', 'ok');
    $('submit').disabled = true;
  }
  const rendered = await renderPdf(b64ToBytes(data.pdfBase64), $('pages'));
  for (const field of data.fields) {
    const page = rendered.pages.find((entry) => entry.pageIndex === field.page);
    if (!page) continue;
    const mark = document.createElement('div');
    mark.className = 'field';
    mark.style.left = `${field.left}%`;
    mark.style.bottom = `${field.bottom}%`;
    mark.style.width = `${field.width}%`;
    mark.textContent = field.type;
    page.wrap.appendChild(mark);
  }
  const fields = $('fields');
  fields.replaceChildren();
  for (const field of data.fields) {
    const block = document.createElement('div');
    block.className = 'panel';
    block.dataset.field = field.id;
    block.dataset.type = field.type;
    if (field.type === 'signature' || field.type === 'initials') {
      block.innerHTML = `<h2>${field.type}</h2><p>Use the drawing box or type your name, then apply it to this field.</p><button type="button">Apply mark</button>`;
      block.querySelector('button').addEventListener('click', () => {
        const typed = $('typed').value.trim();
        const dataUrl = pad.dirty ? pad.toPng() : typedPng(typed || data.signer.email);
        block.dataset.value = JSON.stringify({ kind: 'png', dataUrl });
        notice(`Applied your ${field.type}.`, 'ok');
      });
    } else if (field.type === 'date') {
      block.innerHTML = `<h2>Date</h2><input type="text" value="${signingDate()}">`;
    } else {
      block.innerHTML = `<h2>Text</h2><input type="text" maxlength="200" placeholder="Enter the requested text">`;
    }
    fields.appendChild(block);
  }
  $('submit').onclick = async () => {
    try {
      const values = {};
      for (const block of fields.querySelectorAll('[data-field]')) {
        const type = block.dataset.type;
        if (type === 'signature' || type === 'initials') {
          if (!block.dataset.value) throw new Error(`Apply your ${type} first.`);
          values[block.dataset.field] = JSON.parse(block.dataset.value);
        } else {
          values[block.dataset.field] = { kind: 'text', text: block.querySelector('input').value };
        }
      }
      const submit = await fetch(`${apiBase}/api/pdf-signer/envelopes/${envelopeId}/sign`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const result = await submit.json();
      if (!submit.ok) throw new Error(result.error || 'Could not submit the signature.');
      notice(result.status === 'complete' ? 'Thank you. Everyone has signed.' : 'Thank you. Your signature was recorded.', 'ok');
      $('submit').disabled = true;
      $('drawing').hidden = true;
      $('drawing').style.pointerEvents = 'none';
      $('typed').disabled = true;
      $('clear').disabled = true;
      for (const button of fields.querySelectorAll('button')) button.disabled = true;
    } catch (error) {
      notice(error.message, 'error');
    }
  };
}

$('clear').addEventListener('click', () => pad.clear());
load().catch((error) => notice(error.message, 'error'));
