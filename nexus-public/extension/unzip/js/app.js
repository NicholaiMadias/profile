import { CONFIG } from './config.js';
import { openArchive, LocalSource, makeZip, sampleArchive, ArchiveError } from './archive.js';
import * as drive from './drive.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const plural = (n, w) => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
const PAGE = 300;
const APP = document.title;

let S = null;       // the open archive
let opening = 0;    // bumps to discard stale loads
let job = null;     // running save

/* ---------- views ---------- */
function show(view) {
  for (const v of ['home', 'loading', 'error', 'archive']) $('view-' + v).hidden = v !== view;
  if (view === 'home') document.title = APP;
}
function size(n) {
  if (n == null) return '';
  if (n < 1000) return `${n} B`;
  const u = ['KB', 'MB', 'GB', 'TB']; let i = -1;
  do { n /= 1000; i++; } while (n >= 999.5 && i < 3);
  return `${n < 10 ? n.toFixed(1) : Math.round(n)} ${u[i]}`;
}
const day = d => d && !isNaN(d) ? d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';

function fail(e, retry) {
  if (e?.name === 'AbortError') return;
  if (!e?.code) console.error(e);
  $('err-title').textContent = e?.code === 'popup' || e?.code === 'auth' ? 'Google Drive isn’t connected' : 'We couldn’t open that file';
  $('err-text').textContent = e?.code ? e.message : 'Something went wrong while opening it. Please try again.';
  const b = $('err-action');
  b.hidden = !retry;
  if (retry) { b.textContent = retry.label; b.onclick = retry.run; }
  show('error');
}

/* ---------- opening ---------- */
async function open(getSource, name, retry) {
  if (job?.running) { pulseJob(); return; }
  const me = ++opening;
  closeArchive();
  $('load-title').textContent = name ? `Opening ${name}` : 'Opening your file';
  $('load-detail').textContent = '';
  $('load-bar').className = 'busy'; $('load-bar').style.width = '';
  show('loading');
  try {
    const source = await getSource();
    if (me !== opening) return;
    $('load-title').textContent = `Opening ${source.name}`;
    const a = await openArchive(source, {
      onProgress(got, total) {
        if (me !== opening) return;
        $('load-bar').className = ''; $('load-bar').style.width = `${got / total * 100}%`;
        $('load-detail').textContent = `${size(got)} of ${size(total)}`;
      },
      askPassword: check => me === opening ? askPassword(check) : false,
    });
    if (me !== opening) { a.close(); return; }
    start(a, source);
  } catch (e) { if (me === opening) e.name === 'AbortError' ? show('home') : fail(e, retry); }
}
const openLocal = file => open(async () => new LocalSource(file), file.name);

function closeArchive() { S?.archive.close(); S = null; $('job').hidden = true; job = null; }

