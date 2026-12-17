import {
  createVault, unlockVault, changeMasterPassword, encryptItem, decryptItem,
  normalizeSecretKey, validateHeader, MIN_MASTER_PASSWORD_LENGTH,
} from './vault-crypto.js';
import {
  ITEM_TYPES, newItem, validateItem, matchLogins, mergeEnvelopes, differsFrom, pushSnapshot,
  generatePassword, passwordStrength, reusedPasswordIds, breachQueryParts, breachCount,
  importLoginsCsv, exportLoginsCsv, emergencyKitText,
} from './vault-model.js';
import { getDriveToken, dropDriveToken, downloadVault, uploadVault, withBackoff } from './vault-drive.js';
import { fillCredentials } from './vault-fill.js';

const $ = id => document.getElementById(id);
const KEYS = { envelope: 'nexusVault.envelope', secret: 'nexusVault.secretKey', snapshots: 'nexusVault.snapshots', fileId: 'nexusVault.driveFileId', settings: 'nexusVault.settings' };
const CLIPBOARD_CLEAR_MS = 30000;

// In-memory state. The vault key and decrypted items exist only while unlocked.
let envelope = null;      // { header, revision, items: [encrypted records] }
let secretKey = null;
let vaultKey = null;
let items = [];           // decrypted, non-deleted items
let editing = null;
let lockTimer = null;
let settings = { autoLockMinutes: 5 };
let activeTabUrl = '';
let pendingKit = null;

const storage = chrome.storage.local;
const status = message => { $('vault-status').textContent = message || ''; };

function show(view) {
  for (const id of ['setup-view', 'kit-view', 'locked-view', 'vault-view']) $(id).hidden = id !== view;
}

async function load() {
  const stored = await storage.get(Object.values(KEYS));
  envelope = stored[KEYS.envelope] || null;
  secretKey = stored[KEYS.secret] || null;
  settings = { ...settings, ...(stored[KEYS.settings] || {}) };
  $('auto-lock').value = String(settings.autoLockMinutes);
  if (!envelope || !secretKey) show('setup-view');
  else show('locked-view');
}

async function persist(nextEnvelope) {
  envelope = nextEnvelope;
  await storage.set({ [KEYS.envelope]: envelope });
}

async function decryptAll() {
  const live = envelope.items.filter(record => !record.deleted);
  items = await Promise.all(live.map(record => decryptItem(vaultKey, envelope.header.vaultId, record)));
}

function lock(message = 'Vault locked.') {
  vaultKey = null;
  items = [];
  editing = null;
  $('item-form').hidden = true;
  $('item-list').replaceChildren();
  clearTimeout(lockTimer);
  if (envelope && secretKey) show('locked-view');
  status(message);
}

function touch() {
  clearTimeout(lockTimer);
  if (vaultKey) lockTimer = setTimeout(() => lock('Locked after inactivity.'), settings.autoLockMinutes * 60000);
}
for (const name of ['pointerdown', 'keydown']) document.addEventListener(name, touch, { passive: true });

async function openVault(key) {
  vaultKey = key;
  await decryptAll();
  show('vault-view');
  await refreshActiveTab();
  render();
  touch();
}

// ---- Create, restore, unlock --------------------------------------------

$('create-password').addEventListener('input', () => {
  const strength = passwordStrength($('create-password').value);
  $('create-strength').textContent = `Strength: ${strength.label}. Use at least ${MIN_MASTER_PASSWORD_LENGTH} characters.`;
});

$('create-form').addEventListener('submit', async event => {
  event.preventDefault();
  const password = $('create-password').value;
  if (password !== $('create-confirm').value) return status('The two master passwords do not match.');
  if (passwordStrength(password).weak) return status('Choose a stronger master password. A short sentence of four or more words works well.');
  try {
    status('Creating your vault…');
    const created = await createVault(password);
    $('create-form').reset();
    secretKey = created.secretKey;
    await storage.set({ [KEYS.secret]: secretKey });
    await persist({ header: created.header, revision: 1, items: [] });
    pendingKit = created.vaultKey;
    $('kit-secret').textContent = secretKey;
    show('kit-view');
    status('');
  } catch (error) { status(error.message); }
});

