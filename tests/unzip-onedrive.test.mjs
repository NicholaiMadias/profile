import test from 'node:test';
import assert from 'node:assert/strict';
import { createOneDriveClient, validateOneDriveName, ONEDRIVE_WRITE_UNKNOWN, ONEDRIVE_MAX_SIMPLE_UPLOAD } from '../public/unzip/onedrive.js';

const response = (status, value) => ({ status, ok: status >= 200 && status < 300, json: async () => value });
function fixture(upload = response(201, { id: 'file', name: 'a.txt', size: 3 })) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/special/approot')) return response(200, { id: 'app', folder: {} });
    if (url.endsWith('/app/children')) return response(201, { id: 'dest', name: 'Extracted', folder: {} });
    if (url.endsWith('/dest/children')) return response(201, { id: 'sub', name: 'nested', folder: {} });
    if (upload instanceof Error) throw upload;
    return upload;
  };
  return { calls, client: createOneDriveClient({ getAccessToken: () => 'test-token', fetchImpl }) };
}
test('OneDrive destination is an app folder; new nested archive paths and no-overwrite PUT are used', async () => {
  const { calls, client } = fixture();
  const { destination, write } = await client.beginExtraction('Extracted');
  assert.equal(destination.id, 'dest');
  const blob = new Blob(['abc']);
  await write({ path: 'nested/a.txt', name: 'a.txt' }, blob);
  await write({ path: 'nested/a.txt', name: 'a.txt' }, blob);
  assert.equal(calls.filter(c => c.url.endsWith('/dest/children')).length, 1);
  assert.equal(JSON.parse(calls[1].options.body)['@microsoft.graph.conflictBehavior'], 'rename');
  assert.match(calls[3].url, /items\/sub:\/a.txt:\/content\?%40microsoft.graph.conflictBehavior=fail$/);
  assert.equal(calls[3].options.body, blob);
  assert.ok(calls.every(c => c.options.redirect === 'error' && c.options.headers.Authorization === 'Bearer test-token'));
});
test('unsupported names and oversized files fail before uploading', async () => {
  for (const name of ['..', 'a/b', 'a\\b', 'NUL.txt', 'bad.', ' x']) assert.throws(() => validateOneDriveName(name), /not supported/);
  const { client, calls } = fixture();
  const { write } = await client.beginExtraction('Extracted');
  await assert.rejects(write({ path: 'a.txt', name: 'a.txt' }, { size: ONEDRIVE_MAX_SIMPLE_UPLOAD + 1 }), /250 MB/);
  assert.equal(calls.length, 2);
});
test('network loss or server failure marks the outcome unknown; no retry', async () => {
  for (const failure of [new Error('connection lost'), response(503, {})]) {
    const { client, calls } = fixture(failure);
    const { write } = await client.beginExtraction('Extracted');
    await assert.rejects(write({ path: 'a.txt', name: 'a.txt' }, new Blob(['abc'])), e => e.reason === ONEDRIVE_WRITE_UNKNOWN);
    assert.equal(calls.length, 3);
  }
});
test('known conflicts are reported and no token means no request', async () => {
  const { client, calls } = fixture(response(409, {}));
  const { write } = await client.beginExtraction('Extracted');
  await assert.rejects(write({ path: 'a.txt', name: 'a.txt' }, new Blob(['abc'])), e => e.status === 409 && !e.reason);
  assert.equal(calls.length, 3);
  const disconnected = createOneDriveClient({ fetchImpl: () => { throw Error('must not contact Graph'); } });
  await assert.rejects(disconnected.beginExtraction('Extracted'), /Connect OneDrive/);
});
