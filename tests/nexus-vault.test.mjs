import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVault, unlockVault, changeMasterPassword, encryptItem, decryptItem,
  generateSecretKey, normalizeSecretKey, validateHeader, DEFAULT_KDF,
} from '../nexus-public/extension/vault-crypto.js';
import {
  newItem, validateItem, matchLogins, mergeEnvelopes, pushSnapshot, generatePassword, passwordStrength,
  reusedPasswordIds, breachQueryParts, breachCount, parseCsv, importLoginsCsv, exportLoginsCsv, siteKey,
  emergencyKitText,
} from '../nexus-public/extension/vault-model.js';
import {
  downloadVault, uploadVault, withBackoff, getDriveToken, VAULT_FILE_NAME, DRIVE_SCOPE,
} from '../nexus-public/extension/vault-drive.js';

// A lower iteration count keeps the suite fast; production uses DEFAULT_KDF.
const FAST = { name: 'PBKDF2-SHA256', iterations: 100000 };
const PASSWORD = 'correct horse battery staple';

test('default KDF meets the OWASP PBKDF2-SHA256 minimum', () => {
  assert.equal(DEFAULT_KDF.name, 'PBKDF2-SHA256');
  assert.ok(DEFAULT_KDF.iterations >= 600000);
});

test('Secret Keys are 130-bit, unambiguous and normalised from user input', () => {
  const key = generateSecretKey();
  assert.match(key, /^NX1-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]{5}-[A-Z2-9]$/);
  assert.doesNotMatch(key.slice(4), /[IO01]/);
  assert.equal(normalizeSecretKey(key.toLowerCase().replace(/-/g, ' ')), key);
  assert.notEqual(generateSecretKey(), key);
  assert.throws(() => normalizeSecretKey('NX1-ABC'), /not valid/);
  assert.throws(() => normalizeSecretKey('hello'), /Emergency Kit/);
});

test('vault round-trips items and needs both the master password and the Secret Key', async () => {
  const { header, vaultKey, secretKey } = await createVault(PASSWORD, { kdf: FAST });
  assert.equal(JSON.stringify(header).includes(PASSWORD), false);
  assert.equal(JSON.stringify(header).includes(secretKey), false);
  const item = validateItem({ ...newItem('login'), title: 'Bank', url: 'bank.example', username: 'me', password: 's3cret!' });
  const record = await encryptItem(vaultKey, header.vaultId, item);
  assert.equal(record.data.includes('s3cret'), false);
  const reopened = await unlockVault(header, PASSWORD, secretKey);
  assert.deepEqual(await decryptItem(reopened, header.vaultId, record), item);
  await assert.rejects(unlockVault(header, 'wrong password here', secretKey), /incorrect/);
  await assert.rejects(unlockVault(header, PASSWORD, generateSecretKey()), /incorrect/);
});

test('tampered or swapped item records are rejected', async () => {
  const { header, vaultKey } = await createVault(PASSWORD, { kdf: FAST });
  const one = await encryptItem(vaultKey, header.vaultId, { ...newItem('note'), title: 'One' });
  const two = await encryptItem(vaultKey, header.vaultId, { ...newItem('note'), title: 'Two' });
  await assert.rejects(decryptItem(vaultKey, header.vaultId, { ...one, id: two.id }), /could not be decrypted/);
  const flipped = Buffer.from(one.data, 'base64');
  flipped[0] ^= 1;
  await assert.rejects(decryptItem(vaultKey, header.vaultId, { ...one, data: flipped.toString('base64') }), /could not be decrypted/);
  await assert.rejects(decryptItem(vaultKey, 'other-vault', one), /could not be decrypted/);
});

