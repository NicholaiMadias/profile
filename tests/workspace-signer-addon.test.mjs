import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { renderLayoutHtml } from '../scripts/build-signer-addon.mjs';

const dir = new URL('../workspace-addons/pdf-signer/', import.meta.url);
const code = await readFile(new URL('Code.gs', dir), 'utf8');
const manifest = JSON.parse(await readFile(new URL('appsscript.json', dir), 'utf8'));
const sign = await readFile(new URL('Sign.html', dir), 'utf8');

function loadCode() {
  const context = {};
  vm.runInNewContext(code, context);
  return context;
}

test('add-on asks only for per-file Drive access', () => {
  assert.deepEqual(manifest.oauthScopes.sort(), [
    'https://www.googleapis.com/auth/drive.addons.metadata.readonly',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/script.external_request',
  ]);
  assert.ok(manifest.urlFetchWhitelist.every(prefix => prefix.startsWith('https://www.googleapis.com/')));
  assert.equal(manifest.webapp.executeAs, 'USER_ACCESSING');
  assert.equal(manifest.addOns.drive.onItemsSelectedTrigger.runFunction, 'onDriveItemsSelected');
});

test('shared placement code in the add-on matches the extension', async () => {
  assert.equal(await readFile(new URL('Layout.html', dir), 'utf8'), await renderLayoutHtml(),
    'Run node scripts/build-signer-addon.mjs after changing signature-layout.js');
  const context = {};
  vm.runInNewContext((await renderLayoutHtml()).replace(/^<!--.*-->\n<script>\n/, '').replace(/<\/script>\n$/, ''), context);
  assert.equal(JSON.stringify(context.parsePageList('1, last', 3)), '[0,2]');
});

test('helpers recognise PDFs, Drive IDs and name the signed copy', () => {
  const { isPdfItem, signedFileName, isDriveId, multipartBody } = loadCode();
  assert.equal(isPdfItem({ mimeType: 'application/pdf' }), true);
  assert.equal(isPdfItem({ mimeType: 'application/vnd.google-apps.document' }), false);
  assert.equal(signedFileName('Lease.PDF'), 'Lease-signed.pdf');
  assert.equal(signedFileName(''), 'document-signed.pdf');
  assert.equal(isDriveId('1AbC_def-GHIjkl0123'), true);
  assert.equal(isDriveId('../etc'), false);
  assert.equal(isDriveId('abc?x=1&y'), false);
  const body = multipartBody('b', { name: 'x-signed.pdf' }, 'QUJD');
  assert.match(body, /^--b\r\nContent-Type: application\/json/);
  assert.match(body, /Content-Transfer-Encoding: base64\r\n\r\nQUJD\r\n--b--\r\n$/);
});

test('signer page pins pdf-lib with an integrity hash and includes the shared layout', () => {
  assert.match(sign, /pdf-lib@1\.17\.1\/dist\/pdf-lib\.min\.js"\s+integrity="sha384-[A-Za-z0-9+/=]+" crossorigin="anonymous"/);
  assert.match(sign, /<\?!= include\('Layout'\); \?>/);
  assert.match(sign, /var FILE_ID = <\?= fileId \?>;/);
});

test('item selection cards: wrong selection, access request, and open link', () => {
  const calls = [];
  const builder = () => new Proxy({}, { get: (_target, name) => (name === 'build' ? () => ({ built: calls.slice() }) : (...args) => { calls.push([name, ...args]); return builder(); }) });
  const context = {
    CardService: new Proxy({}, { get: (_target, name) => (name === 'OpenAs' ? { FULL_SIZE: 'FULL' } : name === 'OnClose' ? { RELOAD_ADD_ON: 'RELOAD' } : () => builder()) }),
    ScriptApp: { getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/ID/exec' }) },
  };
  vm.runInNewContext(code, context);
  const pdf = { id: 'file1234567890', title: 'Lease.pdf', mimeType: 'application/pdf' };
  calls.length = 0;
  context.onDriveItemsSelected({ drive: { selectedItems: [pdf, pdf] } });
  assert.ok(calls.some(([, text]) => text === 'Select one PDF'));
  calls.length = 0;
  context.onDriveItemsSelected({ drive: { selectedItems: [pdf], activeCursorItem: { ...pdf, addonHasFileScopePermission: false } } });
  assert.ok(calls.some(([name, value]) => name === 'setFunctionName' && value === 'requestFileAccess'));
  calls.length = 0;
  context.onDriveItemsSelected({ drive: { selectedItems: [pdf], activeCursorItem: { ...pdf, addonHasFileScopePermission: true } } });
  assert.ok(calls.some(([name, value]) => name === 'setUrl' && value === 'https://script.google.com/macros/s/ID/exec?fileId=file1234567890'));
  for (const badUrl of [null, 'https://script.google.com/macros/s/ID/dev']) {
    calls.length = 0;
    context.ScriptApp.getService = () => ({getUrl: () => badUrl});
    context.onDriveItemsSelected({ drive: { selectedItems: [{ ...pdf, addonHasFileScopePermission: true }] } });
    assert.ok(calls.some(([, value]) => value === 'Signer is not available'));
    assert.ok(!calls.some(([name]) => name === 'setOpenLink'));
  }
});

test('Drive add-on points to its own privacy policy, not the extension policy', () => {
  assert.equal(loadCode().PRIVACY_URL, 'https://opendoorsdigital.org/pdf-signer/privacy/');
});

function mockDrive(firstResponse) {
  const posts = [];
  const response = (code, body) => ({ getResponseCode: () => code, getContentText: () => body });
  const context = {
    ScriptApp: {getOAuthToken: () => 'test-token'},
    Utilities: {getUuid: () => 'test-id'},
    UrlFetchApp: {fetch: (_url, options) => {
      if (options.method !== 'post') return response(200, JSON.stringify({name:'Test.pdf',parents:['parent1234']}));
      posts.push(options.payload);
      if (posts.length === 1) return firstResponse(response);
      return response(200, JSON.stringify({name:'Test-signed.pdf',id:'created1234'}));
    }},
  };
  vm.runInNewContext(code, context);
  return {save: () => context.saveSigned('file1234567890', 'QUJD'), posts};
}

test('explicit folder permission refusal falls back to My Drive once', () => {
  for (const [status, reason] of [[403,'insufficientFilePermissions'], [404,'notFound']]) {
    const {save, posts} = mockDrive(response => response(status, JSON.stringify({error:{errors:[{reason}]}})));
    const copy = save();
    assert.equal(copy.sameFolder,false);
    assert.match(copy.note,/Saved in My Drive/);
    assert.equal(posts.length,2);
    assert.match(posts[0], /"parents":/);
    assert.doesNotMatch(posts[1], /"parents":/);
  }
});

test('ambiguous write outcomes never trigger a second create', () => {
  for (const first of [
    () => { throw new Error('transport timed out'); },
    response => response(408, '{}'),
    response => response(503, '{}'),
    response => response(200, 'not JSON'),
    response => response(200, '{}'),
  ]) {
    const {save, posts} = mockDrive(first);
    assert.throws(save, /Drive did not confirm the save.*before trying again/);
    assert.equal(posts.length,1);
  }
});

test('unrelated Drive refusals never switch folders', () => {
  for (const [status, reason] of [[403,'rateLimitExceeded'], [403,'storageQuotaExceeded'], [404,'other'], [429,'rateLimitExceeded']]) {
    const {save, posts} = mockDrive(response => response(status, JSON.stringify({error:{errors:[{reason}]}})));
    assert.throws(save, /Drive refused the save/);
    assert.equal(posts.length,1);
  }
});
