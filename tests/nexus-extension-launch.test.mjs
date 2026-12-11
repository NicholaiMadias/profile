import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import { newProfile } from '../nexus-public/extension/profiles.js';

const source = await readFile(new URL('../nexus-public/extension/background.js', import.meta.url), 'utf8');

for (const mode of ['supported', 'missing', 'rejected', 'throws']) {
  test(`toolbar opens the extension when side panel is ${mode}`, async () => {
    const opened = [];
    let click;
    const chrome = {
      action: { onClicked: { addListener(listener) { click = listener; } } },
      tabs: { create(options) { opened.push(['tab', options]); return Promise.resolve(); } },
      runtime: { getURL(path) { return `chrome-extension://test/${path}`; } },
    };
    if (mode !== 'missing') chrome.sidePanel = {
      open(options) {
        if (mode === 'throws') throw new Error('Unsupported');
        if (mode === 'rejected') return Promise.reject(new Error('Unavailable'));
        opened.push(['panel', options]);
        return Promise.resolve();
      },
    };
    vm.runInNewContext(source, { chrome });
    click({ windowId: 42 });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(opened.length, 1);
    assert.equal(opened[0][0], mode === 'supported' ? 'panel' : 'tab');
    assert.equal(mode === 'supported' ? opened[0][1].windowId : opened[0][1].url,
      mode === 'supported' ? 42 : 'chrome-extension://test/panel.html');
  });
}

test('new local profiles use LM Studio and retain explicit Ollama selection', () => {
  assert.equal(newProfile().provider, 'lmstudio');
  assert.equal(newProfile().baseURL, 'http://127.0.0.1:1234/v1');
  assert.equal(newProfile('ollama').provider, 'ollama');
});
