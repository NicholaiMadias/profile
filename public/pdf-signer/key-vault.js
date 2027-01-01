// Device-only secret handling for optional API keys.
// Keys stay in this browser. They are never sent to nicholai.online.
// When WebCrypto is available the stored value is AES-GCM wrapped with a
// non-extractable key kept in IndexedDB. A key can also be held only in
// memory for the current page, which is preferred when the app only needs
// to confirm that the key works.

const DB_NAME = 'pdf-signer-key-vault';
const STORE = 'keys';
const WRAP_ID = 'wrap-key';
const te = new TextEncoder();
const td = new TextDecoder();

function memoryStore() {
  const map = new Map();
  return {
    async get(id) { return map.get(id) || null; },
    async set(id, value) { map.set(id, value); },
    async delete(id) { map.delete(id); },
  };
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function idbStore() {
  return {
    async get(id) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(id);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => reject(req.error);
      });
    },
    async set(id, value) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(value, id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
    async delete(id) {
      const db = await openDb();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
  };
}

async function wrappingKey(store) {
  const existing = await store.get(WRAP_ID);
  if (existing) return existing;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  await store.set(WRAP_ID, key);
  return key;
}

function bytesToB64(bytes) {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function b64ToBytes(text) {
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function createKeyVault({ storage, memoryOnly = false } = {}) {
  const persist = memoryOnly || typeof indexedDB === 'undefined' ? memoryStore() : (storage || idbStore());
  const session = new Map();

  async function seal(plain) {
    if (!globalThis.crypto?.subtle) return { v: 0, plain };
    const key = await wrappingKey(persist);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, te.encode(plain));
    return { v: 1, iv: bytesToB64(iv), data: bytesToB64(new Uint8Array(cipher)) };
  }

  async function open(record) {
    if (!record) return '';
    if (record.v === 0) return record.plain || '';
    const key = await wrappingKey(persist);
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(record.iv) },
      key,
      b64ToBytes(record.data),
    );
    return td.decode(plain);
  }

  return {
    async remember(name, value, { persistOnDevice = true } = {}) {
      const trimmed = String(value || '').trim();
      if (!trimmed) throw new Error('Enter a key first.');
      session.set(name, trimmed);
      if (persistOnDevice) await persist.set(`secret:${name}`, await seal(trimmed));
      else await persist.delete(`secret:${name}`);
      return { stored: persistOnDevice, verified: false };
    },
    async read(name) {
      if (session.has(name)) return session.get(name);
      return open(await persist.get(`secret:${name}`));
    },
    async forget(name) {
      session.delete(name);
      await persist.delete(`secret:${name}`);
    },
    async verify(name, checker) {
      const value = await this.read(name);
      if (!value) return { ok: false, reason: 'No key is available.' };
      const ok = await checker(value);
      return { ok: Boolean(ok), stored: Boolean(await persist.get(`secret:${name}`)) };
    },
    inspectStored: (name) => persist.get(`secret:${name}`),
  };
}

export function maskKey(value) {
  const text = String(value || '');
  if (text.length < 8) return text ? '••••' : '';
  return `${text.slice(0, 3)}…${text.slice(-2)}`;
}