function start(archive, source) {
  // Build folders, including ones the archive only implies through file paths.
  const folders = new Map([['', { path: '', name: '', folders: new Set(), files: [], junk: false }]]);
  const folder = (path, junk) => {
    let f = folders.get(path);
    if (!f) {
      const cut = path.lastIndexOf('/');
      folders.set(path, f = { path, name: path.slice(cut + 1), folders: new Set(), files: [], junk: true });
      folder(cut < 0 ? '' : path.slice(0, cut), junk).folders.add(path);
    }
    if (!junk) f.junk = false;
    return f;
  };
  archive.dirs.forEach(d => folder(d.path, d.junk));
  archive.files.forEach(f => { const c = f.path.lastIndexOf('/'); folder(c < 0 ? '' : f.path.slice(0, c), f.junk).files.push(f); });
  for (const f of folders.values()) if (!f.junk) for (let p = f.path; p.includes('/');) { p = p.slice(0, p.lastIndexOf('/')); folders.get(p).junk = false; }

  S = { archive, source, folders, cwd: '', q: '', picked: new Set(), sort: 'name', dir: 1, limit: PAGE, junk: false, rows: [], passed: false };
  S.files = archive.files.filter(f => !f.junk);
  S.junkCount = archive.files.length - S.files.length;
  // A single wrapper folder is just a click in the way.
  for (let f = folders.get(''); !f.files.some(x => !x.junk);) {
    const subs = [...f.folders].filter(p => !folders.get(p).junk);
    if (subs.length !== 1) break;
    f = folders.get(subs[0]); S.cwd = f.path;
  }
  const total = S.files.reduce((n, f) => n + (f.size || 0), 0);
  $('a-name').textContent = source.name;
  document.title = `${source.name} · ${APP}`;
  $('a-meta').textContent = `${plural(S.files.length, 'file')}, ${size(total)} unpacked${archive.encrypted ? '. Password protected' : ''}`;
  const programs = S.files.filter(f => f.program).length;
  $('notice').hidden = !(programs || archive.cut || CONFIG.preview);
  $('notice').textContent = [archive.cut && 'This archive is incomplete or split into parts, so some files may be missing or cut short.', programs && `This archive contains ${plural(programs, 'file')} that can run as a program. Only open ${programs === 1 ? 'it' : 'them'} if you trust who sent this.`, CONFIG.preview && 'This is a preview, so saving is switched off. Browsing, search and viewing files all work.'].filter(Boolean).join(' ');
  $('q').value = '';
  show('archive'); render(); $('a-name').tabIndex = -1; $('a-name').focus({ preventScroll: true });
}

/* ---------- list ---------- */
const visible = f => S.junk || !f.junk;
const inside = path => { const p = path + '/'; return S.archive.files.filter(f => visible(f) && f.path.startsWith(p)); };
const COLORS = { img: '#0c8a92', doc: '#3b6fc4', sheet: '#2f8a55', media: '#b0497d', code: '#7a5bc0', zip: '#c08a12', other: '#7d9092' };
const GROUP = [[/\.(png|jpe?g|gif|webp|avif|bmp|svg|heic|tiff?|psd)$/i, 'img'], [/\.(pdf|docx?|odt|rtf|txt|md|pages)$/i, 'doc'], [/\.(xlsx?|csv|ods|tsv|numbers)$/i, 'sheet'], [/\.(mp4|mov|webm|mkv|avi|mp3|wav|m4a|ogg|flac)$/i, 'media'], [/\.(js|ts|py|html?|css|json|xml|java|c|cpp|h|sh|rb|go|rs|php|ya?ml|sql)$/i, 'code'], [/\.(zip|rar|7z|tar|gz|bz2|xz|tgz)$/i, 'zip']];
function icon(type) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true');
  const p = (d, fill) => { const n = document.createElementNS(s.namespaceURI, 'path'); n.setAttribute('d', d); n.setAttribute('fill', fill); s.append(n); };
  if (type === 'folder') { p('M2 5.5A1.5 1.5 0 0 1 3.500 4h5l2.500 3h9.500A1.500 1.500 0 0 1 22 8.500V18.500A1.500 1.500 0 0 1 20.500 20h-17A1.500 1.500 0 0 1 2 18.500z', '#f2b62a'); return s; }
  p('M5.500 2H14l5.500 5.500v13A1.500 1.500 0 0 1 18 22H5.500A1.500 1.500 0 0 1 4 20.500v-17A1.500 1.500 0 0 1 5.500 2z', COLORS[type]);
  p('M14 2l5.500 5.500H15A1 1 0 0 1 14 6.500z', '#ffffff80');
  return s;
}
const groupOf = n => GROUP.find(([r]) => r.test(n))?.[1] || 'other';
const coll = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function listing() {
  const q = S.q.trim().toLowerCase();
  let dirs = [], files;
  if (q) {
    files = S.archive.files.filter(f => visible(f) && f.path.toLowerCase().includes(q));
  } else {
    const f = S.folders.get(S.cwd);
    files = f.files.filter(visible);
    dirs = [...f.folders].map(p => S.folders.get(p)).filter(d => S.junk || !d.junk)
      .map(d => { const all = inside(d.path); return { folder: true, path: d.path, name: d.name, all, size: all.reduce((n, x) => n + (x.size || 0), 0), date: null }; });
  }
  const by = { name: (a, b) => coll.compare(a.name, b.name), size: (a, b) => (a.size || 0) - (b.size || 0), date: (a, b) => (a.date || 0) - (b.date || 0) }[S.sort];
  const cmp = (a, b) => by(a, b) * S.dir || coll.compare(a.name, b.name);
  return [...dirs.sort(cmp), ...files.sort(cmp)];
}

