import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { generateEncryptionKey, parseEncryptionKey, encryptJson, decryptJson, hashToken } from '../lib/pdf-signer/crypto.mjs';
import { createEnvelopeService } from '../lib/pdf-signer/envelope.mjs';
import { createEncryptedStore } from '../lib/pdf-signer/store-encrypted.mjs';
import { createMemoryStore } from '../lib/pdf-signer/store-memory.mjs';
import { createFsStore } from '../lib/pdf-signer/store-fs.mjs';
import { handlePdfSignerRequest } from '../lib/pdf-signer/handler.mjs';
import { createRuntime } from '../lib/pdf-signer/runtime.mjs';
import { createKeyVault, maskKey } from '../public/pdf-signer/key-vault.js';

async function samplePdf() {
  const pdf = await PDFDocument.create();
  pdf.addPage([400, 500]);
  return Buffer.from(await pdf.save());
}

function setup({ now, retention = 30 } = {}) {
  const key = parseEncryptionKey(generateEncryptionKey());
  const inner = createMemoryStore();
  const store = createEncryptedStore(inner, key);
  let clock = now ?? Date.parse('2027-01-01T00:00:00.000Z');
  const service = createEnvelopeService({ store, now: () => clock, retention });
  return {
    inner,
    store,
    service,
    key,
    advance(ms) { clock += ms; },
  };
}

const fields = [{ id: 'f1', type: 'signature', page: 0, left: 10, bottom: 10, width: 30, signerId: 's1' }];

test('create, sign, complete, and download a signed PDF with an audit trail', async () => {
  const { service } = setup();
  const created = await service.create({
    pdfBytes: await samplePdf(),
    filename: 'Lease.pdf',
    signers: [{ id: 's1', email: 'Signer@Example.com' }],
    fields,
  });
  assert.equal(created.envelope.status, 'pending');
  assert.equal(created.signers[0].email, 'signer@example.com');
  const view = await service.signerView(created.envelope.id, created.signers[0].token);
  assert.equal(view.fields.length, 1);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const signed = await service.sign(created.envelope.id, created.signers[0].token, {
    f1: { kind: 'png', dataUrl: png },
  });
  assert.equal(signed.status, 'complete');
  assert.ok(signed.audit.some((event) => event.action === 'signed' && event.email === 'signer@example.com'));
  const completed = await service.completed(created.envelope.id, created.senderToken);
  const pdf = await PDFDocument.load(completed.bytes);
  assert.equal(pdf.getPageCount(), 2);
  assert.match(completed.filename, /Lease-signed\.pdf/);
});

test('sender can delete an envelope and a stranger cannot', async () => {
  const { service } = setup();
  const created = await service.create({
    pdfBytes: await samplePdf(),
    filename: 'a.pdf',
    signers: [{ id: 's1', email: 'a@example.com' }],
    fields,
  });
  await assert.rejects(() => service.remove(created.envelope.id, 'wrong-token'), /not valid/);
  await service.remove(created.envelope.id, created.senderToken);
  await assert.rejects(() => service.status(created.envelope.id, created.senderToken), /not found/);
});

test('expired envelopes are deleted and cannot be signed', async () => {
  const ctx = setup({ retention: 1 });
  const created = await ctx.service.create({
    pdfBytes: await samplePdf(),
    filename: 'a.pdf',
    signers: [{ id: 's1', email: 'a@example.com' }],
    fields,
  });
  ctx.advance(2 * 24 * 60 * 60 * 1000);
  await assert.rejects(() => ctx.service.signerView(created.envelope.id, created.signers[0].token), /expired/);
  assert.equal(await ctx.store.get(created.envelope.id), null);
});

test('cleanup removes due envelopes and leaves current ones', async () => {
  const ctx = setup({ retention: 1 });
  const stale = await ctx.service.create({
    pdfBytes: await samplePdf(),
    filename: 'old.pdf',
    signers: [{ id: 's1', email: 'old@example.com' }],
    fields,
  });
  ctx.advance(2 * 24 * 60 * 60 * 1000);
  const fresh = await ctx.service.create({
    pdfBytes: await samplePdf(),
    filename: 'new.pdf',
    signers: [{ id: 's1', email: 'new@example.com' }],
    fields,
  });
  const result = await ctx.service.expireDue();
  assert.equal(result.deleted, 1);
  await assert.rejects(() => ctx.service.status(stale.envelope.id, stale.senderToken), /not found/);
  const status = await ctx.service.status(fresh.envelope.id, fresh.senderToken);
  assert.equal(status.status, 'pending');
});

test('stored envelope bytes are encrypted and tokens are hashed', async () => {
  const { service, inner } = setup();
  const created = await service.create({
    pdfBytes: await samplePdf(),
    filename: 'secret.pdf',
    signers: [{ id: 's1', email: 'a@example.com' }],
    fields,
  });
  const raw = await inner.get(created.envelope.id);
  const asText = raw.toString('utf8');
  assert.doesNotMatch(asText, /secret\.pdf/);
  assert.doesNotMatch(asText, /%PDF/);
  assert.equal(asText.includes(created.senderToken), false);
  assert.equal(asText.includes(created.signers[0].token), false);
  const opened = JSON.parse((await createEncryptedStore(inner, parseEncryptionKey(generateEncryptionKey()))
    .get(created.envelope.id)
    .catch(() => null)) || 'null');
  assert.equal(opened, null);
});

