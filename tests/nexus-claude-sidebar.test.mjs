import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { complete, PROVIDERS as COMPANION_PROVIDERS } from '../nexus-public/companion/bridge/providers.mjs';
import {
  createClaudeLedger, capDollars, reservationFor, usageCost, easternMonth, CLAUDE_RATES
} from '../nexus-public/companion/bridge/claude-cap.mjs';
import { createBridge } from '../nexus-public/companion/bridge.mjs';
import { PROVIDERS, newProfile, validateProfile } from '../nexus-public/extension/profiles.js';

const DEC = () => new Date('2026-12-18T15:00:00Z');
const env = { ANTHROPIC_API_KEY: 'sk-ant-test-key-123456' };

async function ledger(options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'nexus-claude-'));
  const path = join(dir, 'claude-ledger.json');
  return { path, ledger: createClaudeLedger({ path, now: DEC, env: {}, ...options }) };
}

function claudeProfile(overrides = {}) {
  return validateProfile({ ...newProfile('anthropic'), name: 'Claude', model: 'claude-haiku-5-5', ...overrides });
}

function reply(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

test('the sidebar lists Claude with a fixed address and no preset model', () => {
  assert.equal(PROVIDERS.anthropic.baseURL, 'https://api.anthropic.com/v1');
  assert.equal(PROVIDERS.anthropic.model, '');
  assert.equal(COMPANION_PROVIDERS.anthropic.env, 'ANTHROPIC_API_KEY');
  const profile = claudeProfile({ baseURL: 'https://evil.example/v1' });
  assert.equal(profile.provider, 'anthropic');
});

test('cap is $10 a month and the environment can lower it but not raise it', () => {
  assert.equal(capDollars({}), 10);
  assert.equal(capDollars({ NEXUS_CLAUDE_MONTHLY_CAP_USD: '3' }), 3);
  assert.equal(capDollars({ NEXUS_CLAUDE_MONTHLY_CAP_USD: '50' }), 10);
  assert.throws(() => capDollars({ NEXUS_CLAUDE_MONTHLY_CAP_USD: 'lots' }));
  assert.equal(easternMonth(new Date('2027-01-01T03:00:00Z')), '2026-12');
});

test('reservation covers every request byte and the whole output limit, plus a fallback run', () => {
  const haiku = reservationFor({ model: 'claude-haiku-5-5', requestBytes: 1000, maxOutputTokens: 2048 });
  assert.equal(haiku.fallback, 0);
  assert.ok(Math.abs(haiku.total - ((1512 * 0.1 + 2048 * 0.5) / 1e6)) < 1e-12);
  const opus = reservationFor({ model: 'claude-opus-5-5', requestBytes: 1000, maxOutputTokens: 2048 });
  assert.ok(opus.fallback > 0 && opus.total > opus.primary);
  assert.throws(() => reservationFor({ model: 'claude-made-up', requestBytes: 1, maxOutputTokens: 256 }), /No price on file/);
  assert.equal(usageCost('claude-sonnet-5-5', { input_tokens: 1000, output_tokens: 500 }), (1000 * 2 + 500 * 10) / 1e6);
  assert.equal(usageCost('claude-sonnet-5-5', {}), null);
  for (const rate of Object.values(CLAUDE_RATES)) assert.ok(rate.input > 0 && rate.output > 0);
});

test('Claude chat writes the reservation before sending, then settles to the reported cost', async () => {
  const { path, ledger: book } = await ledger();
  let seen;
  const fetchImpl = async (url, init) => {
    const during = JSON.parse(await readFile(path, 'utf8'));
    assert.ok(during.spentDollars > 0, 'reservation is on disk before the request goes out');
    seen = { url, init, body: JSON.parse(init.body) };
    return reply({ model: 'claude-haiku-5-5', stop_reason: 'end_turn',
      content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Hello from Claude' }],
      usage: { input_tokens: 400, output_tokens: 20 } });
  };
  const result = await complete({ profile: claudeProfile({ reasoning: 'low' }), prompt: 'Say hello',
    page: { url: 'https://example.com/', text: 'Page text' }, project: {} }, { fetchImpl, env, claudeLedger: book });
  assert.equal(result.text, 'Hello from Claude');
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(seen.init.headers['x-api-key'], env.ANTHROPIC_API_KEY);
  assert.equal(seen.init.headers['anthropic-version'], '2026-10-21');
  assert.equal(seen.init.headers.Authorization, undefined);
  assert.equal(seen.init.redirect, 'error');
  assert.deepEqual(seen.body.output_config, { effort: 'low' });
  assert.equal(seen.body.fallbacks, undefined);
  assert.match(seen.body.messages[0].content, /Page text/);
  const after = await book.status();
  assert.equal(after.spentDollars, usageCost('claude-haiku-5-5', { input_tokens: 400, output_tokens: 20 }));
  assert.equal(after.calls, 1);
  assert.equal(result.costDollars, after.spentDollars);
});

test('Opus and Sonnet 5.5 requests ask for server-side fallbacks and keep the full reservation if one ran', async () => {
  const { ledger: book } = await ledger();
  let body, headers;
  const fetchImpl = async (url, init) => {
    body = JSON.parse(init.body); headers = init.headers;
    return reply({ model: 'claude-opus-4-8', stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }],
      usage: { input_tokens: 10, output_tokens: 2 } });
  };
  const profile = claudeProfile({ model: 'claude-opus-5-5', maxOutputTokens: 1024 });
  await complete({ profile, prompt: 'hi', project: {} }, { fetchImpl, env, claudeLedger: book });
  assert.equal(body.fallbacks, 'default');
  assert.equal(headers['anthropic-beta'], 'server-side-fallback-2026-07-01');
  const reserved = reservationFor({ model: 'claude-opus-5-5', requestBytes: Buffer.byteLength(JSON.stringify(body)), maxOutputTokens: 1024 }).total;
  assert.ok(Math.abs((await book.status()).spentDollars - reserved) < 1e-6);
});

