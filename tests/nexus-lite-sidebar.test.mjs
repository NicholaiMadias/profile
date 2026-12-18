import test from 'node:test';
import assert from 'node:assert/strict';
import { complete } from '../nexus-public/companion/bridge/providers.mjs';
import { NEXUS_LITE_PROMPT, readNexusLiteReply } from '../nexus-public/companion/bridge/nexus-lite.mjs';
import { PROVIDERS, newProfile, validateProfile } from '../nexus-public/extension/profiles.js';

function liteProfile(overrides = {}) {
  return validateProfile({ ...newProfile('nexuslite'), name: 'Nexus Lite', model: 'qwen/qwen3-4b', ...overrides });
}

const reply = content => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 50, completion_tokens: 20 } }) });

test('the sidebar lists Nexus Lite as a free local provider on LM Studio', () => {
  assert.equal(PROVIDERS.nexuslite.baseURL, 'http://127.0.0.1:1234/v1');
  assert.match(PROVIDERS.nexuslite.label, /Nexus Lite/);
  assert.equal(liteProfile().provider, 'nexuslite');
});

test('Nexus Lite chats go to the loopback server with its own prompt and no key or ledger', async () => {
  let seen;
  const fetchImpl = async (url, init) => {
    seen = { url, init, body: JSON.parse(init.body) };
    return reply('<think>\n\n</think>\n{"action":"answer","target":"local","reason":"Short rewrite.","response":"Fixed the typo."}');
  };
  const result = await complete({ profile: liteProfile(), prompt: 'Fix teh typo', project: {} }, { fetchImpl, env: {} });
  assert.equal(seen.url, 'http://127.0.0.1:1234/v1/chat/completions');
  assert.equal(seen.init.headers.Authorization, undefined);
  assert.equal(seen.body.messages[0].content, NEXUS_LITE_PROMPT);
  assert.equal(seen.body.temperature, 0.2);
  assert.equal(result.text, 'Fixed the typo.');
  assert.deepEqual(result.route, { action: 'answer', target: 'local', reason: 'Short rewrite.' });
});

test('Nexus Lite can use Ollama on loopback but never a remote address', async () => {
  let url;
  await complete({ profile: liteProfile({ baseURL: 'http://127.0.0.1:11434/v1' }), prompt: 'hi', project: {} },
    { fetchImpl: async u => { url = u; return reply('plain text answer'); }, env: {} });
  assert.equal(url, 'http://127.0.0.1:11434/v1/chat/completions');
  await assert.rejects(complete({ profile: liteProfile({ baseURL: 'https://example.com/v1' }), prompt: 'hi', project: {} },
    { fetchImpl: async () => { throw new Error('must not send'); }, env: {} }), /loopback/);
});

test('an escalation says which model to ask; other replies are shown as written', () => {
  const escalated = readNexusLiteReply('{"action":"escalate","target":"claude","reason":"Multi-file code change.","response":"Refactor the retry policy."}');
  assert.equal(escalated.text, 'Nexus Lite suggests asking Claude. Multi-file code change.\n\nRefactor the retry policy.');
  assert.equal(escalated.route.target, 'claude');
  assert.deepEqual(readNexusLiteReply('Just some words'), { text: 'Just some words', route: null });
  assert.equal(readNexusLiteReply('{"action":"launch","target":"local","response":"x"}').route, null);
});

test('the browser agent keeps its own instructions with Nexus Lite', async () => {
  let body;
  const result = await complete({ profile: liteProfile(), prompt: 'Click the first link', project: {}, browserAgent: true },
    { fetchImpl: async (u, init) => { body = JSON.parse(init.body); return reply('{"action":"click","index":0}'); }, env: {} });
  assert.match(body.messages[0].content, /You are a browser agent/);
  assert.equal(result.text, '{"action":"click","index":0}');
});