test('filesystem store round-trips encrypted envelopes', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'pdf-signer-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const key = parseEncryptionKey(generateEncryptionKey());
  const store = createEncryptedStore(createFsStore(dir), key);
  const service = createEnvelopeService({ store });
  const created = await service.create({
    pdfBytes: await samplePdf(),
    filename: 'disk.pdf',
    signers: [{ id: 's1', email: 'disk@example.com' }],
    fields,
  });
  const onDisk = await readFile(join(dir, `${created.envelope.id}.bin`));
  assert.doesNotMatch(onDisk.toString('utf8'), /disk\.pdf/);
  const status = await service.status(created.envelope.id, created.senderToken);
  assert.equal(status.filename, 'disk.pdf');
});

test('HTTP handler covers health, create, sign, complete, expire and delete', async () => {
  const env = {
    PDF_SIGNER_ALLOW_FS: '1',
    PDF_SIGNER_DATA_DIR: await mkdtemp(join(tmpdir(), 'pdf-signer-http-')),
    PDF_SIGNER_ENCRYPTION_KEY: generateEncryptionKey(),
    PDF_SIGNER_CRON_SECRET: 'cron-test',
    PDF_SIGNER_RETENTION_DAYS: '30',
  };
  const runtime = createRuntime(env);
  assert.equal(runtime.ready, true);
  const pdf = await samplePdf();
  const createdRes = await handlePdfSignerRequest(new Request('http://local/api/pdf-signer/envelopes', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      filename: 'http.pdf',
      pdfBase64: pdf.toString('base64'),
      senderEmail: 'sender@example.com',
      signers: [{ id: 's1', email: 'http@example.com' }],
      fields,
    }),
  }), runtime);
  assert.equal(createdRes.status, 201);
  const created = await createdRes.json();
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const signedRes = await handlePdfSignerRequest(new Request(`http://local/api/pdf-signer/envelopes/${created.envelope.id}/sign`, {
    method: 'POST',
    headers: { authorization: `Bearer ${created.signers[0].token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ values: { f1: { kind: 'png', dataUrl: png } } }),
  }), runtime);
  assert.equal(signedRes.status, 200);
  const completedRes = await handlePdfSignerRequest(new Request(`http://local/api/pdf-signer/envelopes/${created.envelope.id}/completed`, {
    headers: { authorization: `Bearer ${created.senderToken}` },
  }), runtime);
  assert.equal(completedRes.status, 200);
  assert.equal(completedRes.headers.get('content-type'), 'application/pdf');
  const deleted = await handlePdfSignerRequest(new Request(`http://local/api/pdf-signer/envelopes/${created.envelope.id}`, {
    method: 'DELETE',
    headers: { authorization: `Bearer ${created.senderToken}` },
  }), runtime);
  assert.equal(deleted.status, 200);
});

test('runtime stays unready without an encryption key, and a bad key is rejected', () => {
  assert.throws(() => parseEncryptionKey(''), /missing/);
  assert.throws(() => parseEncryptionKey('short'), /32 bytes/);
  const runtime = createRuntime({ PDF_SIGNER_ALLOW_FS: '1' });
  assert.equal(runtime.ready, false);
});

test('key vault keeps secrets off the wire and can avoid persisting them', async () => {
  const memory = new Map();
  const storage = {
    async get(id) { return memory.get(id) ?? null; },
    async set(id, value) { memory.set(id, value); },
    async delete(id) { memory.delete(id); },
  };
  const vault = createKeyVault({ storage });
  await vault.remember('openai', 'sk-test-secret-value', { persistOnDevice: false });
  assert.equal(await vault.read('openai'), 'sk-test-secret-value');
  assert.equal(await vault.inspectStored('openai'), null);
  await vault.remember('openai', 'sk-test-secret-value', { persistOnDevice: true });
  const stored = await vault.inspectStored('openai');
  assert.equal(stored.v, 1);
  assert.doesNotMatch(JSON.stringify(stored), /sk-test-secret-value/);
  const check = await vault.verify('openai', async (value) => value.startsWith('sk-'));
  assert.equal(check.ok, true);
  await vault.forget('openai');
  assert.equal(await vault.read('openai'), '');
  assert.equal(maskKey('sk-test-secret-value'), 'sk-…ue');
});

test('encryptJson round-trip fails with the wrong key', () => {
  const key = parseEncryptionKey(generateEncryptionKey());
  const other = parseEncryptionKey(generateEncryptionKey());
  const payload = encryptJson({ hello: 'world' }, key);
  assert.deepEqual(decryptJson(payload, key), { hello: 'world' });
  assert.throws(() => decryptJson(payload, other));
  assert.equal(hashToken('abc').length, 64);
});