function downloadText(name, textValue, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([textValue], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function downloadKit() {
  downloadText('Nexus-Vault-Emergency-Kit.txt', emergencyKitText({ secretKey, vaultId: envelope.header.vaultId, createdAt: envelope.header.createdAt }));
}
$('kit-download').addEventListener('click', downloadKit);
$('show-kit').addEventListener('click', downloadKit);
$('kit-confirm').addEventListener('change', () => { $('kit-done').disabled = !$('kit-confirm').checked; });
$('kit-done').addEventListener('click', async () => {
  $('kit-secret').textContent = '';
  const key = pendingKit;
  pendingKit = null;
  await openVault(key);
  status('Your vault is ready. Turn on Google Drive sync under Sync, backup and settings.');
});

async function restore(remote) {
  const candidate = normalizeSecretKey($('restore-secret').value);
  validateHeader(remote.header);
  const key = await unlockVault(remote.header, $('restore-password').value, candidate);
  secretKey = candidate;
  await storage.set({ [KEYS.secret]: secretKey });
  await persist(remote);
  $('restore-form').reset();
  await openVault(key);
}

$('restore-form').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    status('Signing in to Google Drive…');
    const token = await getDriveToken(chrome);
    const { fileId, envelope: remote } = await withBackoff(() => downloadVault(token));
    if (!remote) throw new Error('No Nexus Vault was found in this Google account\'s Drive.');
    await storage.set({ [KEYS.fileId]: fileId });
    await restore(remote);
    status('Vault restored from Google Drive.');
  } catch (error) { status(error.message); }
});

$('restore-file').addEventListener('change', async () => {
  const file = $('restore-file').files[0];
  if (!file) return;
  try {
    if (!$('restore-secret').value || !$('restore-password').value) throw new Error('Enter your Secret Key and master password first.');
    if (file.size > 20 * 1024 * 1024) throw new Error('That file is too large to be a vault backup.');
    await restore(JSON.parse(await file.text()));
    status('Vault restored from the backup file.');
  } catch (error) { status(error instanceof SyntaxError ? 'That file is not a Nexus Vault backup.' : error.message); }
  $('restore-file').value = '';
});

$('unlock-form').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    status('Unlocking…');
    const key = await unlockVault(envelope.header, $('unlock-password').value, secretKey);
    $('unlock-form').reset();
    await openVault(key);
    status('');
  } catch (error) { status(error.message); }
});
$('lock').addEventListener('click', () => lock());

// ---- Listing ------------------------------------------------------------

async function refreshActiveTab() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    activeTabUrl = tab?.url || '';
  } catch { activeTabUrl = ''; }
}
chrome.tabs?.onActivated?.addListener(() => refreshActiveTab().then(() => vaultKey && render()));
chrome.tabs?.onUpdated?.addListener((_id, change) => { if (change.url) refreshActiveTab().then(() => vaultKey && render()); });

function subtitle(item) {
  if (item.type === 'login') return [item.username, item.url && new URL(item.url).hostname].filter(Boolean).join(' · ');
  if (item.type === 'card') return item.cardNumber ? `•••• ${item.cardNumber.replace(/\D/g, '').slice(-4)}` : ITEM_TYPES.card;
  if (item.type === 'identity') return item.fullName || item.email || ITEM_TYPES.identity;
  return ITEM_TYPES[item.type];
}

function button(label, onClick, title) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  if (title) element.setAttribute('aria-label', title);
  element.addEventListener('click', onClick);
  return element;
}

function render() {
  const query = $('search').value.trim().toLowerCase();
  const filter = $('filter').value;
  const reused = reusedPasswordIds(items);
  const matches = new Set(matchLogins(items, activeTabUrl).map(item => item.id));
  let list = items.filter(item => !query || [item.title, item.username, item.url, item.notes, item.fullName, item.email]
    .some(value => value && value.toLowerCase().includes(query)));
  if (filter === 'tab') list = matchLogins(list, activeTabUrl);
  else if (filter === 'weak') list = list.filter(item => item.type === 'login' && (reused.has(item.id) || passwordStrength(item.password).weak));
  else if (filter !== 'all') list = list.filter(item => item.type === filter);
  if (filter !== 'tab') list.sort((a, b) => Number(matches.has(b.id)) - Number(matches.has(a.id)) || a.title.localeCompare(b.title));

  const rows = list.map(item => {
    const row = document.createElement('li');
    const main = document.createElement('span');
    main.className = 'item-main';
    const title = document.createElement('span');
    title.className = 'item-title';
    title.textContent = item.title;
    if (matches.has(item.id)) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'this site';
      title.append(badge);
    }
    if (item.type === 'login' && (reused.has(item.id) || passwordStrength(item.password).weak)) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = reused.has(item.id) ? 'reused' : 'weak';
      title.append(badge);
    }
    const sub = document.createElement('span');
    sub.className = 'item-sub';
    sub.textContent = subtitle(item);
    main.append(title, sub);
    row.append(main);
    if (item.type === 'login') {
      if (item.username) row.append(button('Copy user', () => copy(item.username, 'Username'), `Copy username for ${item.title}`));
      if (item.password) row.append(button('Copy password', () => copy(item.password, 'Password'), `Copy password for ${item.title}`));
      if (item.password && matches.has(item.id)) row.append(button('Fill', () => fill(item), `Fill ${item.title} into the current tab`));
    }
    row.append(button('Edit', () => edit(item), `Edit ${item.title}`));
    return row;
  });
  if (!rows.length) {
    const empty = document.createElement('li');
    empty.textContent = items.length ? 'No items match.' : 'No items yet. Choose New item or import a CSV.';
    rows.push(empty);
  }
  $('item-list').replaceChildren(...rows);
  $('vault-title').textContent = `Your items (${items.length})`;
}
$('search').addEventListener('input', render);
$('filter').addEventListener('change', render);

