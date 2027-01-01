// Private Vercel Blob store. Objects are already encrypted by the envelope layer.
// Uses the official REST endpoints so the function does not need a second copy of
// the PDF in a public URL.

const API = 'https://blob.vercel-storage.com';

function objectPath(id) {
  return `pdf-signer/${id}.bin`;
}

export function createBlobStore(token = process.env.BLOB_READ_WRITE_TOKEN) {
  if (!token) throw new Error('BLOB_READ_WRITE_TOKEN is missing.');

  async function blobFetch(path, init = {}) {
    const response = await fetch(`${API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init.headers || {}),
      },
    });
    return response;
  }

  return {
    kind: 'vercel-blob',
    async get(id) {
      const listed = await blobFetch(`?prefix=${encodeURIComponent(objectPath(id))}&limit=1`);
      if (!listed.ok) throw new Error(`Blob list failed (${listed.status}).`);
      const body = await listed.json();
      const blob = body?.blobs?.[0];
      if (!blob?.url) return null;
      const file = await fetch(blob.url, { headers: { Authorization: `Bearer ${token}` } });
      if (file.status === 404) return null;
      if (!file.ok) throw new Error(`Blob read failed (${file.status}).`);
      return Buffer.from(await file.arrayBuffer());
    },
    async put(id, bytes) {
      const response = await blobFetch(`/${objectPath(id)}`, {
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
    async delete(id) {
      const listed = await blobFetch(`?prefix=${encodeURIComponent(objectPath(id))}&limit=1`);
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
      const response = await blobFetch('?prefix=pdf-signer/&limit=1000');
      if (!response.ok) throw new Error(`Blob list failed (${response.status}).`);
      const body = await response.json();
      return (body.blobs || [])
        .map((blob) => String(blob.pathname || '').replace(/^pdf-signer\//, '').replace(/\.bin$/, ''))
        .filter((id) => /^[a-f0-9]{32}$/.test(id));
    },
  };
}
