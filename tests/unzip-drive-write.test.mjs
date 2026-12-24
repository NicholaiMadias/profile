import test from 'node:test';
import assert from 'node:assert/strict';
import { createDriveClient, WRITE_OUTCOME_UNKNOWN } from '../public/unzip/drive.js';
import { openArchive } from '../public/unzip/archive.js';
import * as zip from '../public/unzip/vendor/zip/zip-core-external.min.js';

zip.configure({ useWebWorkers: false });
const json = (value, status = 200) => new Response(JSON.stringify(value), { status });
const unknown = { name: 'DriveError', reason: WRITE_OUTCOME_UNKNOWN };
const client = () => createDriveClient({ clientId: 'fixture-only' });
const small = new Blob(['test']);
const large = new Blob([new Uint8Array(5 * 1024 * 1024 + 1)]);
const session = 'https://www.googleapis.com/upload/drive/v3/files?upload_id=fixture';

// All fetches are synthetic. No Google OAuth, network or real Drive writes.
function mock(t, ...responses) {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), method: init?.method || 'GET', body: init?.body });
    assert.ok(responses.length, 'unexpected additional request');
    const next = responses.shift();
    if (next instanceof Error) throw next;
    return next;
  });
  return calls;
}

for (const [label, operation] of [
  ['folder', (drive) => drive.createFolder('extracted', 'parent')],
  ['multipart upload', (drive) => drive.uploadFile('a.txt', small, 'parent')],
]) {
  test(label + ' does not replay an ambiguous 503', async (t) => {
    const calls = mock(t, json({}, 503), json({ id: 'would-be-duplicate' }));
    await assert.rejects(operation(client()), unknown);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].method, 'POST');
  });
  test(label + ' reports a lost response without replay', async (t) => {
    const calls = mock(t, new TypeError('network failed'), json({ id: 'would-be-duplicate' }));
    await assert.rejects(operation(client()), unknown);
    assert.equal(calls.length, 1);
  });
  test(label + ' reports malformed success as unconfirmed', async (t) => {
    const calls = mock(t, new Response('not JSON', { status: 200 }));
    await assert.rejects(operation(client()), unknown);
    assert.equal(calls.length, 1);
  });
  test(label + ' requires a real returned id', async (t) => {
    const calls = mock(t, json({ name: 'no ID' }));
    await assert.rejects(operation(client()), unknown);
    assert.equal(calls.length, 1);
  });
  test(label + ' accepts a confirmed result once', async (t) => {
    const calls = mock(t, json({ id: 'confirmed-id', name: 'output' }, 201));
    assert.equal((await operation(client())).id, 'confirmed-id');
    assert.equal(calls.length, 1);
  });
}
test('reads retain retry and still return confirmed metadata', async (t) => {
  const calls = mock(t, json({}, 503), json({ id: 'existing-file' }));
  assert.equal((await client().getMetadata('existing-file')).id, 'existing-file');
  assert.deepEqual(calls.map(c => c.method), ['GET', 'GET']);
});
test('a definite permission rejection remains distinct from an ambiguous write', async (t) => {
  const calls = mock(t, json({ error: { message: 'Denied', errors: [{ reason: 'insufficientFilePermissions' }] } }, 403));
  await assert.rejects(client().createFolder('a', 'parent'), { status: 403, reason: 'insufficientFilePermissions' });
  assert.equal(calls.length, 1);
});
test('resumable session initialization does not repeat an unconfirmed POST', async (t) => {
  const calls = mock(t, json({}, 503));
  await assert.rejects(client().uploadFile('large.bin', large, 'parent'), unknown);
  assert.deepEqual(calls.map(c => c.method), ['POST']);
});
test('resumable transfer does not blindly resend a PUT after 503', async (t) => {
  const calls = mock(t, new Response(null, { headers: { Location: session } }), json({}, 503));
  await assert.rejects(client().uploadFile('large.bin', large, 'parent'), unknown);
  assert.deepEqual(calls.map(c => c.method), ['POST', 'PUT']);
});
test('resumable transfer with a valid session and confirmed ID succeeds', async (t) => {
  const calls = mock(t, new Response(null, { headers: { Location: session } }), json({ id: 'confirmed-large' }));
  assert.equal((await client().uploadFile('large.bin', large, 'parent')).id, 'confirmed-large');
  assert.deepEqual(calls.map(c => c.method), ['POST', 'PUT']);
});
test('missing resumable session location is unconfirmed', async (t) => {
  const calls = mock(t, new Response(null));
  await assert.rejects(client().uploadFile('large.bin', large, 'parent'), unknown);
  assert.equal(calls.length, 1);
});
test('archive extraction counts confirmed writes and preserves uncertainty in partial output', async (t) => {
  const writer = new zip.ZipWriter(new zip.Uint8ArrayWriter());
  await writer.add('docs/a.txt', new zip.TextReader('a'));
  await writer.add('docs/b.txt', new zip.TextReader('b'));
  await writer.add('c.txt', new zip.TextReader('c'));
  const archive = await openArchive(zip, new Blob([await writer.close()]));
  const calls = mock(t, json({ id: 'docs' }), json({}, 503), json({ id: 'b' }), json({ id: 'c' }));
  try {
    const result = await archive.extract(null, client().folderWriter('root-id'), { continueOnError: true });
    assert.equal(result.extracted, 2);
    assert.equal(result.failed.length, 1);
    assert.equal(result.failed[0].entry.path, 'docs/a.txt');
    assert.equal(result.failed[0].error.cause.reason, WRITE_OUTCOME_UNKNOWN);
    assert.deepEqual(calls.map(c => c.method), ['POST', 'POST', 'POST', 'POST']);
  } finally {
    await archive.close();
  }
});
test('an unconfirmed child folder is not recreated for later entries', async (t) => {
  const calls = mock(t, json({}, 503));
  const writer = client().folderWriter('root-id');
  await assert.rejects(writer({ path: 'docs/a.txt', name: 'a.txt' }, small), unknown);
  await assert.rejects(writer({ path: 'docs/b.txt', name: 'b.txt' }, small), unknown);
  assert.equal(calls.length, 1);
});
test('a 408 or empty 204 write response is not confirmation', async (t) => {
  const calls = mock(t, json({}, 408), new Response(null, { status: 204 }));
  await assert.rejects(client().createFolder('a', 'parent'), unknown);
  await assert.rejects(client().createFolder('b', 'parent'), unknown);
  assert.equal(calls.length, 2);
});
test('a rate limit rejection does not replay a write', async (t) => {
  const calls = mock(t, json({ error: { message: 'Rate limit exceeded' } }, 429));
  await assert.rejects(client().uploadFile('a.txt', small, 'parent'), { status: 429 });
  assert.equal(calls.length, 1);
});
