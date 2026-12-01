import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import plugin from '../lib/plugin.js';

test('packaged quickstart renders tables, algorithms, references and literal code', async () => {
  const file = new URL('../examples/quickstart/quickstart.md', import.meta.url);
  const source = (await readFile(file, 'utf8')).replace(/^---\n[\s\S]*?\n---\n/, '');
  const html = await plugin.render(source, { path: fileURLToPath(file) });
  assert.match(html, /<svg/);
  assert.match(html, /statement theorem/);
  assert.equal((html.match(/<table class="latex-tabular"/g) || []).length, 2);
  assert.match(html, /class="latex-algorithm"/);
  assert.match(html, /实验结果/);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  for (const match of html.matchAll(/class="latex-reference" href="#([^"]+)"/g)) {
    assert.ok(ids.has(match[1]), 'table and algorithm references should resolve');
  }
  assert.match(html, /An External Example/);
  assert.match(html, /An Embedded Example/);
  assert.match(html, /this-file-is-not-opened.bib/);
  assert.doesNotMatch(html, /<style|Copy LaTeX/);
});
