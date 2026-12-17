// Nexus Vault data model: item validation, sync merge, password tools and
// import/export. Pure functions, so they run the same in the extension and in tests.

export const ITEM_TYPES = Object.freeze({
  login: 'Login',
  note: 'Secure note',
  card: 'Payment card',
  identity: 'Identity',
});
const MAX_TEXT = 10000;
const MAX_SNAPSHOTS = 10;

function text(value, max = 500) {
  return typeof value === 'string' ? value.slice(0, max) : '';
}

export function newItem(type = 'login', now = Date.now()) {
  if (!ITEM_TYPES[type]) throw new Error('Unknown item type.');
  return {
    id: globalThis.crypto.randomUUID(), type, title: '', username: '', password: '', url: '',
    notes: '', cardholder: '', cardNumber: '', expiry: '', fullName: '', email: '', phone: '', address: '',
    createdAt: now, updatedAt: now,
  };
}

export function validateItem(item, now = Date.now()) {
  if (!item || typeof item !== 'object' || typeof item.id !== 'string' || !ITEM_TYPES[item.type]) {
    throw new Error('Item data is invalid.');
  }
  const clean = {
    id: item.id, type: item.type,
    title: text(item.title, 200).trim(), username: text(item.username), password: text(item.password, 1000),
    url: text(item.url, 2000).trim(), notes: text(item.notes, MAX_TEXT),
    cardholder: text(item.cardholder, 200), cardNumber: text(item.cardNumber, 40).replace(/[^\d ]/g, ''),
    expiry: text(item.expiry, 10), fullName: text(item.fullName, 200), email: text(item.email, 320),
    phone: text(item.phone, 40), address: text(item.address, 1000),
    createdAt: Number.isFinite(item.createdAt) ? item.createdAt : now,
    updatedAt: Number.isFinite(item.updatedAt) ? item.updatedAt : now,
  };
  if (!clean.title) throw new Error('Give the item a name.');
  if (clean.url) clean.url = normalizeUrl(clean.url);
  return clean;
}

export function normalizeUrl(value) {
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
  let url;
  try { url = new URL(candidate); } catch { throw new Error('Enter a valid website address.'); }
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Only http and https website addresses can be saved.');
  return url.origin + (url.pathname === '/' ? '' : url.pathname);
}