async function copy(value, label) {
  try {
    await navigator.clipboard.writeText(value);
    status(`${label} copied. The clipboard is cleared in 30 seconds.`);
    setTimeout(async () => {
      try { if (document.hasFocus()) await navigator.clipboard.writeText(''); } catch { /* best effort */ }
    }, CLIPBOARD_CLEAR_MS);
  } catch { status('Could not copy. Click inside the vault first, then try again.'); }
}

async function fill(item) {
  try {
    if (!matchLogins([item], activeTabUrl).length) throw new Error('This login is not saved for the current tab\'s website.');
    // Ask Chrome for access to this one site only, at the moment the user asks to fill.
    // The request comes first so it stays inside the click's user gesture.
    const granted = await chrome.permissions.request({ origins: [`${new URL(activeTabUrl).origin}/*`] });
    if (!granted) throw new Error('Chrome did not allow access to this site, so nothing was filled.');
    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab?.id || tab.url !== activeTabUrl || !matchLogins([item], tab.url).length) throw new Error('The tab changed. Check the page and press Fill again.');
    const [result] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: fillCredentials, args: [item.username, item.password] });
    const outcome = result?.result;
    if (!outcome?.filled) throw new Error('No sign-in fields were found on this page. Use Copy instead.');
    status(outcome.foundPassword ? `Filled ${item.title}. Check the page, then sign in.` : `Filled the username for ${item.title}. Continue, then fill again for the password.`);
  } catch (error) { status(error.message || 'Could not fill this page.'); }
}

// ---- Editing ------------------------------------------------------------

const form = $('item-form');
function applyTypeVisibility() {
  const type = form.elements.type.value;
  for (const element of form.querySelectorAll('[data-for]')) element.hidden = element.dataset.for !== type;
}
form.elements.type.addEventListener('change', applyTypeVisibility);
form.elements.password.addEventListener('input', () => {
  const strength = passwordStrength(form.elements.password.value);
  $('item-strength').textContent = form.elements.password.value ? `Strength: ${strength.label}` : '';
});

function edit(item) {
  editing = item;
  $('item-form-title').textContent = items.some(existing => existing.id === item.id) ? 'Edit item' : 'New item';
  for (const element of form.elements) if (element.name && element.name in item) element.value = item[element.name];
  form.elements.password.type = 'password';
  $('toggle-password').textContent = 'Show';
  $('delete-item').hidden = !items.some(existing => existing.id === item.id);
  form.elements.password.dispatchEvent(new Event('input'));
  applyTypeVisibility();
  form.hidden = false;
  form.elements.title.focus();
}

$('new-item').addEventListener('click', () => {
  const item = newItem('login');
  if (/^https?:/.test(activeTabUrl)) item.url = new URL(activeTabUrl).origin;
  edit(item);
});
$('cancel-edit').addEventListener('click', () => { form.hidden = true; editing = null; });
$('toggle-password').addEventListener('click', () => {
  const hidden = form.elements.password.type === 'password';
  form.elements.password.type = hidden ? 'text' : 'password';
  $('toggle-password').textContent = hidden ? 'Hide' : 'Show';
});
$('generate').addEventListener('click', () => {
  try {
    form.elements.password.value = generatePassword({
      length: Number($('gen-length').value), upper: $('gen-upper').checked, lower: $('gen-lower').checked,
      digits: $('gen-digits').checked, symbols: $('gen-symbols').checked,
    });
    form.elements.password.dispatchEvent(new Event('input'));
  } catch (error) { status(error.message); }
});

async function saveItems(changed, deletedIds = []) {
  const now = Date.now();
  const records = new Map(envelope.items.map(record => [record.id, record]));
  for (const item of changed) records.set(item.id, await encryptItem(vaultKey, envelope.header.vaultId, item));
  for (const id of deletedIds) records.set(id, { id, updatedAt: now, deleted: true });
  await persist({ ...envelope, revision: (envelope.revision || 0) + 1, items: [...records.values()].sort((a, b) => a.id.localeCompare(b.id)) });
  await decryptAll();
  render();
  scheduleSync();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const draft = { ...editing };
    for (const element of form.elements) if (element.name) draft[element.name] = element.value;
    draft.updatedAt = Date.now();
    const item = validateItem(draft);
    await saveItems([item]);
    form.hidden = true;
    editing = null;
    status(`Saved ${item.title}.`);
  } catch (error) { status(error.message); }
});

