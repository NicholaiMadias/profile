// Open Doors Unzip: page controller.
import * as zip from './vendor/zip/zip-core-external.min.js';
import {
  openArchive,
  buildTree,
  folderNameFor,
  formatBytes,
  previewKind,
  ERRORS,
} from './archive.js';
import { createDriveClient, readDriveState, driveFolderUrl, DriveError, WRITE_OUTCOME_UNKNOWN } from './drive.js';
import { GOOGLE_CONFIG } from './config.js';
import {
  OVERWRITE_CHOICES,
  SkippedFileError,
  createOverwritePolicy,
  existingFileHandle,
  isSkippedFileError,
} from './overwrite.js';

const $ = (id) => document.getElementById(id);
const drive = createDriveClient(GOOGLE_CONFIG);

const state = {
  archive: null,
  source: null, // { kind: 'local' | 'drive', name, id?, parents?, resourceKeys? }
  selected: new Set(),
  busy: null, // AbortController while working
  previewUrl: null,
  previewEntry: null,
};

function show(section) {
  for (const id of ['start', 'viewer', 'loading']) $(id).hidden = id !== section;
}

function setLoading(text) {
  $('loading-text').textContent = text;
  show('loading');
}

function notice(message, tone = 'info') {
  const el = $('notice');
  if (!message) {
    el.hidden = true;
    return;
  }
  el.textContent = message;
  el.dataset.tone = tone;
  el.hidden = false;
}

function friendlyError(error) {
  if (error instanceof DriveError) {
    if (error.status === 404) return 'Google Drive could not find that file, or this app was not given access to it.';
    if (error.status === 403 && /appNotAuthorizedToFile|insufficientFilePermissions|insufficientPermissions/.test(error.reason)) {
      return 'This app does not have permission to use that file or folder in Google Drive.';
    }
    if (error.status === 403 && /cannotDownloadFile|downloadQuotaExceeded/.test(error.reason)) {
      return 'Google Drive does not allow this file to be downloaded right now.';
    }
    if (error.status === 403 && /storageQuotaExceeded/.test(error.reason)) {
      return 'Your Google Drive is full, so the files could not be saved.';
    }
    return error.message;
  }
  return error?.message || String(error);
}

function updateAccount() {
  $('account').hidden = !drive.signedIn;
}

// ---------- Opening archives ----------

async function openBlob(blob, source) {
  await closeArchive();
  setLoading(`Reading ${source.name}…`);
  try {
    const archive = await openArchive(zip, blob);
    state.archive = archive;
    state.source = source;
    state.selected = new Set(archive.files.map((e) => e.id));
    renderViewer();
    show('viewer');
    if (archive.summary.encrypted) {
      notice('Some files in this zip are password protected. Enter the password to preview or extract them.', 'warn');
      askPassword();
    } else if (archive.summary.suspicious) {
      notice('Some files expand to a very large size compared with the zip. They are skipped to protect your device.', 'warn');
    }
  } catch (error) {
    show('start');
    alertError(`Couldn't open ${source.name}. ${friendlyError(error)}`);
  }
}

async function openLocalFile(file) {
  if (!file) return;
  await openBlob(file, { kind: 'local', name: file.name });
}

async function openDriveFile(id, resourceKeys = {}) {
  setLoading('Connecting to Google Drive…');
  try {
    await drive.signIn({ hint: launchState?.userId });
    updateAccount();
    const meta = await drive.getMetadata(id, resourceKeys);
    setLoading(`Downloading ${meta.name} from Google Drive…`);
    const blob = await drive.download(id, resourceKeys);
    await openBlob(blob, { kind: 'drive', id, name: meta.name, parents: meta.parents || [], resourceKeys });
  } catch (error) {
    show('start');
    alertError(friendlyError(error));
  }
}

async function closeArchive() {
  closePreview();
  if (state.archive) await state.archive.close().catch(() => {});
  state.archive = null;
  state.source = null;
  state.selected.clear();
  $('result').hidden = true;
  notice('');
}