test('changing the master password keeps items readable and retires the old password', async () => {
  const { header, vaultKey, secretKey } = await createVault(PASSWORD, { kdf: FAST });
  const record = await encryptItem(vaultKey, header.vaultId, { ...newItem('note'), title: 'Kept' });
  const next = await changeMasterPassword(header, PASSWORD, 'a brand new long passphrase', secretKey, { now: header.keyUpdatedAt + 1 });
  assert.equal(next.vaultId, header.vaultId);
  assert.ok(next.keyUpdatedAt > header.keyUpdatedAt);
  const key = await unlockVault(next, 'a brand new long passphrase', secretKey);
  assert.equal((await decryptItem(key, next.vaultId, record)).title, 'Kept');
  await assert.rejects(unlockVault(next, PASSWORD, secretKey), /incorrect/);
  await assert.rejects(changeMasterPassword(header, PASSWORD, 'short', secretKey), /at least 12/);
});

test('short master passwords and unknown vault files are refused', async () => {
  await assert.rejects(createVault('short', { kdf: FAST }), /at least 12/);
  assert.throws(() => validateHeader({ format: 'other' }), /not a Nexus Vault/);
  const { header } = await createVault(PASSWORD, { kdf: FAST });
  assert.throws(() => validateHeader({ ...header, kdf: { name: 'PBKDF2-SHA256', iterations: 10 } }), /unsupported/);
});

test('items are validated and URLs normalised to http(s) only', () => {
  const item = validateItem({ ...newItem('login'), title: '  Mail ', url: 'mail.example.com/login' });
  assert.equal(item.title, 'Mail');
  assert.equal(item.url, 'https://mail.example.com/login');
  assert.throws(() => validateItem({ ...newItem('login'), title: 'x', url: 'javascript:alert(1)' }), /http and https/);
  assert.throws(() => validateItem({ ...newItem('login'), title: '' }), /name/);
  assert.throws(() => validateItem({ ...newItem('login'), title: 'x', type: 'bogus' }), /invalid/);
});

test('login matching prefers the exact origin and never offers https logins on http pages', () => {
  const login = (title, url) => validateItem({ ...newItem('login'), title, url });
  const items = [login('Site', 'https://www.example.com'), login('Root', 'https://example.com'),
    login('Accounts', 'https://accounts.example.com'), login('Other', 'https://example.org'),
    login('UK', 'https://example.co.uk')];
  assert.deepEqual(matchLogins(items, 'https://www.example.com/sign-in').map(item => item.title), ['Site', 'Root']);
  assert.deepEqual(matchLogins(items, 'https://accounts.example.com/').map(item => item.title), ['Accounts', 'Root']);
  assert.deepEqual(matchLogins(items, 'http://www.example.com/').map(item => item.title), []);
  assert.deepEqual(matchLogins(items, 'https://shop.example.co.uk/').map(item => item.title), ['UK']);
  // Sibling subdomains on shared hosting belong to different people.
  const shared = [login('Alice', 'https://alice.github.io/login')];
  assert.deepEqual(matchLogins(shared, 'https://evil.github.io/login'), []);
  assert.deepEqual(matchLogins(shared, 'https://alice.github.io/other').map(item => item.title), ['Alice']);
  assert.deepEqual(matchLogins(items, 'chrome://settings'), []);
  assert.equal(siteKey('a.b.example.com'), 'example.com');
  assert.equal(siteKey('x.example.co.uk'), 'example.co.uk');
});

test('sync merge keeps the newest version of each item, keeps deletions and adopts a newer header', () => {
  const header = { vaultId: 'v1', keyUpdatedAt: 1 };
  const local = { header, revision: 3, items: [{ id: 'a', updatedAt: 5, data: 'local-a' }, { id: 'b', updatedAt: 9, data: 'local-b' }] };
  const remote = { header: { ...header, keyUpdatedAt: 2, wrappedKey: 'new' }, revision: 4,
    items: [{ id: 'a', updatedAt: 7, data: 'remote-a' }, { id: 'b', updatedAt: 8, deleted: true }, { id: 'c', updatedAt: 1, data: 'remote-c' }] };
  const { envelope, changed } = mergeEnvelopes(local, remote);
  assert.equal(changed, true);
  assert.equal(envelope.revision, 5);
  assert.equal(envelope.header.wrappedKey, 'new');
  assert.deepEqual(envelope.items.map(record => record.data || 'deleted'), ['remote-a', 'local-b', 'remote-c']);
  assert.deepEqual(mergeEnvelopes(envelope, envelope).changed, false);
  assert.throws(() => mergeEnvelopes(local, { ...remote, header: { vaultId: 'v2' } }), /different vault/);
  const snapshots = Array.from({ length: 12 }).reduce(list => pushSnapshot(list, local), []);
  assert.equal(snapshots.length, 10);
});