$('delete-item').addEventListener('click', async () => {
  if (!editing || !confirm(`Delete "${editing.title}"? You can restore it only from a backup.`)) return;
  const title = editing.title;
  await saveItems([], [editing.id]);
  form.hidden = true;
  editing = null;
  status(`Deleted ${title}.`);
});

$('breach-check').addEventListener('click', async () => {
  const password = form.elements.password.value;
  if (!password) return status('Enter a password to check.');
  try {
    const { prefix, suffix } = await breachQueryParts(password);
    const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, { headers: { 'Add-Padding': 'true' } });
    if (!response.ok) throw new Error();
    const count = breachCount(await response.text(), suffix);
    status(count ? `This password appears in ${count.toLocaleString()} known breaches. Change it.` : 'This password was not found in known breaches.');
  } catch { status('The breach check service could not be reached.'); }
});

// ---- Sync, backup, settings ---------------------------------------------

let syncTimer = null;
function scheduleSync() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync({ interactive: false }).catch(() => {}), 5000);
}

async function sync({ interactive = true } = {}) {
  const token = await getDriveToken(chrome, { interactive });
  try {
    const stored = await storage.get([KEYS.fileId, KEYS.snapshots]);
    const { fileId, envelope: remote } = await withBackoff(() => downloadVault(token));
    if (remote) validateHeader(remote.header);
    const { envelope: merged } = mergeEnvelopes(envelope, remote);
    if (differsFrom(merged, envelope)) {
      await storage.set({ [KEYS.snapshots]: pushSnapshot(stored[KEYS.snapshots], envelope) });
      await persist(merged);
      // A newer header (master password changed on another device) wraps the same vault key.
      if (vaultKey) { await decryptAll(); render(); }
    }
    let id = fileId || stored[KEYS.fileId] || null;
    if (!remote || differsFrom(merged, remote)) id = await withBackoff(() => uploadVault(token, merged, fileId));
    await storage.set({ [KEYS.fileId]: id });
    $('sync-status').textContent = `Synced with Google Drive at ${new Date().toLocaleTimeString()}.`;
  } catch (error) {
    if (error.code === 'auth') await dropDriveToken(chrome, token);
    throw error;
  }
}

$('sync').addEventListener('click', async () => {
  $('sync-status').textContent = 'Syncing…';
  try { await sync(); } catch (error) { $('sync-status').textContent = error.message; }
});

$('export-backup').addEventListener('click', () => {
  downloadText(`nexus-vault-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(envelope), 'application/json');
  status('Encrypted backup downloaded. You need your master password and Secret Key to open it.');
});

$('export-csv').addEventListener('click', () => {
  if (!confirm('The CSV file will contain your passwords in plain text. Anyone who opens it can read them. Export anyway?')) return;
  downloadText(`nexus-vault-logins-${new Date().toISOString().slice(0, 10)}.csv`, exportLoginsCsv(items), 'text/csv');
  status('CSV exported. Delete it once you have imported it elsewhere.');
});

$('import-csv').addEventListener('change', async () => {
  const file = $('import-csv').files[0];
  $('import-csv').value = '';
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('That CSV file is too large.');
    const { items: imported, skipped } = importLoginsCsv(await file.text());
    const existing = new Set(items.map(item => `${item.url}\n${item.username}\n${item.password}`));
    const fresh = imported.filter(item => !existing.has(`${item.url}\n${item.username}\n${item.password}`));
    await saveItems(fresh);
    status(`Imported ${fresh.length} login(s). ${imported.length - fresh.length} duplicate(s) and ${skipped} unreadable row(s) skipped. Delete the CSV file now.`);
  } catch (error) { status(error.message); }
});

$('auto-lock').addEventListener('change', async () => {
  settings.autoLockMinutes = Number($('auto-lock').value);
  await storage.set({ [KEYS.settings]: settings });
  touch();
});

$('change-password-form').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    if (passwordStrength($('new-password').value).weak) throw new Error('Choose a stronger new master password.');
    const header = await changeMasterPassword(envelope.header, $('current-password').value, $('new-password').value, secretKey);
    await persist({ ...envelope, header, revision: (envelope.revision || 0) + 1 });
    $('change-password-form').reset();
    scheduleSync();
    status('Master password changed. Other devices will need the new password after they sync.');
  } catch (error) { status(error.message); }
});

load().catch(error => status(error.message));