function render() {
  S.rows = listing();
  const crumbs = $('crumbs'); crumbs.replaceChildren();
  if (S.q.trim()) crumbs.append(el('button', { type: 'button', textContent: plural(S.rows.length, 'result') }));
  else {
    const parts = S.cwd ? S.cwd.split('/') : [];
    const add = (label, path, last) => { const b = el('button', { type: 'button', textContent: label, onclick: () => go(path) }); if (last) b.setAttribute('aria-current', 'true'); crumbs.append(b); };
    add('All files', '', !parts.length);
    parts.forEach((p, i) => { crumbs.append(el('span', { textContent: '/' })); add(p, parts.slice(0, i + 1).join('/'), i === parts.length - 1); });
  }
  document.querySelectorAll('th[data-col]').forEach(th => th.dataset.col === S.sort ? th.setAttribute('aria-sort', S.dir > 0 ? 'ascending' : 'descending') : th.removeAttribute('aria-sort'));
  $('rows').replaceChildren(...S.rows.slice(0, S.limit).map(row));
  $('more').hidden = S.rows.length <= S.limit;
  $('more').textContent = `Show more (${(S.rows.length - S.limit).toLocaleString()} left)`;
  $('empty').hidden = S.rows.length > 0;
  $('empty').textContent = S.q.trim() ? 'No files match your search.' : S.archive.files.length ? 'This folder is empty.' : 'This archive is empty.';
  $('junk').hidden = !S.junkCount;
  $('junk').replaceChildren(S.junk ? `Showing ${plural(S.junkCount, 'system file')} too. ` : `${plural(S.junkCount, 'system file')} from macOS or Windows ${S.junkCount === 1 ? 'is' : 'are'} hidden. `,
    el('button', { className: 'link', type: 'button', textContent: S.junk ? 'Hide them' : 'Show them', onclick: () => { S.junk = !S.junk; if (!S.junk) for (const f of S.picked) if (f.junk) S.picked.delete(f); if (!S.junk && S.folders.get(S.cwd).junk) S.cwd = ''; render(); } }));
  sync();
}
function row(r) {
  const box = el('input', { type: 'checkbox' }); box.setAttribute('aria-label', `Select ${r.name}`);
  box.onchange = () => { for (const f of r.folder ? r.all : [r]) box.checked ? S.picked.add(f) : S.picked.delete(f); sync(); };
  const label = el('span', { textContent: r.name }); label.title = r.path;
  if (S.q.trim() && r.path.includes('/')) label.append(el('small', { textContent: r.path.slice(0, r.path.lastIndexOf('/')) }));
  const b = el('button', { type: 'button', className: 'open' }, icon(r.folder ? 'folder' : groupOf(r.name)), label);
  if (r.program) b.append(el('em', { textContent: 'Program' }));
  b.onclick = () => r.folder ? go(r.path) : preview(r);
  const tr = el('tr', {}, el('td', { className: 'c-check' }, el('label', {}, box)), el('td', { className: 'c-name' }, b), el('td', { className: 'c-size', textContent: size(r.size) }), el('td', { className: 'c-date', textContent: day(r.date) }));
  tr._r = r; tr._box = box;
  return tr;
}
function sync() {
  for (const tr of $('rows').children) {
    const r = tr._r, n = r.folder ? r.all.reduce((c, f) => c + S.picked.has(f), 0) : +S.picked.has(r), of = r.folder ? r.all.length : 1;
    tr._box.checked = of > 0 && n === of; tr._box.indeterminate = n > 0 && n < of; tr._box.disabled = !of;
    tr.classList.toggle('on', n > 0);
  }
  const shown = S.rows.flatMap(r => r.folder ? r.all : [r]), on = shown.filter(f => S.picked.has(f)).length;
  $('all').checked = on > 0 && on === shown.length; $('all').indeterminate = on > 0 && on < shown.length; $('all').disabled = !shown.length;
  const n = S.picked.size, what = n ? plural(n, 'file') : 'all';
  $('save-drive').textContent = `Save ${what} to Drive`;
  $('save-computer').textContent = `Save ${what} to computer`;
  const busy = Boolean(job?.running), none = !S.files.length;
  $('save-computer').disabled = busy || none || CONFIG.preview; $('save-drive').disabled = busy || none || CONFIG.preview;
  $('save-drive').hidden = !drive.driveReady() && !CONFIG.preview;
  $('save-computer').classList.toggle('primary', $('save-drive').hidden);
}
function go(path) { S.cwd = path; S.q = ''; $('q').value = ''; S.limit = PAGE; render(); $('crumbs').lastElementChild?.focus(); }