// Registrable-domain approximation: the last two labels, or three for common
// two-part public suffixes. Used only to suggest logins, never to fill silently.
const TWO_PART_SUFFIXES = new Set(['co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'co.jp', 'com.br', 'co.in', 'com.mx']);
export function siteKey(hostname) {
  const labels = String(hostname || '').toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
  if (labels.length <= 2) return labels.join('.');
  const lastTwo = labels.slice(-2).join('.');
  return TWO_PART_SUFFIXES.has(lastTwo) ? labels.slice(-3).join('.') : lastTwo;
}

// True when one host is the other or a subdomain of it (www.example.com and
// example.com). Sibling subdomains do not match: on shared hosting such as
// github.io or herokuapp.com they belong to different people, and this file
// has no full public suffix list to tell those apart.
function sameOrParentHost(a, b) {
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`);
}

/** Logins whose saved site matches the page. Exact origin first, then parent or subdomain. */
export function matchLogins(items, pageUrl) {
  let page;
  try { page = new URL(pageUrl); } catch { return []; }
  if (!['https:', 'http:'].includes(page.protocol)) return [];
  const scored = [];
  for (const item of items) {
    if (item.type !== 'login' || !item.url) continue;
    let saved;
    try { saved = new URL(item.url); } catch { continue; }
    // Never offer an https login on an http page.
    if (saved.protocol === 'https:' && page.protocol !== 'https:') continue;
    if (saved.origin === page.origin) scored.push([0, item]);
    else if (siteKey(saved.hostname) === siteKey(page.hostname)
        && sameOrParentHost(saved.hostname.toLowerCase(), page.hostname.toLowerCase())) scored.push([1, item]);
  }
  return scored.sort((a, b) => a[0] - b[0] || a[1].title.localeCompare(b[1].title)).map(([, item]) => item);
}

/**
 * Merge two encrypted envelopes of the same vault. Each item record (or
 * deletion marker) with the newer updatedAt wins. The newer header wins, so a
 * master password change on one device reaches the others.
 */
export function mergeEnvelopes(local, remote) {
  if (!remote) return { envelope: local, changed: false };
  if (!local) return { envelope: remote, changed: true };
  if (local.header.vaultId !== remote.header.vaultId) {
    throw new Error('The Drive copy belongs to a different vault. Nothing was merged.');
  }
  const records = new Map(local.items.map(record => [record.id, record]));
  let changed = false;
  for (const record of remote.items) {
    const mine = records.get(record.id);
    if (!mine || record.updatedAt > mine.updatedAt
        || (record.updatedAt === mine.updatedAt && JSON.stringify(record) > JSON.stringify(mine))) {
      if (!mine || JSON.stringify(record) !== JSON.stringify(mine)) changed = true;
      records.set(record.id, record);
    }
  }
  const header = (remote.header.keyUpdatedAt || 0) > (local.header.keyUpdatedAt || 0) ? remote.header : local.header;
  if (header !== local.header) changed = true;
  return {
    changed,
    envelope: {
      header,
      revision: Math.max(local.revision || 0, remote.revision || 0) + (changed ? 1 : 0),
      items: [...records.values()].sort((a, b) => a.id.localeCompare(b.id)),
    },
  };
}

export function differsFrom(a, b) {
  return JSON.stringify(a) !== JSON.stringify(b);
}

export function pushSnapshot(snapshots, envelope, now = Date.now()) {
  return [{ savedAt: now, envelope }, ...(snapshots || [])].slice(0, MAX_SNAPSHOTS);
}

// ---- Password generator -------------------------------------------------

const SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!#$%&*+-=?@^_~',
};

function randomIndex(limit) {
  // Rejection sampling avoids modulo bias.
  const max = Math.floor(0x100000000 / limit) * limit;
  const buffer = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(buffer); while (buffer[0] >= max);
  return buffer[0] % limit;
}

export function generatePassword({ length = 20, lower = true, upper = true, digits = true, symbols = true } = {}) {
  if (!Number.isInteger(length) || length < 8 || length > 128) throw new Error('Choose a length from 8 to 128.');
  const chosen = Object.entries({ lower, upper, digits, symbols }).filter(([, on]) => on).map(([name]) => SETS[name]);
  if (!chosen.length) throw new Error('Choose at least one character type.');
  const all = chosen.join('');
  const characters = chosen.map(set => set[randomIndex(set.length)]);
  while (characters.length < length) characters.push(all[randomIndex(all.length)]);
  for (let index = characters.length - 1; index > 0; index -= 1) {
    const swap = randomIndex(index + 1);
    [characters[index], characters[swap]] = [characters[swap], characters[index]];
  }
  return characters.join('');
}

const COMMON = new Set(['password', 'password1', '123456', '12345678', '123456789', 'qwerty', 'letmein', 'welcome',
  'iloveyou', 'admin', 'abc123', 'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'princess', 'passw0rd']);

/** A rough strength estimate in bits, plus plain-language feedback. */
export function passwordStrength(password) {
  const value = String(password || '');
  if (!value) return { bits: 0, label: 'Empty', weak: true };
  if (COMMON.has(value.toLowerCase())) return { bits: 0, label: 'Very common: change it', weak: true };
  let pool = 0;
  if (/[a-z]/.test(value)) pool += 26;
  if (/[A-Z]/.test(value)) pool += 26;
  if (/\d/.test(value)) pool += 10;
  if (/[^A-Za-z0-9]/.test(value)) pool += 33;
  const unique = new Set(value).size;
  const effectiveLength = Math.min(value.length, unique * 2);
  const bits = Math.round(effectiveLength * Math.log2(Math.max(pool, 2)));
  const label = bits < 40 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong';
  return { bits, label, weak: bits < 60 };
}

/** Logins that share a password with another login. */
export function reusedPasswordIds(items) {
  const byPassword = new Map();
  for (const item of items) {
    if (item.type !== 'login' || !item.password) continue;
    byPassword.set(item.password, [...(byPassword.get(item.password) || []), item.id]);
  }
  return new Set([...byPassword.values()].filter(ids => ids.length > 1).flat());
}

/** SHA-1 of the password, split for the k-anonymity range query (only the 5-character prefix is sent). */
export async function breachQueryParts(password) {
  const digest = await globalThis.crypto.subtle.digest('SHA-1', new TextEncoder().encode(password));
  const hex = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase();
  return { prefix: hex.slice(0, 5), suffix: hex.slice(5) };
}

export function breachCount(rangeBody, suffix) {
  for (const line of String(rangeBody).split(/\r?\n/)) {
    const [candidate, count] = line.trim().split(':');
    if (candidate === suffix) return Number.parseInt(count, 10) || 0;
  }
  return 0;
}

// ---- CSV import and export ----------------------------------------------

export function parseCsv(textValue) {
  const rows = [];
  let row = [], field = '', quoted = false;
  const input = String(textValue).replace(/^\uFEFF/, '');
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') { field += '"'; index += 1; }
      else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === ',') { row.push(field); field = ''; }
    else if (character === '\n' || character === '\r') {
      if (character === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += character;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(cells => cells.some(cell => cell.trim()));
}

const COLUMN_ALIASES = {
  title: ['name', 'title'],
  url: ['url', 'login_uri', 'website', 'origin'],
  username: ['username', 'login_username', 'login', 'user'],
  password: ['password', 'login_password'],
  notes: ['note', 'notes', 'extra'],
};

/** Import logins from a Chrome, Google Password Manager, Bitwarden or 1Password-style CSV. */
export function importLoginsCsv(textValue, now = Date.now()) {
  const [headerRow, ...rows] = parseCsv(textValue);
  if (!headerRow) throw new Error('The CSV file is empty.');
  const columns = headerRow.map(cell => cell.trim().toLowerCase());
  const indexOf = field => columns.findIndex(column => COLUMN_ALIASES[field].includes(column));
  const positions = Object.fromEntries(Object.keys(COLUMN_ALIASES).map(field => [field, indexOf(field)]));
  if (positions.password < 0) throw new Error('The CSV has no password column.');
  const items = [];
  let skipped = 0;
  for (const cells of rows) {
    const value = field => (positions[field] >= 0 ? cells[positions[field]] || '' : '').trim();
    const draft = { ...newItem('login', now), url: value('url'), username: value('username'), password: cells[positions.password] || '', notes: value('notes') };
    let host = '';
    try { host = new URL(normalizeUrl(draft.url)).hostname; } catch { draft.url = ''; }
    draft.title = value('title') || host || draft.username || 'Imported login';
    try { items.push(validateItem(draft, now)); } catch { skipped += 1; }
  }
  return { items, skipped };
}

function csvCell(value) {
  const textValue = String(value ?? '');
  return /[",\r\n]/.test(textValue) || /^[=+\-@]/.test(textValue) ? `"${textValue.replace(/"/g, '""')}"` : textValue;
}

/** Plaintext export in Chrome's column order, so it can be re-imported anywhere. */
export function exportLoginsCsv(items) {
  const lines = [['name', 'url', 'username', 'password', 'note'].join(',')];
  for (const item of items) {
    if (item.type !== 'login') continue;
    lines.push([item.title, item.url, item.username, item.password, item.notes].map(csvCell).join(','));
  }
  return `${lines.join('\r\n')}\r\n`;
}

export function emergencyKitText({ secretKey, vaultId, createdAt }) {
  return [
    'NEXUS VAULT EMERGENCY KIT',
    '',
    `Secret Key: ${secretKey}`,
    `Vault ID:   ${vaultId}`,
    `Created:    ${new Date(createdAt).toISOString().slice(0, 10)}`,
    '',
    'Master password: ______________________________ (write it here by hand)',
    '',
    'You need BOTH your master password and this Secret Key to open your vault',
    'on a new device. Nobody else has them, so nobody can recover your vault',
    'if both are lost. Print this page or keep it somewhere safe and offline.',
    '',
  ].join('\r\n');
}
