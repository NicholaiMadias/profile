import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const SAFE_KEY = /^[a-z0-9][a-z0-9._-]{0,80}$/;

export function createMemoryRecords() {
  const records = new Map();
  return {
    kind: 'memory',
    async get(key) {
      const value = records.get(key);
      return value ? Buffer.from(value) : null;
    },
    async put(key, bytes) {
      records.set(key, Buffer.from(bytes));
    },
    async delete(key) {
      records.delete(key);
    },
    async list() {
      return [...records.keys()];
    },
  };
}

export function createFsRecords(directory) {
  const fileFor = (key) => {
    if (!SAFE_KEY.test(key)) throw new Error('Invalid record key.');
    return join(directory, `${key}.bin`);
  };
  return {
    kind: 'filesystem',
    async get(key) {
      try {
        return await readFile(fileFor(key));
      } catch (error) {
        if (error.code === 'ENOENT') return null;
        throw error;
      }
    },
    async put(key, bytes) {
      await mkdir(directory, { recursive: true });
      await writeFile(fileFor(key), bytes);
    },
    async delete(key) {
      try {
        await unlink(fileFor(key));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },
    async list() {
      try {
        const names = await readdir(directory);
        return names.filter((name) => name.endsWith('.bin')).map((name) => name.slice(0, -4)).filter((key) => SAFE_KEY.test(key));
      } catch (error) {
        if (error.code === 'ENOENT') return [];
        throw error;
      }
    },
  };
}

export function createBlobRecords(token = process.env.BLOB_READ_WRITE_TOKEN) {
  if (!token) throw new Error('BLOB_READ_WRITE_TOKEN is missing.');
  const API = 'https://blob.vercel-storage.com';
  const objectPath = (key) => `pdf-signer-billing/${key}.bin`;

  async function blobFetch(path, init = {}) {
    return fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${token}`, ...(init.headers || {}) },
    });
  }

  return {
    kind: 'vercel-blob',
    async get(key) {
      const listed = await blobFetch(`?prefix=${encodeURIComponent(objectPath(key))}&limit=1`);
      if (!listed.ok) throw new Error(`Blob list failed (${listed.status}).`);
      const body = await listed.json();
      const blob = body?.blobs?.[0];
      if (!blob?.url) return null;
      const file = await fetch(blob.url, { headers: { Authorization: `Bearer ${token}` } });
      if (file.status === 404) return null;
      if (!file.ok) throw new Error(`Blob read failed (${file.status}).`);
      return Buffer.from(await file.arrayBuffer());
    },
    async put(key, bytes) {
      const response = await blobFetch(`/${objectPath(key)}`, {
        method: 'PUT',
        headers: {
          'x-content-type': 'application/octet-stream',
          'x-add-random-suffix': 'false',
          'x-access': 'private',
        },
        body: bytes,
      });
      if (!response.ok) throw new Error(`Blob write failed (${response.status}).`);
    },
    async delete(key) {
      const listed = await blobFetch(`?prefix=${encodeURIComponent(objectPath(key))}&limit=1`);
      if (!listed.ok) return;
      const body = await listed.json();
      const url = body?.blobs?.[0]?.url;
      if (!url) return;
      await blobFetch('', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ urls: [url] }),
      });
    },
    async list() {
      const response = await blobFetch('?prefix=pdf-signer-billing/&limit=1000');
      if (!response.ok) throw new Error(`Blob list failed (${response.status}).`);
      const body = await response.json();
      return (body.blobs || [])
        .map((blob) => String(blob.pathname || '').replace(/^pdf-signer-billing\//, '').replace(/\.bin$/, ''))
        .filter((key) => SAFE_KEY.test(key));
    },
  };
}