test('Claude is refused, with nothing sent, when the cap would be passed', async () => {
  const { ledger: book } = await ledger({ env: { NEXUS_CLAUDE_MONTHLY_CAP_USD: '0.0001' } });
  let sent = false;
  await assert.rejects(complete({ profile: claudeProfile({ maxOutputTokens: 8192 }), prompt: 'hi', project: {} },
    { fetchImpl: async () => { sent = true; }, env, claudeLedger: book }), /monthly cap would be passed/);
  assert.equal(sent, false);
  assert.equal((await book.status()).calls, 0);
});

test('Claude is refused for an unknown model, a missing key, a missing ledger or an unreadable ledger', async () => {
  const { path, ledger: book } = await ledger();
  const never = async () => { throw new Error('must not send'); };
  await assert.rejects(complete({ profile: claudeProfile({ model: 'claude-3-opus' }), prompt: 'hi', project: {} },
    { fetchImpl: never, env, claudeLedger: book }), /No price on file/);
  await assert.rejects(complete({ profile: claudeProfile(), prompt: 'hi', project: {} },
    { fetchImpl: never, env: {}, claudeLedger: book }), /ANTHROPIC_API_KEY/);
  await assert.rejects(complete({ profile: claudeProfile(), prompt: 'hi', project: {} },
    { fetchImpl: never, env }), /spending ledger/);
  await writeFile(path, '{not json');
  await assert.rejects(complete({ profile: claudeProfile(), prompt: 'hi', project: {} },
    { fetchImpl: never, env, claudeLedger: book }), /can't be read/);
});

test('a rejected request releases its reservation; a timeout keeps it; refusals are reported', async () => {
  const { ledger: book } = await ledger();
  const profile = claudeProfile();
  await assert.rejects(complete({ profile, prompt: 'hi', project: {} },
    { fetchImpl: async () => reply({}, 401), env, claudeLedger: book }), /HTTP 401/);
  assert.equal((await book.status()).spentDollars, 0);
  await assert.rejects(complete({ profile, prompt: 'hi', project: {} },
    { fetchImpl: async () => { throw new Error('socket hang up'); }, env, claudeLedger: book }), /socket hang up/);
  const kept = (await book.status()).spentDollars;
  assert.ok(kept > 0);
  await assert.rejects(complete({ profile, prompt: 'hi', project: {} },
    { fetchImpl: async () => reply({ model: 'claude-haiku-5-5', stop_reason: 'refusal', content: [], usage: { input_tokens: 5, output_tokens: 0 } }),
      env, claudeLedger: book }), /declined/);
  assert.ok((await book.status()).spentDollars > kept);
});

test('spend starts again from zero in a new month', async () => {
  const { path, ledger: book } = await ledger();
  await writeFile(path, JSON.stringify({ version: 1, month: '2026-11', spentDollars: 9.99, calls: 40 }));
  assert.deepEqual(await book.status(), { month: '2026-12', spentDollars: 0, capDollars: 10, remainingDollars: 10, calls: 0 });
});

test('the companion routes sidebar Claude chats through the cap and reports spend on health', async () => {
  const { ledger: book } = await ledger();
  const extensionId = 'abcdefghijklmnopabcdefghijklmnop';
  const port = 20000 + Math.floor(Math.random() * 20000);
  const calls = [];
  const app = await createBridge({ cwd: tmpdir(), port, token: 'test-token', extensionIds: [extensionId], claudeLedger: book,
    connectionFactory: () => { throw new Error('Codex is not used here'); },
    profileFetch: async (url, init) => {
      calls.push({ url, key: init.headers['x-api-key'] });
      return reply({ model: 'claude-haiku-5-5', stop_reason: 'end_turn', content: [{ type: 'text', text: 'From the sidebar' }],
        usage: { input_tokens: 100, output_tokens: 10 } });
    } });
  await new Promise(done => app.server.listen(port, '127.0.0.1', done));
  const request = (path, body) => new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : undefined;
    const req = http.request({ host: '127.0.0.1', port, path, method: body ? 'POST' : 'GET', headers: {
      Host: `127.0.0.1:${port}`, Origin: `chrome-extension://${extensionId}`, Authorization: 'Bearer test-token',
      'Content-Type': 'application/json', ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}) } }, res => {
      let text = ''; res.on('data', chunk => { text += chunk; }); res.on('end', () => resolve({ status: res.statusCode, body: JSON.parse(text) }));
    });
    req.on('error', reject); if (payload) req.write(payload); req.end();
  });
  try {
    const profile = claudeProfile();
    const chat = await request('/api/profile/chat', { profile, prompt: 'Hello', project: {}, apiKey: 'sk-ant-temporary-987654' });
    assert.equal(chat.status, 200);
    assert.equal(chat.body.text, 'From the sidebar');
    assert.equal(calls[0].key, 'sk-ant-temporary-987654');
    const health = await request('/api/profile/health');
    assert.equal(health.body.claude.capDollars, 10);
    assert.equal(health.body.claude.calls, 1);
    assert.ok(health.body.claude.spentDollars > 0);
    assert.equal(typeof health.body.configured.anthropic, 'boolean');
  } finally { app.close(); }
});