test('generator honours length and character sets without ambiguous characters', () => {
  for (let index = 0; index < 50; index += 1) {
    const password = generatePassword({ length: 24 });
    assert.equal(password.length, 24);
    assert.match(password, /[a-z]/);
    assert.match(password, /[A-Z]/);
    assert.match(password, /[2-9]/);
    assert.match(password, /[^A-Za-z0-9]/);
    assert.doesNotMatch(password, /[lIO01]/);
  }
  assert.match(generatePassword({ length: 10, upper: false, symbols: false, digits: false }), /^[a-z]{10}$/);
  assert.throws(() => generatePassword({ length: 4 }), /8 to 128/);
  assert.throws(() => generatePassword({ lower: false, upper: false, digits: false, symbols: false }), /at least one/);
});

test('strength and reuse checks flag weak passwords', () => {
  assert.equal(passwordStrength('password').weak, true);
  assert.equal(passwordStrength('aaaaaaaaaaaaaaaa').weak, true);
  assert.equal(passwordStrength(generatePassword({ length: 20 })).weak, false);
  const a = { ...newItem('login'), password: 'same' }, b = { ...newItem('login'), password: 'same' }, c = { ...newItem('login'), password: 'other' };
  assert.deepEqual([...reusedPasswordIds([a, b, c])].sort(), [a.id, b.id].sort());
});

test('breach check sends only a 5-character hash prefix', async () => {
  const { prefix, suffix } = await breachQueryParts('password');
  assert.equal(prefix, '5BAA6');
  assert.equal(suffix, '1E4C9B93F3F0682250B6CF8331B7EE68FD8');
  assert.equal(breachCount('0018A45C4D1DEF81644B54AB7F969B88D65:1\r\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:9545824\r\n', suffix), 9545824);
  assert.equal(breachCount('0018A45C4D1DEF81644B54AB7F969B88D65:1', suffix), 0);
});

test('CSV import reads Chrome and Bitwarden exports and export round-trips', () => {
  const chrome = 'name,url,username,password,note\r\nMail,https://mail.example.com/,me@example.com,"pa,ss""word",\r\n,https://bank.example/,me,bankpw,"multi\nline"\r\nBroken,javascript:x,u,p,\r\n';
  const { items, skipped } = importLoginsCsv(chrome, 1);
  assert.equal(skipped, 0);
  assert.deepEqual(items.map(item => [item.title, item.url, item.password]), [
    ['Mail', 'https://mail.example.com', 'pa,ss"word'], ['bank.example', 'https://bank.example', 'bankpw'], ['Broken', '', 'p'],
  ]);
  assert.equal(items[1].notes, 'multi\nline');
  const bitwarden = 'folder,favorite,type,name,notes,fields,reprompt,login_uri,login_username,login_password,login_totp\nf,,login,Site,,,,https://site.example,u,p,\n';
  assert.equal(importLoginsCsv(bitwarden).items[0].username, 'u');
  assert.throws(() => importLoginsCsv('name,url\nx,y\n'), /no password column/);
  const again = importLoginsCsv(exportLoginsCsv(items));
  assert.deepEqual(again.items.map(item => item.password), items.map(item => item.password));
  assert.equal(parseCsv('\uFEFFa,b\n1,2').length, 2);
});

