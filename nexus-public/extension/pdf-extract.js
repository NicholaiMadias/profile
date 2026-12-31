// On-device PDF text extraction for Nexus AI. Uses Mozilla pdf.js (Apache-2.0).
// Documents stay in the browser; this module never uploads bytes.

export const MAX_PDF_BYTES = 12 * 1024 * 1024;
export const MAX_PDF_PAGES = 40;
export const MAX_EXTRACT_CHARS = 24000;
export const SCANNED_PDF_MESSAGE =
  'Text could not be extracted. This PDF appears to be scanned or image-only. OCR is not included.';

const FIELD_ALIASES = [
  ['name', ['name', 'full name', 'applicant', 'applicant name', 'tenant', 'tenant name', 'customer', 'customer name', 'bill to', 'client', 'resident']],
  ['address', ['address', 'street', 'mailing address', 'property address', 'premises', 'service address', 'billing address']],
  ['email', ['email', 'e mail', 'email address']],
  ['phone', ['phone', 'telephone', 'mobile', 'phone number']],
  ['invoice', ['invoice', 'invoice number', 'invoice no', 'invoice #', 'inv']],
  ['amount', ['amount', 'amount due', 'total', 'total due', 'balance due', 'rent', 'monthly rent']],
  ['date', ['date', 'invoice date', 'due date', 'start date', 'lease start', 'commencement']],
  ['lease', ['lease term', 'term', 'lease length', 'duration']],
];

export function isPdfMagic(bytes) {
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
  return data.length >= 5 && data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46;
}

export function looksLikePdfUrl(url) {
  try {
    const parsed = new URL(url);
    return /\.pdf($|[?#])/i.test(`${parsed.pathname}${parsed.search}`)
      || /(?:^|[?&])(?:format|type|mime)=(?:application%2F)?pdf\b/i.test(parsed.search);
  } catch {
    return false;
  }
}

export function normalizeLabel(label) {
  return String(label || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function itemPoint(item) {
  const transform = item.transform || [1, 0, 0, 1, 0, 0];
  return {
    x: transform[4] || 0,
    y: transform[5] || 0,
    str: String(item.str || ''),
    width: item.width || 0,
    height: item.height || Math.abs(transform[3] || 0),
  };
}

export function groupRows(items) {
  const points = items.filter(item => item.str && item.str.trim()).map(itemPoint);
  points.sort((a, b) => b.y - a.y || a.x - b.x);
  const rows = [];
  for (const point of points) {
    const row = rows.find(candidate => Math.abs(candidate.y - point.y) <= 3.5);
    if (row) {
      row.items.push(point);
      row.y = (row.y * (row.items.length - 1) + point.y) / row.items.length;
    } else {
      rows.push({ y: point.y, items: [point] });
    }
  }
  for (const row of rows) row.items.sort((a, b) => a.x - b.x);
  return rows;
}

export function rowText(row) {
  return row.items.map(item => item.str).join(' ').replace(/\s+/g, ' ').trim();
}

function addField(fields, seen, key, value) {
  const cleanKey = String(key || '').replace(/\s+/g, ' ').trim();
  const cleanValue = String(value || '').replace(/\s+/g, ' ').trim();
  if (!cleanKey || !cleanValue || cleanKey.length > 80 || cleanValue.length > 400) return;
  const id = normalizeLabel(cleanKey);
  if (!id || seen.has(id)) return;
  seen.add(id);
  fields.push({ key: cleanKey, value: cleanValue });
}

export function extractFieldsFromRows(rows) {
  const fields = [];
  const seen = new Set();
  for (const row of rows) {
    const text = rowText(row);
    const colon = text.match(/^(.{2,60}?)\s*[:：]\s*(.+)$/);
    if (colon) {
      addField(fields, seen, colon[1], colon[2]);
      continue;
    }
    if (row.items.length === 2) {
      const gap = row.items[1].x - (row.items[0].x + row.items[0].width);
      if (gap > 28 && row.items[0].str.length <= 40) addField(fields, seen, row.items[0].str, row.items[1].str);
    }
  }
  return fields;
}

function columnKey(item) {
  return Math.round(item.x / 12) * 12;
}

export function extractTablesFromRows(rows) {
  const tables = [];
  let current = null;
  const flush = () => {
    if (current && current.rows.length >= 2) tables.push(current);
    current = null;
  };
  for (const row of rows) {
    if (row.items.length < 2) {
      flush();
      continue;
    }
    const columns = row.items.map(columnKey);
    if (!current) {
      current = { columns, rows: [row.items.map(item => item.str.trim())] };
      continue;
    }
    const aligned = columns.length === current.columns.length
      && columns.every((column, index) => Math.abs(column - current.columns[index]) <= 18);
    if (aligned) current.rows.push(row.items.map(item => item.str.trim()));
    else {
      flush();
      current = { columns, rows: [row.items.map(item => item.str.trim())] };
    }
  }
  flush();
  return tables.map(table => ({
    headers: table.rows[0],
    rows: table.rows.slice(1),
  }));
}

function tableMarkdown(table) {
  const headers = table.headers.map(cell => cell || ' ');
  const divider = headers.map(() => '---');
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${divider.join(' | ')} |`,
    ...table.rows.map(row => `| ${headers.map((_, index) => row[index] || '').join(' | ')} |`),
  ];
  return lines.join('\n');
}

export function formatExtractionMarkdown(result) {
  if (result.scanned) return SCANNED_PDF_MESSAGE;
  const parts = [];
  if (result.fields.length) {
    parts.push('## Fields');
    for (const field of result.fields) parts.push(`- **${field.key}:** ${field.value}`);
  }
  result.tables.forEach((table, index) => {
    parts.push(`## Table ${index + 1}`);
    parts.push(tableMarkdown(table));
  });
  if (result.text) {
    parts.push('## Text');
    parts.push(result.text);
  }
  let markdown = parts.join('\n\n').trim();
  if (markdown.length > MAX_EXTRACT_CHARS) markdown = `${markdown.slice(0, MAX_EXTRACT_CHARS)}\n\n[Truncated]`;
  return markdown;
}

function mergeFields(primary, secondary) {
  const fields = [];
  const seen = new Set();
  for (const field of [...primary, ...secondary]) addField(fields, seen, field.key, field.value);
  return fields;
}

export async function extractPdfDocument(pdfjs, data, { maxPages = MAX_PDF_PAGES } = {}) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.byteLength > MAX_PDF_BYTES) throw new Error('This PDF is larger than 12 MB.');
  if (!isPdfMagic(bytes)) throw new Error('That file is not a PDF.');
  const loading = pdfjs.getDocument({
    data: bytes,
    isEvalSupported: false,
    useSystemFonts: true,
    disableFontFace: true,
  });
  const pdf = await loading.promise;
  const pageCount = pdf.numPages;
  const pages = [];
  const allRows = [];
  let textChars = 0;
  const limit = Math.min(pageCount, maxPages);
  for (let number = 1; number <= limit; number += 1) {
    const page = await pdf.getPage(number);
    const content = await page.getTextContent();
    const rows = groupRows(content.items || []);
    allRows.push(...rows);
    const text = rows.map(rowText).filter(Boolean).join('\n');
    textChars += text.replace(/\s+/g, '').length;
    pages.push({ page: number, text });
  }
  const formFields = [];
  try {
    const objects = await pdf.getFieldObjects();
    if (objects) {
      for (const [name, widgets] of objects.entries()) {
        const value = (widgets || []).map(widget => widget.value ?? widget.defaultValue ?? '').filter(Boolean).join(', ');
        if (name && value) formFields.push({ key: name, value: String(value) });
      }
    }
  } catch {
    // Some PDFs have no form dictionary.
  }
  const fields = mergeFields(formFields, extractFieldsFromRows(allRows));
  const tables = extractTablesFromRows(allRows);
  const text = pages.map(page => page.text).filter(Boolean).join('\n\n');
  const scanned = textChars < Math.max(12, Math.min(pageCount, limit) * 8);
  const result = {
    pageCount,
    pagesRead: limit,
    scanned,
    text: scanned ? '' : text,
    fields: scanned ? [] : fields,
    tables: scanned ? [] : tables,
    warning: scanned
      ? SCANNED_PDF_MESSAGE
      : (pageCount > limit ? `Only the first ${limit} pages were read.` : ''),
  };
  result.markdown = formatExtractionMarkdown(result);
  return result;
}