function alertError(message) {
  const el = document.createElement('p');
  el.className = 'error-banner';
  el.setAttribute('role', 'alert');
  el.textContent = message;
  const start = $('start');
  start.querySelector('.error-banner')?.remove();
  start.prepend(el);
}

// ---------- Rendering ----------

function renderViewer() {
  const { archive, source } = state;
  $('archive-name').textContent = source.name;
  const s = archive.summary;
  const parts = [
    `${s.fileCount} ${s.fileCount === 1 ? 'file' : 'files'}`,
    s.folderCount ? `${s.folderCount} ${s.folderCount === 1 ? 'folder' : 'folders'}` : null,
    `${formatBytes(s.totalSize)} unzipped`,
    s.encrypted ? 'password protected' : null,
    source.kind === 'drive' ? 'from Google Drive' : 'from this device',
  ].filter(Boolean);
  $('archive-summary').textContent = parts.join(' · ');
  $('extract-drive').hidden = !drive.configured();
  $('unlock').hidden = !(s.encrypted && !archive.hasPassword);
  renderTree();
  updateSelection();
}

function fileRow(entry) {
  const li = document.createElement('li');
  li.className = 'file';
  const label = document.createElement('label');
  label.className = 'check';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = state.selected.has(entry.id);
  box.dataset.entry = String(entry.id);
  box.setAttribute('aria-label', `Select ${entry.name}`);
  label.append(box);

  const name = document.createElement('button');
  name.type = 'button';
  name.className = 'file-name';
  name.textContent = entry.name;
  name.title = entry.path;
  name.addEventListener('click', () => openPreview(entry));

  const meta = document.createElement('span');
  meta.className = 'file-meta muted';
  meta.textContent = [
    formatBytes(entry.size),
    entry.modified ? entry.modified.toLocaleDateString() : '',
  ].filter(Boolean).join(' · ');

  li.append(label, name);
  if (entry.encrypted) {
    const lock = document.createElement('span');
    lock.className = 'badge';
    lock.textContent = entry.encryption === 'AES' ? 'Locked (AES)' : 'Locked';
    li.append(lock);
  }
  if (entry.suspicious) {
    const warn = document.createElement('span');
    warn.className = 'badge warn';
    warn.textContent = 'Skipped: too large';
    li.append(warn);
  }
  li.append(meta);
  return li;
}

function folderNode(node) {
  const details = document.createElement('details');
  details.open = true;
  details.className = 'folder';
  const summary = document.createElement('summary');
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.dataset.folder = node.path;
  box.setAttribute('aria-label', `Select everything in ${node.name}`);
  box.addEventListener('click', (event) => event.stopPropagation());
  const title = document.createElement('span');
  title.className = 'folder-name';
  title.textContent = node.name;
  summary.append(box, title);
  details.append(summary, renderNode(node));
  return details;
}

function renderNode(node) {
  const ul = document.createElement('ul');
  const folders = [...node.folders.values()].sort((a, b) => a.name.localeCompare(b.name));
  for (const folder of folders) {
    const li = document.createElement('li');
    li.append(folderNode(folder));
    ul.append(li);
  }
  const files = [...node.files].sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of files) ul.append(fileRow(entry));
  return ul;
}

function renderTree() {
  const tree = buildTree(state.archive.entries);
  const container = $('tree');
  container.replaceChildren(renderNode(tree));
  if (!state.archive.files.length) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'This zip has no files in it.';
    container.append(empty);
  }
}

function entriesUnder(path) {
  return state.archive.files.filter((e) => e.path.startsWith(`${path}/`));
}