/* ---------- dialogs ---------- */
function ask({ title, text, ok, password, check }) {
  const d = $('ask');
  $('ask-title').textContent = title; $('ask-text').textContent = text; $('ask-ok').textContent = ok;
  $('pw-wrap').hidden = !password; $('pw').value = ''; $('ask-bad').hidden = true;
  return new Promise(resolve => {
    const end = v => { $('ask-form').onsubmit = $('ask-no').onclick = d.oncancel = null; $('pw').value = ''; if (d.open) d.close(); resolve(v); };
    $('ask-no').onclick = () => end(false);
    d.oncancel = e => { e.preventDefault(); end(false); };
    $('ask-form').onsubmit = async e => {
      e.preventDefault();
      if (!check) return end(true);
      $('ask-ok').disabled = true;
      let good = false, msg = 'That password isn’t right. Check it and try again.';
      try { good = await check($('pw').value); } catch (x) { msg = x.message; }
      $('ask-ok').disabled = false;
      if (good) return end(true);
      $('ask-bad').textContent = msg; $('ask-bad').hidden = false; $('pw').select();
    };
    d.showModal(); (password ? $('pw') : $('ask-ok')).focus();
  });
}
async function unlocked(files) {
  if (!files.some(f => S.archive.needsPassword(f))) return true;
  return askPassword(pw => S.archive.tryPassword(pw));
}
const askPassword = check => ask({ title: 'This archive has a password', text: 'Enter it to open the files inside. It’s used only on this device.', ok: 'Unlock', password: true, check });

/* ---------- preview ---------- */
const IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', bmp: 'image/bmp', svg: 'image/svg+xml', ico: 'image/x-icon' };
const AV = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', flac: 'audio/flac' };
let shown = null, shownUrl = null, shownAbort = null;
function clearPreview() { shownAbort?.abort(); if (shownUrl) URL.revokeObjectURL(shownUrl); shownUrl = null; $('p-body').replaceChildren(); }
async function preview(f) {
  if (!await unlocked([f])) return;
  clearPreview(); shown = f;
  const ctl = shownAbort = new AbortController(), body = $('p-body'), say = t => body.replaceChildren(el('p', { textContent: t }));
  $('p-name').textContent = f.name;
  const list = S.rows.filter(r => !r.folder), i = list.indexOf(f);
  $('p-prev').disabled = i <= 0; $('p-next').disabled = i < 0 || i >= list.length - 1;
  $('p-prev').onclick = () => preview(list[i - 1]); $('p-next').onclick = () => preview(list[i + 1]);
  $('p-save').hidden = CONFIG.preview;
  if (!$('preview').open) $('preview').showModal();
  const ext = f.name.includes('.') ? f.name.split('.').pop().toLowerCase() : '';
  const office = /^(docx?|xlsx?|pptx?|odt|ods|odp|pages|numbers|key|heic|zip|rar|7z|exe|msi|dmg|psd|ai)$/.test(ext);
  if (office || f.size > 200e6) return say(`${f.size > 200e6 ? 'This file is too large to show here' : 'This type of file can’t be shown here'}. Save it to open it in another app.`);
  say('Loading…');
  try {
    const blob = await S.archive.read(f, { signal: ctl.signal });
    if (ctl.signal.aborted) return;
    const url = t => (shownUrl = URL.createObjectURL(new Blob([blob], { type: t })));
    if (IMG[ext]) body.replaceChildren(el('img', { src: url(IMG[ext]), alt: f.name, onerror: () => say('This image can’t be shown here. Save it to open it in another app.') }));
    else if (AV[ext]) body.replaceChildren(el(AV[ext][0] === 'v' ? 'video' : 'audio', { src: url(AV[ext]), controls: true }));
    else if (ext === 'pdf') body.replaceChildren(el('iframe', { src: url('application/pdf'), title: f.name }));
    else {
      // Everything else is shown as plain text, never run, or not shown at all.
      const part = new Uint8Array(await blob.slice(0, 1e6).arrayBuffer());
      if (ctl.signal.aborted) return;
      const enc = part[0] === 0xff && part[1] === 0xfe ? 'utf-16le' : part[0] === 0xfe && part[1] === 0xff ? 'utf-16be' : 'utf-8';
      if (enc === 'utf-8' && part.subarray(0, 8000).includes(0)) return say('This type of file can’t be shown here. Save it to open it in another app.');
      const text = new TextDecoder(enc).decode(part);
      body.replaceChildren(el('pre', { textContent: text + (blob.size > 1e6 ? '\n\n(Showing the first 1 MB)' : '') || '(This file is empty)' }));
    }
  } catch (e) { if (!ctl.signal.aborted) { if (!e.code) console.error(e); say(e.code ? e.message : 'This file couldn’t be read.'); } }
}