test('Emergency Kit contains the Secret Key but never a master password', () => {
  const kit = emergencyKitText({ secretKey: 'NX1-AAAAA', vaultId: 'v', createdAt: 0 });
  assert.match(kit, /Secret Key: NX1-AAAAA/);
  assert.match(kit, /write it here by hand/);
});

function fakeDrive() {
  const files = new Map();
  const calls = [];
  const fetchImpl = async (url, options = {}) => {
    calls.push([options.method || 'GET', url, options.headers?.Authorization]);
    const json = body => ({ ok: true, status: 200, json: async () => body });
    if (url.startsWith('https://www.googleapis.com/drive/v3/files?')) {
      const params = new URL(url).searchParams;
      assert.equal(params.get('spaces'), 'appDataFolder');
      return json({ files: [...files.keys()].map(id => ({ id, modifiedTime: '2026-12-17T00:00:00Z' })) });
    }
    const media = url.match(/drive\/v3\/files\/([^?]+)\?alt=media$/);
    if (media) return json(JSON.parse(files.get(decodeURIComponent(media[1]))));
    if (url.startsWith('https://www.googleapis.com/upload/drive/v3/files')) {
      const boundary = options.headers['Content-Type'].split('boundary=')[1];
      const parts = options.body.split(`--${boundary}`);
      const metadata = JSON.parse(parts[1].split('\r\n\r\n')[1]);
      const content = parts[2].split('\r\n\r\n')[1].trim();
      const existing = url.match(/files\/([^?]+)\?/);
      if (!existing) {
        assert.deepEqual(metadata.parents, ['appDataFolder']);
        assert.equal(metadata.name, VAULT_FILE_NAME);
      }
      const id = existing ? decodeURIComponent(existing[1]) : `file${files.size + 1}`;
      files.set(id, content);
      return json({ id });
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { files, calls, fetchImpl };
}

test('Drive sync stores only ciphertext in the hidden app folder and updates in place', async () => {
  const drive = fakeDrive();
  assert.deepEqual(await downloadVault('tok', drive.fetchImpl), { fileId: null, envelope: null });
  const envelope = { header: { vaultId: 'v' }, revision: 1, items: [{ id: 'a', iv: 'x', data: 'y', updatedAt: 1 }] };
  const id = await uploadVault('tok', envelope, null, drive.fetchImpl);
  assert.equal(id, 'file1');
  assert.deepEqual((await downloadVault('tok', drive.fetchImpl)).envelope, envelope);
  assert.equal(await uploadVault('tok', { ...envelope, revision: 2 }, id, drive.fetchImpl), 'file1');
  assert.equal(drive.files.size, 1);
  assert.ok(drive.calls.every(([, , auth]) => auth === 'Bearer tok'));
  assert.equal(DRIVE_SCOPE, 'https://www.googleapis.com/auth/drive.appdata');
});

test('Drive errors retry with backoff except for expired sign-in', async () => {
  let attempts = 0;
  const value = await withBackoff(async () => { attempts += 1; if (attempts < 3) throw Object.assign(new Error('busy'), { code: 'rate' }); return 'ok'; }, { sleep: async () => {} });
  assert.equal(value, 'ok');
  attempts = 0;
  await assert.rejects(withBackoff(async () => { attempts += 1; throw Object.assign(new Error('expired'), { code: 'auth' }); }, { sleep: async () => {} }), /expired/);
  assert.equal(attempts, 1);
});

test('Drive sync explains the missing OAuth setup instead of failing silently', async () => {
  const chromeApi = { runtime: { getManifest: () => ({}) }, identity: { getAuthToken: async () => 'tok' } };
  await assert.rejects(getDriveToken(chromeApi), /not set up yet/);
  chromeApi.runtime.getManifest = () => ({ oauth2: { client_id: '123.apps.googleusercontent.com' } });
  assert.equal(await getDriveToken(chromeApi), 'tok');
  chromeApi.identity.getAuthToken = async () => ({ token: 'tok2' });
  assert.equal(await getDriveToken(chromeApi), 'tok2');
});