function updateSelection() {
  const { archive, selected } = state;
  const total = archive.files.length;
  const count = selected.size;
  const bytes = archive.files.filter((e) => selected.has(e.id)).reduce((sum, e) => sum + e.size, 0);
  $('selection-count').textContent = count ? `${count} of ${total} selected · ${formatBytes(bytes)}` : 'Nothing selected';
  const all = $('select-all');
  all.checked = total > 0 && count === total;
  all.indeterminate = count > 0 && count < total;
  for (const box of $('tree').querySelectorAll('input[data-folder]')) {
    const inside = entriesUnder(box.dataset.folder);
    const picked = inside.filter((e) => selected.has(e.id)).length;
    box.checked = inside.length > 0 && picked === inside.length;
    box.indeterminate = picked > 0 && picked < inside.length;
  }
  for (const box of $('tree').querySelectorAll('input[data-entry]')) {
    box.checked = selected.has(Number(box.dataset.entry));
  }
  const busy = Boolean(state.busy);
  $('download').disabled = busy || count === 0;
  $('extract-drive').disabled = busy || count === 0;
}

// ---------- Password ----------

let passwordResolve = null;

function askPassword(message) {
  const dialog = $('password-dialog');
  $('password-error').hidden = !message;
  if (message) $('password-error').textContent = message;
  $('password-input').value = '';
  if (!dialog.open) dialog.showModal();
  $('password-input').focus();
  return new Promise((resolve) => {
    passwordResolve = resolve;
  });
}

async function submitPassword(event) {
  event.preventDefault();
  const value = $('password-input').value;
  if (!value) return;
  $('password-submit').disabled = true;
  try {
    const ok = await state.archive.verifyPassword(value);
    if (!ok) {
      $('password-error').textContent = "That password didn't work. Check it and try again.";
      $('password-error').hidden = false;
      $('password-input').select();
      return;
    }
    $('password-dialog').close();
    notice('Unlocked. You can preview and extract every file now.', 'ok');
    $('unlock').hidden = true;
    passwordResolve?.(true);
    passwordResolve = null;
  } catch (error) {
    $('password-error').textContent = friendlyError(error);
    $('password-error').hidden = false;
  } finally {
    $('password-submit').disabled = false;
  }
}

function cancelPassword() {
  $('password-dialog').close();
  passwordResolve?.(false);
  passwordResolve = null;
}

async function ensureUnlocked(entries) {
  if (!entries.some((e) => e.encrypted) || state.archive.hasPassword) return true;
  return askPassword();
}

// ---------- Preview ----------

function closePreview() {
  if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
  state.previewUrl = null;
  state.previewEntry = null;
  if ($('preview-dialog').open) $('preview-dialog').close();
  $('preview-body').replaceChildren();
}

async function openPreview(entry) {
  if (!(await ensureUnlocked([entry]))) return;
  closePreview();
  state.previewEntry = entry;
  $('preview-title').textContent = entry.name;
  const body = $('preview-body');
  const kind = previewKind(entry.name);
  const dialog = $('preview-dialog');
  dialog.showModal();
  const status = document.createElement('p');
  status.className = 'muted';
  status.textContent = 'Loading preview…';
  body.replaceChildren(status);
  try {
    if (kind === 'none') {
      status.textContent = `There's no preview for this kind of file (${formatBytes(entry.size)}). You can download or extract it.`;
      return;
    }
    if (kind === 'text') {
      const pre = document.createElement('pre');
      pre.textContent = await state.archive.readText(entry);
      body.replaceChildren(pre);
      return;
    }
    const blob = await state.archive.readEntry(entry);
    state.previewUrl = URL.createObjectURL(blob);
    let el;
    if (kind === 'image') {
      el = document.createElement('img');
      el.alt = entry.name;
    } else if (kind === 'pdf') {
      el = document.createElement('iframe');
      el.title = entry.name;
    } else {
      el = document.createElement(kind);
      el.controls = true;
    }
    el.src = state.previewUrl;
    body.replaceChildren(el);
  } catch (error) {
    status.textContent = friendlyError(error);
  }
}

// ---------- Extraction ----------

function selectedEntries() {
  return state.archive.files.filter((e) => state.selected.has(e.id));
}

