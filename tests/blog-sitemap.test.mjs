import assert from 'node:assert/strict';
import { glob, readFile } from 'node:fs/promises';
import test from 'node:test';
import sitemap from '../app/sitemap.ts';

test('the sitemap lists each blog page this host serves exactly once', async () => {
  const { redirects } = JSON.parse(await readFile(new URL('../vercel.json', import.meta.url), 'utf8'));
  const moved = new Set(redirects.map(({ source }) => 'https://nicholai.online' + source));
  const pages = [];
  for await (const page of glob('*/page.tsx', { cwd: new URL('../app/blog/', import.meta.url) })) {
    pages.push('https://nicholai.online/blog/' + page.split(/[\\/]/)[0]);
  }
  const urls = sitemap().map(({ url }) => url).filter(url => url.includes('/blog/'));
  assert.deepEqual(urls.sort(), pages.filter(page => !moved.has(page)).sort());
});