/* ---------- saving ---------- */
const chosen = () => S.picked.size ? S.archive.files.filter(f => S.picked.has(f)) : S.junk ? S.archive.files : S.files;
const baseName = () => S.source.name.replace(/\.(tar\.\w+|zipx?|rar|7z|tar|tgz|tbz2?|txz|gz|bz2|xz|zst)$/i, '') || 'Archive';
const safeName = s => s.replace(/[<>:"|?*]/g, '_').replace(/[. ]+$/, '') || '_';

function pulseJob() { $('job').hidden = false; $('job-close').focus(); }
function paintJob({ title, detail = '', part, link, action, close }) {
  $('job').hidden = false;
  $('job-title').textContent = title; $('job-detail').textContent = detail;
  const bar = $('job-bar'); bar.parentElement.hidden = part == null; bar.style.width = `${(part || 0) * 100}%`;
  $('job-link').hidden = !link; if (link) $('job-link').href = link;
  $('job-do').hidden = !action; if (action) { $('job-do').textContent = action.label; $('job-do').onclick = action.run; }
  $('job-close').textContent = close.label; $('job-close').onclick = close.run;
}
const dismiss = { label: 'Close', run: () => { $('job').hidden = true; } };

async function confirmBig(files) {
  const total = files.reduce((n, f) => n + (f.size || 0), 0);
  const packed = files.every(f => f.packed != null) ? files.reduce((n, f) => n + f.packed, 0) : S.source.size;
  if (total < 5e9 && !(total > 5e8 && total / Math.max(packed, 1) > 100)) return true;
  return ask({ title: `This will unpack to ${size(total)}`, text: `The archive itself is only ${size(S.source.size)}. Make sure you have room, and that you trust where it came from.`, ok: `Save ${size(total)}` });
}

async function run(files, where, work, done) {
  const ctl = new AbortController(), me = job = { running: true, ctl };
  const total = files.reduce((n, f) => n + (f.size || 1), 0) || 1;
  let bytes = 0, count = 0; const failed = [];
  sync();
  const paint = name => { if (job === me && me.running && !me.paused) paintJob({ title: `Saving ${Math.min(count + 1, files.length).toLocaleString()} of ${plural(files.length, 'file')} ${where}`, detail: name, part: bytes / total, close: { label: 'Cancel', run: () => ctl.abort() } }); };
  me.paint = paint; paint('Getting ready');
  try {
    await S.archive.prepare(files);
    ctl.signal.throwIfAborted();
    const result = await work({ signal: ctl.signal, each: async (f, fn) => {
      paint(f.name);
      try { await fn(); } catch (e) {
        if (ctl.signal.aborted || /storageQuota/i.test(e.reason || '')) throw e;
        if (!e.code) console.error(e);
        failed.push({ f, why: e.code ? e.message : 'It couldn’t be saved.' });
      }
      count++; bytes += f.size || 1; paint(f.name);
    } });
    me.running = false; sync();
    done(result, files.length - failed.length, failed);
  } catch (e) {
    me.running = false; if (S) sync();
    const stopped = ctl.signal.aborted;
    if (!stopped && !e.code) console.error(e);
    paintJob({ title: stopped ? 'Saving cancelled' : 'Saving stopped', detail: stopped ? (count ? `${plural(count, 'file')} had already been saved.` : 'Nothing was saved.') : e.code ? e.message : 'Something went wrong. Please try again.', close: dismiss });
  }
}
async function pool(items, n, fn) {
  const it = items[Symbol.iterator](); let bad;
  await Promise.all(Array.from({ length: n }, async () => { for (const x of it) { if (bad) return; try { await fn(x); } catch (e) { bad ??= e; } } }));
  if (bad) throw bad;
}
const problems = failed => failed.length ? `${plural(failed.length, 'file')} couldn’t be saved: ${failed.slice(0, 3).map(x => x.f.name).join(', ')}${failed.length > 3 ? ' and more' : ''}. ${failed[0].why}` : '';

async function saveToDrive(files = chosen(), dest = null) {
  if (job?.running) return pulseJob();
  try {
    if (!drive.signedIn()) { await drive.signIn(); showAccount(); }
  } catch (e) { return paintJob({ title: 'Google Drive isn’t connected', detail: e.message, action: { label: 'Try again', run: () => saveToDrive(files, dest) }, close: dismiss }); }
  if (!await unlocked(files) || !await confirmBig(files)) return;
  const name = baseName();
  await run(files, 'to Drive', async ({ signal, each }) => {
    dest ??= await drive.makeDestination(name, S.source.parent, signal);
    const tree = dest.tree ??= new drive.FolderTree(dest.id); // kept so a retry reuses the same folders
    tree.signal = signal;
    await pool(files, 4, f => each(f, async () => {
      const cut = f.path.lastIndexOf('/');
      const [parent, blob] = await Promise.all([tree.get(cut < 0 ? '' : f.path.slice(0, cut)), S.archive.read(f, { signal })]);
      await drive.upload(f.name, parent, blob, f.date, signal);
    }));
    return dest;
  }, (d, ok, failed) => paintJob({
    title: ok ? `${plural(ok, 'file')} saved to Drive` : 'No files were saved',
    detail: [ok && (d.beside ? `In a new folder, “${name}”, next to the archive.` : `In “${CONFIG.folderName}” in My Drive, in a new folder called “${name}”.`), problems(failed)].filter(Boolean).join(' '),
    link: ok ? d.webViewLink || `https://drive.google.com/drive/folders/${d.id}` : null,
    action: failed.length ? { label: 'Retry failed', run: () => saveToDrive(failed.map(x => x.f), d) } : null, close: dismiss,
  }));
}

function download(blob, name) {
  const url = URL.createObjectURL(blob), a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
async function saveToComputer(files = chosen()) {
  if (job?.running) return pulseJob();
  const name = safeName(baseName());
  let root = null;
  // Ask for the folder first: browsers only allow it straight after a click.
  if (files.length > 1 && window.showDirectoryPicker) {
    try { root = await showDirectoryPicker({ id: 'unzip', mode: 'readwrite', startIn: 'downloads' }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  if (!await unlocked(files) || !await confirmBig(files)) return;
  if (files.length === 1) return run(files, 'to your computer', async ({ signal }) => { download(await S.archive.read(files[0], { signal }), files[0].name); }, () => paintJob({ title: `${files[0].name} downloaded`, close: dismiss }));
  if (root) return run(files, 'to your computer', async ({ signal, each }) => {
    let out = name; // never write into a folder that already exists
    for (let n = 2; ; n++) { try { await root.getDirectoryHandle(out); out = `${name} (${n})`; } catch (e) { if (e.name === 'NotFoundError') break; if (e.name !== 'TypeMismatchError') throw e; out = `${name} (${n})`; } }
    const base = await root.getDirectoryHandle(out, { create: true });
    await pool(files, 4, f => each(f, async () => {
      let dir = base; const parts = f.path.split('/').map(safeName), last = parts.pop();
      for (const p of parts) dir = await dir.getDirectoryHandle(p, { create: true });
      const blob = await S.archive.read(f, { signal });
      const w = await (await dir.getFileHandle(last, { create: true })).createWritable();
      await w.write(blob); await w.close();
    }));
    return out;
  }, (out, ok, failed) => paintJob({ title: ok ? `${plural(ok, 'file')} saved` : 'No files were saved', detail: [ok && `In a new folder called “${out}”, inside “${root.name}”.`, problems(failed)].filter(Boolean).join(' '), action: failed.length ? { label: 'Retry failed', run: () => saveToComputer(failed.map(x => x.f)) } : null, close: dismiss }));
  // Browsers without folder access get the chosen files back as one new, unlocked ZIP.
  return run(files, 'to your computer', async ({ signal, each }) => {
    const items = [];
    for (const f of files) await each(f, async () => { const b = await S.archive.read(f, { signal }); items.push({ path: f.path, date: f.date, get: () => b }); });
    if (items.length) download(await makeZip(items), `${name} files.zip`);
  }, (_, ok, failed) => paintJob({ title: ok ? `${plural(ok, 'file')} downloaded as one ZIP` : 'No files were saved', detail: [ok && 'This browser can’t save a whole folder at once. Chrome and Edge can.', problems(failed)].filter(Boolean).join(' '), close: dismiss }));
}

/* ---------- Drive ---------- */
async function showAccount() {
  $('account').hidden = !drive.signedIn();
  if (!drive.signedIn()) return;
  try { const u = await drive.whoAmI(); $('who').textContent = u.emailAddress || u.displayName || ''; } catch { $('who').textContent = 'Connected to Drive'; }
}
drive.setExpiredHandler(() => new Promise((resolve, reject) => {
  const me = job?.running ? job : null; if (me) me.paused = true;
  const stop = () => { me?.ctl.abort(); $('job').hidden = true; reject(new drive.DriveError('Google signed you out before this finished.', { code: 'auth' })); };
  const prompt = detail => paintJob({ title: 'Reconnect to Google Drive', detail, action: { label: 'Reconnect', run: () => drive.signIn().then(() => { if (me) { me.paused = false; me.paint(''); } else $('job').hidden = true; resolve(); }, e => prompt(e.message)) }, close: { label: 'Stop', run: stop } });
  prompt('Google signs apps out after an hour. Reconnect to carry on where you left off.');
}));
const openDriveFile = ref => open(() => drive.DriveSource.open(ref.id, ref.resourceKey), '', { label: 'Try again', run: () => openDriveFile(ref) });

async function fromDrive() {
  if (job?.running) return pulseJob();
  if (!drive.driveReady()) return fail(new ArchiveError('setup', CONFIG.preview ? 'This is a preview that isn’t linked to Google Drive. You can open archives from this computer.' : 'Google Drive isn’t set up on this site yet. You can open archives from this computer.'));
  try {
    if (!drive.signedIn()) { await drive.signIn(); showAccount(); }
    const ref = await drive.pickFile();
    if (ref) openDriveFile(ref);
  } catch (e) { fail(e, { label: 'Try again', run: fromDrive }); }
}

/* ---------- wiring ---------- */
$('from-drive').onclick = fromDrive;
$('from-computer').onclick = () => $('file').click();
$('file').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) openLocal(f); };
$('sample').onclick = async () => openLocal(await sampleArchive());
const home = () => { if (job?.running) return pulseJob(); opening++; closeArchive(); show('home'); };
$('home').onclick = $('err-home').onclick = $('load-cancel').onclick = home;
$('signout').onclick = () => { if (job?.running) return pulseJob(); drive.signOut(); showAccount(); if (S?.source.parent !== undefined) home(); };
$('save-drive').onclick = () => saveToDrive();
$('save-computer').onclick = () => saveToComputer();
$('more').onclick = () => { S.limit += PAGE; render(); };
$('all').onchange = e => { for (const r of S.rows) for (const f of r.folder ? r.all : [r]) e.target.checked ? S.picked.add(f) : S.picked.delete(f); sync(); };
document.querySelectorAll('[data-sort]').forEach(b => b.onclick = () => { const k = b.dataset.sort; if (S.sort === k) S.dir *= -1; else { S.sort = k; S.dir = k === 'name' ? 1 : -1; } render(); });
let timer; $('q').oninput = e => { clearTimeout(timer); timer = setTimeout(() => { if (S) { S.q = e.target.value; S.limit = PAGE; render(); } }, 120); };
$('p-close').onclick = () => $('preview').close();
$('preview').onclose = clearPreview;
$('preview').onkeydown = e => { if (e.target.closest('video,audio,pre')) return; if (e.key === 'ArrowLeft') $('p-prev').click(); if (e.key === 'ArrowRight') $('p-next').click(); };
$('p-save').onclick = async () => { const f = shown; try { download(await S.archive.read(f), f.name); } catch (e) { $('p-body').replaceChildren(el('p', { textContent: e.code ? e.message : 'This file couldn’t be saved.' })); } };
let depth = 0;
const hasFile = e => [...(e.dataTransfer?.types || [])].includes('Files');
addEventListener('dragenter', e => { if (hasFile(e)) { depth++; $('drop').hidden = false; } });
addEventListener('dragleave', e => { if (hasFile(e) && --depth <= 0) { depth = 0; $('drop').hidden = true; } });
addEventListener('dragover', e => { if (hasFile(e)) e.preventDefault(); });
addEventListener('drop', e => { if (!hasFile(e)) return; e.preventDefault(); depth = 0; $('drop').hidden = true; const f = e.dataTransfer.files[0]; if (f) openLocal(f); });
addEventListener('beforeunload', e => { if (job?.running) e.preventDefault(); });

/* ---------- editions and install ---------- */
document.body.classList.toggle('no-drive', CONFIG.edition !== 'web');
if (CONFIG.edition === 'web' && !CONFIG.preview && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
// The installed app can be picked as the program that opens archives on this computer.
window.launchQueue?.setConsumer(async p => { const h = p.files?.[0]; if (h) openLocal(await h.getFile()); });
window.desktop?.onOpen(f => f ? openLocal(new File([f.data], f.name)) : fail(new ArchiveError('read', 'That file couldn’t be read. If it’s very large, open it with Choose from this computer.')));

/* ---------- start: "Open with" from Drive ---------- */
(function boot() {
  const back = drive.finishRedirect();
  if (back?.resume) {
    drive.setHint(back.resume.userId);
    if (back.token) { showAccount(); return openDriveFile(back.resume); }
    // Silent sign-in wasn't possible (first visit), so ask once with a click.
    const run = () => drive.signIn().then(() => { showAccount(); openDriveFile(back.resume); }, e => fail(e, { label: 'Try again', run }));
    fail(new ArchiveError('auth', 'Connect once to open this archive. We only get access to files you open with Open Doors Unzip, not the rest of your Drive.'), { label: 'Connect Google Drive', run });
    $('err-title').textContent = 'Connect Google Drive to continue';
    return;
  }
  const q = new URLSearchParams(location.search).get('state');
  if (!q) return;
  history.replaceState(null, '', location.pathname);
  let st; try { st = JSON.parse(q); } catch { return; }
  const id = st?.ids?.[0];
  if (st?.action !== 'open' || typeof id !== 'string') return;
  if (!drive.driveReady()) return fromDrive();
  const resume = { id, resourceKey: st.resourceKeys?.[id], userId: st.userId };
  drive.setHint(st.userId);
  drive.signInByRedirect(resume);
})();