function startWork(label) {
  state.busy = new AbortController();
  $('progress').hidden = false;
  $('result').hidden = true;
  $('progress-text').textContent = label;
  $('progress-bar').value = 0;
  updateSelection();
  return state.busy.signal;
}

function endWork() {
  state.busy = null;
  $('progress').hidden = true;
  updateSelection();
}

function progressHandler(verb) {
  return ({ doneFiles, totalFiles, doneBytes, totalBytes, entry }) => {
    const pct = totalBytes ? Math.min(100, Math.round((doneBytes / totalBytes) * 100)) : Math.round((doneFiles / totalFiles) * 100);
    $('progress-bar').value = pct;
    $('progress-text').textContent = `${verb} ${Math.min(doneFiles + 1, totalFiles)} of ${totalFiles}: ${entry.name}`;
  };
}

function showResult(nodes, tone = 'ok') {
  const el = $('result');
  el.dataset.tone = tone;
  el.replaceChildren(...nodes);
  el.hidden = false;
}

function failureList(allFailed) {
  const isUnconfirmed = ({ error }) =>
    error.reason === WRITE_OUTCOME_UNKNOWN || error.cause?.reason === WRITE_OUTCOME_UNKNOWN;
  const unconfirmed = allFailed.filter(isUnconfirmed);
  const failed = allFailed.filter((f) => !isSkippedFileError(f.error) && !isUnconfirmed(f));
  const skipped = allFailed.filter((f) => isSkippedFileError(f.error));
  const nodes = [];
  if (unconfirmed.length) {
    const p = document.createElement('p');
    p.textContent = `Drive could not confirm ${unconfirmed.length} ${unconfirmed.length === 1 ? 'file' : 'files'}: ` +
      unconfirmed.slice(0, 5).map((f) => f.entry.path).join('; ') +
      (unconfirmed.length > 5 ? '…' : '') +
      '. Inspect the destination for existing or partial output before retrying.';
    nodes.push(p);
  }
  if (failed.length) {
    const p = document.createElement('p');
    p.textContent = `${failed.length} ${failed.length === 1 ? 'file was' : 'files were'} skipped: ` +
    failed.slice(0, 5).map((f) => `${f.entry.name} (${f.error.message})`).join('; ') +
    (failed.length > 5 ? '…' : '');
    nodes.push(p);
  }
  if (skipped.length) {
    const p = document.createElement('p');
    p.textContent = `${skipped.length} existing ${skipped.length === 1 ? 'file was' : 'files were'} kept and not replaced: ` +
      skipped.slice(0, 5).map((f) => f.entry.path).join('; ') +
      (skipped.length > 5 ? '…' : '');
    nodes.push(p);
  }
  return nodes;
}

// Ask before replacing a file that already exists in the destination folder.
function askOverwrite(path) {
  const dialog = $('overwrite-dialog');
  $('overwrite-path').textContent = path;
  const previousFocus = document.activeElement;
  return new Promise((resolve) => {
    let choice = OVERWRITE_CHOICES.CANCEL;
    const buttons = dialog.querySelectorAll('[data-choice]');
    const onClick = (event) => {
      choice = event.currentTarget.dataset.choice;
      dialog.close();
    };
    const onKeydown = (event) => {
      // Keep keyboard focus inside the prompt while it is open.
      if (event.key !== 'Tab') return;
      const list = [...buttons];
      const index = list.indexOf(document.activeElement);
      const next = event.shiftKey ? index - 1 : index + 1;
      if (index === -1 || next < 0 || next >= list.length) {
        event.preventDefault();
        list[event.shiftKey ? list.length - 1 : 0].focus();
      }
    };
    const onClose = () => {
      dialog.removeEventListener('close', onClose);
      dialog.removeEventListener('keydown', onKeydown);
      for (const b of buttons) b.removeEventListener('click', onClick);
      if (previousFocus && typeof previousFocus.focus === 'function' && previousFocus !== document.body) {
        previousFocus.focus();
      }
      resolve(choice);
    };
    for (const b of buttons) b.addEventListener('click', onClick);
    dialog.addEventListener('keydown', onKeydown);
    dialog.addEventListener('close', onClose);
    dialog.returnValue = '';
    dialog.showModal();
    // Start on the safe choice, so pressing Enter by accident never replaces a file.
    $('overwrite-skip').focus();
  });
}