function aliasGroup(label) {
  const normalized = normalizeLabel(label);
  return FIELD_ALIASES.find(([, names]) => names.some(name => normalized === name || normalized.includes(name)));
}

export function matchFieldsToForm(fields, formControls) {
  const proposals = [];
  for (const control of formControls) {
    if (isSubmitLike(control) || isProtectedControl(control)) continue;
    const label = normalizeLabel(control.label || control.name || control.id);
    if (!label) continue;
    let best = null;
    for (const field of fields) {
      if (!field.value) continue;
      const key = normalizeLabel(field.key);
      if (key === label || label.includes(key) || key.includes(label)) {
        best = field;
        break;
      }
      const fieldGroup = aliasGroup(field.key);
      const controlGroup = aliasGroup(control.label || control.name || '');
      if (fieldGroup && controlGroup && fieldGroup[0] === controlGroup[0]) {
        best = field;
        break;
      }
    }
    if (best) {
      proposals.push({
        index: control.index,
        label: control.label || control.name || `Field ${control.index + 1}`,
        value: best.value,
        source: best.key,
      });
    }
  }
  return proposals;
}

export function isProtectedControl(control) {
  const description = [control.type, control.name, control.id, control.label, control.autocomplete]
    .filter(Boolean).join(' ');
  return /password|passcode|secret|token|credit|card|cvv|cvc|security.?code|one.?time|otp|\bcc-/i.test(description)
    || ['password', 'hidden', 'file'].includes(String(control.type || '').toLowerCase());
}

export function isSubmitLike(control) {
  const type = String(control.type || '').toLowerCase();
  const tag = String(control.tag || '').toLowerCase();
  const label = `${control.label || ''} ${control.name || ''}`.toLowerCase();
  if (type === 'submit' || type === 'image') return true;
  if (tag === 'button' && (type === 'submit' || type === '' || type === 'button')
      && /\b(submit|send|pay|confirm|place order|sign and submit|apply)\b/.test(label)) {
    return true;
  }
  return /\b(submit|send application|pay now)\b/.test(label);
}