function triggerDownload(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function writeToDirectory(dirHandle, entry, blob, overwrite) {
  let dir = dirHandle;
  for (const part of entry.path.split('/').slice(0, -1)) {
    dir = await dir.getDirectoryHandle(part, { create: true });
  }
  // If a file with this name is already there, ask before replacing it.
  // Only NotFoundError means the name is free; any other error is rethrown.
  if (await existingFileHandle(dir, entry.name)) {
    if ((await overwrite.decide(entry.path)) === 'skip') throw new SkippedFileError(entry.path);
  }
  const file = await dir.getFileHandle(entry.name, { create: true });
  const writable = await file.createWritable();
  await writable.write(blob);
  await writable.close();
}

async function downloadSelected() {
  const entries = selectedEntries();
  if (!entries.length || !(await ensureUnlocked(entries))) return;
  if (entries.length === 1) {
    const signal = startWork(`Preparing ${entries[0].name}…`);
    try {
      const blob = await state.archive.readEntry(entries[0], { signal });
      triggerDownload(blob, entries[0].name);
    } catch (error) {
      showResult([text(friendlyError(error))], 'error');
    } finally {
      endWork();
    }
    return;
  }

  let write;
  let where = 'your Downloads folder';
  let toFolder = false;
  const overwrite = createOverwritePolicy(askOverwrite);
  if ('showDirectoryPicker' in window) {
    try {
      const root = await window.showDirectoryPicker({ mode: 'readwrite', id: 'open-doors-unzip' });
      const folder = await root.getDirectoryHandle(folderNameFor(state.source.name), { create: true });
      write = (entry, blob) => writeToDirectory(folder, entry, blob, overwrite);
      toFolder = true;
      where = `the folder “${folder.name}” on this device`;
    } catch (error) {
      if (error?.name === 'AbortError') return;
      write = null;
    }
  }
  if (!write) {
    if (!confirm(`Your browser will download ${entries.length} files one by one, without their folders. Continue?`)) return;
    write = async (entry, blob) => {
      triggerDownload(blob, entry.name);
      await new Promise((r) => setTimeout(r, 250));
    };
  }

  const signal = startWork('Extracting…');
  try {
    const { extracted, failed } = await state.archive.extract(entries, write, {
      signal,
      onProgress: progressHandler('Extracting'),
      continueOnError: true,
    });
    const failures = failureList(failed);
    showResult([text(`Saved ${extracted} ${extracted === 1 ? 'file' : 'files'} to ${where}.`), ...failures], failures.length ? 'warn' : 'ok');
  } catch (error) {
    const nodes = [text(friendlyError(error))];
    if (toFolder && error.code === ERRORS.CANCELLED) {
      nodes.push(text(`Files saved to ${where} before it stopped were kept, including any that replaced existing files.`));
    }
    showResult(nodes, error.code === ERRORS.CANCELLED ? 'warn' : 'error');
  } finally {
    endWork();
  }
}

function text(value) {
  const p = document.createElement('p');
  p.textContent = value;
  return p;
}

function chooseDestination(canUseParent) {
  const dialog = $('destination-dialog');
  $('destination-folder-name').textContent = folderNameFor(state.source.name);
  $('destination-beside-row').hidden = !canUseParent;
  $('destination-pick-row').hidden = !(GOOGLE_CONFIG.apiKey && GOOGLE_CONFIG.appId);
  const radios = dialog.querySelectorAll('input[name="destination"]');
  for (const r of radios) r.checked = r.value === (canUseParent ? 'beside' : 'root');
  dialog.returnValue = '';
  dialog.showModal();
  return new Promise((resolve) => {
    const onClose = () => {
      dialog.removeEventListener('close', onClose);
      resolve(dialog.returnValue === 'ok' ? [...radios].find((r) => r.checked)?.value || null : null);
    };
    dialog.addEventListener('close', onClose);
  });
}

async function extractToDrive() {
  const entries = selectedEntries();
  if (!entries.length || !(await ensureUnlocked(entries))) return;
  try {
    await drive.signIn({ hint: launchState?.userId });
    updateAccount();
  } catch (error) {
    showResult([text(friendlyError(error))], 'error');
    return;
  }

  const parentId = state.source.kind === 'drive' ? state.source.parents?.[0] : null;
  const canUseParent = Boolean(parentId) && (await drive.canWriteTo(parentId));
  const choice = await chooseDestination(canUseParent);
  if (!choice) return;
  let targetParent = 'root';
  let targetLabel = 'My Drive';
  if (choice === 'beside') {
    targetParent = parentId;
    targetLabel = 'the same folder as the zip';
  } else if (choice === 'pick') {
    try {
      const picked = await drive.pick('folder');
      if (!picked) return;
      targetParent = picked.id;
      targetLabel = `“${picked.name}”`;
    } catch (error) {
      showResult([text(friendlyError(error))], 'error');
      return;
    }
  }

  const signal = startWork('Creating the folder in Google Drive…');
  let folder;
  try {
    folder = await drive.createFolder(folderNameFor(state.source.name), targetParent);
    const { extracted, failed } = await state.archive.extract(entries, drive.folderWriter(folder.id), {
      signal,
      onProgress: progressHandler('Saving'),
      continueOnError: true,
    });
    const link = document.createElement('a');
    link.href = driveFolderUrl(folder.id);
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = `Open “${folder.name}” in Google Drive`;
    const p = text(`Saved ${extracted} ${extracted === 1 ? 'file' : 'files'} to a new folder in ${targetLabel}. `);
    p.append(link);
    showResult([p, ...failureList(failed)], failed.length ? 'warn' : 'ok');
  } catch (error) {
    const nodes = [text(friendlyError(error))];
    if (folder) {
      const link = document.createElement('a');
      link.href = driveFolderUrl(folder.id);
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'See what was saved before it stopped';
      nodes.push(link);
    } else if (error.reason === WRITE_OUTCOME_UNKNOWN) {
      const link = document.createElement('a');
      link.href = targetParent === 'root' ? 'https://drive.google.com/drive/my-drive' : driveFolderUrl(targetParent);
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = 'Check the selected Drive destination';
      nodes.push(link);
    }
    showResult(nodes, error.code === ERRORS.CANCELLED ? 'warn' : 'error');
  } finally {
    endWork();
  }
}

// ---------- Wiring ----------

const launchState = readDriveState();

function wire() {
  const dropZone = $('drop-zone');
  const input = $('file-input');
  dropZone.addEventListener('click', () => input.click());
  dropZone.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      input.click();
    }
  });
  input.addEventListener('change', () => {
    openLocalFile(input.files?.[0]);
    input.value = '';
  });
  for (const type of ['dragenter', 'dragover']) {
    document.addEventListener(type, (event) => {
      event.preventDefault();
      dropZone.classList.add('dragging');
    });
  }
  for (const type of ['dragleave', 'drop']) {
    document.addEventListener(type, () => dropZone.classList.remove('dragging'));
  }
  document.addEventListener('drop', (event) => {
    event.preventDefault();
    const file = event.dataTransfer?.files?.[0];
    if (file) openLocalFile(file);
  });

  $('pick-drive').hidden = !(drive.configured() && GOOGLE_CONFIG.apiKey && GOOGLE_CONFIG.appId);
  const driveStatus = $('drive-setup-status');
  driveStatus.hidden = !$('pick-drive').hidden;
  driveStatus.textContent = drive.configured() ? 'The Google Drive chooser needs publisher configuration. Local extraction is available.' : 'Google Drive preview and extraction are not configured for this deployment. You can still open and extract local ZIP files.';
  $('pick-drive').addEventListener('click', async () => {
    try {
      const picked = await drive.pick('zip');
      updateAccount();
      if (picked) await openDriveFile(picked.id, picked.resourceKey ? { [picked.id]: picked.resourceKey } : {});
    } catch (error) {
      alertError(friendlyError(error));
    }
  });

  $('sign-out').addEventListener('click', () => {
    drive.signOut();
    updateAccount();
  });
  $('open-another').addEventListener('click', async () => {
    await closeArchive();
    show('start');
  });

  $('select-all').addEventListener('change', (event) => {
    state.selected = event.target.checked ? new Set(state.archive.files.map((e) => e.id)) : new Set();
    updateSelection();
  });
  $('tree').addEventListener('change', (event) => {
    const box = event.target;
    if (box.dataset.entry !== undefined) {
      const id = Number(box.dataset.entry);
      if (box.checked) state.selected.add(id);
      else state.selected.delete(id);
    } else if (box.dataset.folder !== undefined) {
      for (const e of entriesUnder(box.dataset.folder)) {
        if (box.checked) state.selected.add(e.id);
        else state.selected.delete(e.id);
      }
    }
    updateSelection();
  });

  $('unlock').addEventListener('click', () => askPassword());
  $('password-form').addEventListener('submit', submitPassword);
  $('password-cancel').addEventListener('click', cancelPassword);
  $('password-dialog').addEventListener('cancel', (event) => {
    event.preventDefault();
    cancelPassword();
  });
  $('password-toggle').addEventListener('click', () => {
    const field = $('password-input');
    const showing = field.type === 'text';
    field.type = showing ? 'password' : 'text';
    $('password-toggle').textContent = showing ? 'Show' : 'Hide';
    $('password-toggle').setAttribute('aria-pressed', String(!showing));
  });

  $('destination-cancel').addEventListener('click', () => $('destination-dialog').close('cancel'));

  $('preview-close').addEventListener('click', closePreview);
  $('preview-dialog').addEventListener('close', () => {
    if (state.previewUrl) URL.revokeObjectURL(state.previewUrl);
    state.previewUrl = null;
  });
  $('preview-download').addEventListener('click', async () => {
    const entry = state.previewEntry;
    if (!entry) return;
    try {
      triggerDownload(await state.archive.readEntry(entry), entry.name);
    } catch (error) {
      $('preview-body').replaceChildren(text(friendlyError(error)));
    }
  });

  $('download').addEventListener('click', downloadSelected);
  $('extract-drive').addEventListener('click', extractToDrive);
  $('cancel').addEventListener('click', () => state.busy?.abort());

  // Opened from Drive's "Open with" menu.
  if (launchState?.ids?.length && drive.configured()) {
    $('drive-launch').hidden = false;
    $('drive-launch-text').textContent =
      launchState.ids.length > 1
        ? `You chose ${launchState.ids.length} files in Google Drive. The first one will open.`
        : 'Ready to open your file from Google Drive.';
    $('drive-launch-button').addEventListener('click', () =>
      openDriveFile(launchState.ids[0], launchState.resourceKeys)
    );
    $('drive-launch-button').focus();
  } else if (launchState?.action === 'create') {
    $('pick-drive').focus();
  }

  // Opened from the computer's "Open with" menu after installing the app.
  if ('launchQueue' in window) {
    window.launchQueue.setConsumer(async (params) => {
      const handle = params.files?.[0];
      if (handle) openLocalFile(await handle.getFile());
    });
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Scope /unzip needs the Service-Worker-Allowed header set in vercel.json.
    navigator.serviceWorker.register('/unzip/sw.js', { scope: '/unzip' }).catch(() => {});
  }
}

zip.configure({ maxWorkers: 2 });
wire();
show('start');
